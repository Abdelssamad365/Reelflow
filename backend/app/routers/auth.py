"""Instagram account connection for the current workspace."""
import logging
from datetime import datetime, timezone, timedelta
from typing import Optional
from urllib.parse import urlencode

import httpx
import jwt
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session

from app.auth import get_current_user, get_workspace
from app.ratelimit import per_ip, per_user
from app.config import settings, instagram_app_credentials
from app.database import get_db
from app.models import InstagramAccount, Workspace, User, Membership
from app.models.account import workspace_account
from app.schemas.account import InstagramAccountResponse, ConnectAccountRequest
from app.services.meta_client import meta_client, NotProfessionalAccount, WebhookSubscriptionError, GRAPH_API_VERSION, describe_error
from app.services.token_vault import token_vault

router = APIRouter(prefix="/api/auth", tags=["Instagram Account"])
log = logging.getLogger("reelflow.connect")

OAUTH_SCOPES = "instagram_business_basic,instagram_business_manage_comments,instagram_business_manage_messages"


async def _save_account(db: Session, ws: Workspace, data: dict) -> InstagramAccount:
    """
    Create or refresh the workspace's account, then subscribe it to our webhooks.
    An Instagram account belongs to one workspace. If Meta refuses the subscription (common
    before App Review grants Advanced Access), the account is still saved and
    `account.webhook_warning` says why, so the user stays connected and is told.
    """
    ig_user_id = str(data["instagram_user_id"])
    account = db.query(InstagramAccount).filter(InstagramAccount.instagram_user_id == ig_user_id).first()
    if account and account.workspace_id != ws.id:
        raise HTTPException(status_code=409, detail="This Instagram account is already connected to another workspace")

    if not account:
        # One account per workspace for now: connecting a new one replaces the old.
        db.query(InstagramAccount).filter(InstagramAccount.workspace_id == ws.id).delete()
        account = InstagramAccount(workspace_id=ws.id, instagram_user_id=ig_user_id)
        db.add(account)

    account.username = data.get("username") or account.username or "instagram_user"
    account.name = data.get("name") or account.name
    account.profile_picture_url = data.get("profile_picture_url") or account.profile_picture_url
    account.encrypted_access_token = token_vault.encrypt(data["access_token"])
    expires_in = data.get("expires_in")  # None = a token that doesn't expire (Unified Login can issue those)
    account.token_expires_at = datetime.now(timezone.utc) + timedelta(seconds=expires_in) if expires_in else None
    account.connection_status = "CONNECTED"
    account.permissions = OAUTH_SCOPES
    db.commit()
    db.refresh(account)

    account.webhook_warning = None  # not stored; returned to the caller of this request
    try:
        await meta_client.subscribe_webhooks(ig_user_id, data["access_token"], data.get("login"))
    except (WebhookSubscriptionError, httpx.HTTPError) as e:
        account.webhook_warning = describe_error(e)
        log.warning("webhook subscription failed for @%s: %s", account.username, account.webhook_warning)
    return account


@router.get("/status", response_model=InstagramAccountResponse)
async def get_account_status(ws: Workspace = Depends(get_workspace), db: Session = Depends(get_db)):
    """The workspace's connected Instagram account. Mock mode connects a demo account on first call."""
    account = workspace_account(db, ws.id)
    if not account and settings.MOCK_META_API:
        account = await _save_account(db, ws, await meta_client.exchange_instagram_code(ws.id))
    if not account:
        raise HTTPException(status_code=404, detail="No Instagram account connected")
    return account


@router.get("/oauth-url", dependencies=[Depends(per_user("oauth-url", 20))])
def get_oauth_url(ws: Workspace = Depends(get_workspace), user: User = Depends(get_current_user)):
    """
    Where "Connect with Instagram" sends the user. Unified Login (new Meta apps) when
    META_LOGIN_CONFIG_ID is set, else Instagram Business Login (older apps).
    `state` is signed and names the workspace to connect.
    """
    state = jwt.encode(
        {"ws": ws.id, "uid": user.id, "exp": datetime.now(timezone.utc) + timedelta(minutes=15)},
        settings.SECRET_KEY, algorithm="HS256",
    )
    if settings.MOCK_META_API:
        return {"configured": True, "oauth_url": f"{settings.META_REDIRECT_URI}?{urlencode({'code': ws.id, 'state': state})}"}

    if settings.META_LOGIN_CONFIG_ID and settings.META_APP_ID:
        query = urlencode({
            "client_id": settings.META_APP_ID,
            "config_id": settings.META_LOGIN_CONFIG_ID,
            "redirect_uri": settings.META_REDIRECT_URI,
            "response_type": "code",
            "state": state,
        })
        return {"configured": True, "oauth_url": f"https://www.facebook.com/{GRAPH_API_VERSION}/dialog/oauth?{query}"}

    app_id, _ = instagram_app_credentials()
    if not app_id:
        return {"configured": False, "oauth_url": None}
    query = urlencode({
        "client_id": app_id,
        "redirect_uri": settings.META_REDIRECT_URI,
        "response_type": "code",
        "scope": OAUTH_SCOPES,
        "state": state,
    })
    return {"configured": True, "oauth_url": f"https://www.instagram.com/oauth/authorize?{query}"}


@router.get("/meta/callback", dependencies=[Depends(per_ip("oauth-callback", 30))])
async def meta_oauth_callback(
    code: Optional[str] = Query(None),
    state: Optional[str] = Query(None),
    error: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """Browser redirect from Instagram. Public route: the signed state proves who started it."""
    frontend = settings.FRONTEND_URL.rstrip("/")
    if error or not code or not state:
        return RedirectResponse(url=f"{frontend}/?{urlencode({'oauth_error': error or 'cancelled'})}")

    try:
        claims = jwt.decode(state, settings.SECRET_KEY, algorithms=["HS256"])
    except jwt.PyJWTError:
        return RedirectResponse(url=f"{frontend}/?oauth_error=expired")

    is_member = db.query(Membership).filter(
        Membership.user_id == claims["uid"], Membership.workspace_id == claims["ws"]
    ).first()
    if not is_member:
        return RedirectResponse(url=f"{frontend}/?oauth_error=forbidden")

    try:
        exchange = meta_client.exchange_unified_code if settings.META_LOGIN_CONFIG_ID else meta_client.exchange_instagram_code
        data = await exchange(code.removesuffix("#_"))
        account = await _save_account(db, is_member.workspace, data)
    except NotProfessionalAccount as e:
        log.info("Instagram connect refused: %s", e)
        return RedirectResponse(url=f"{frontend}/?oauth_error=personal_account")
    except HTTPException as e:
        log.info("Instagram connect refused: %s", e.detail)
        return RedirectResponse(url=f"{frontend}/?{urlencode({'oauth_error': e.detail})}")
    except Exception as e:
        log.warning("Instagram connect failed: %s", describe_error(e))  # never the raw error: URLs carry secrets
        return RedirectResponse(url=f"{frontend}/?oauth_error=exchange_failed")

    if account.webhook_warning:
        return RedirectResponse(url=f"{frontend}/?connected=true&warning=webhooks")
    return RedirectResponse(url=f"{frontend}/?connected=true")


@router.post("/connect", response_model=InstagramAccountResponse, dependencies=[Depends(per_user("connect", 10))])
async def connect_account(
    request: ConnectAccountRequest,
    ws: Workspace = Depends(get_workspace),
    db: Session = Depends(get_db),
):
    """Advanced: connect by pasting an access token. App credentials always come from server config."""
    if not (request.access_token and request.access_token.strip()):
        raise HTTPException(status_code=400, detail="Please provide an Access Token to connect.")
    try:
        data = await meta_client.resolve_account_from_token(
            access_token=request.access_token.strip(),
            custom_ig_id=request.instagram_user_id,
            custom_username=request.username,
        )
    except ValueError as e:  # includes NotProfessionalAccount; messages are written for the user
        raise HTTPException(status_code=400, detail=str(e))
    except httpx.HTTPError:
        raise HTTPException(status_code=502, detail="Couldn't reach Instagram. Try again in a moment.")
    if settings.MOCK_META_API:
        data["instagram_user_id"] = f"mock_{ws.id}"
    return await _save_account(db, ws, data)


@router.post("/disconnect")
def disconnect_account(ws: Workspace = Depends(get_workspace), db: Session = Depends(get_db)):
    """Disconnects the workspace's Instagram account and deletes its data."""
    account = workspace_account(db, ws.id)
    if not account:
        raise HTTPException(status_code=404, detail="No active account found")
    db.delete(account)
    db.commit()
    return {"success": True, "message": "Account disconnected and its data removed"}
