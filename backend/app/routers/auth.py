import hashlib
import hmac
from typing import Optional
from datetime import datetime, timezone, timedelta
from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException, Query, Header
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.account import InstagramAccount, get_system_setting, set_system_setting
from app.schemas.account import InstagramAccountResponse, ConnectAccountRequest
from app.services.meta_client import meta_client
from app.services.token_vault import token_vault
from app.config import settings

router = APIRouter(prefix="/api/auth", tags=["Authentication & Accounts"])


class UnlockRequest(BaseModel):
    password: str


class SetPasswordRequest(BaseModel):
    new_password: str
    current_password: Optional[str] = None


def _hash_password(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def is_password_configured(db: Session) -> bool:
    if settings.ADMIN_PASSWORD and settings.ADMIN_PASSWORD.strip():
        return True
    stored_hash = get_system_setting(db, "admin_password_hash")
    return bool(stored_hash and stored_hash.strip())


def check_admin_password(candidate: Optional[str], db: Session) -> bool:
    if not is_password_configured(db):
        return True
    if not candidate:
        return False
    # Check env var first if set
    if settings.ADMIN_PASSWORD and settings.ADMIN_PASSWORD.strip():
        if hmac.compare_digest(candidate.strip(), settings.ADMIN_PASSWORD.strip()):
            return True
    # Check DB hash
    stored_hash = get_system_setting(db, "admin_password_hash")
    if stored_hash and stored_hash.strip():
        if hmac.compare_digest(_hash_password(candidate.strip()), stored_hash.strip()):
            return True
    return False


@router.get("/lock-status")
def get_lock_status(
    x_admin_password: Optional[str] = Header(None, alias="X-Admin-Password"),
    db: Session = Depends(get_db)
):
    """
    Checks whether the single-user dashboard is password-protected and whether the caller is unlocked.
    """
    configured = is_password_configured(db)
    unlocked = check_admin_password(x_admin_password, db)
    env_managed = bool(settings.ADMIN_PASSWORD and settings.ADMIN_PASSWORD.strip())
    return {
        "password_configured": configured,
        "unlocked": unlocked,
        "env_managed": env_managed
    }


@router.post("/unlock")
def unlock_dashboard(req: UnlockRequest, db: Session = Depends(get_db)):
    """
    Verifies the admin password for unlocking the dashboard UI.
    """
    if check_admin_password(req.password, db):
        return {"unlocked": True, "message": "Dashboard unlocked"}
    raise HTTPException(status_code=401, detail="Incorrect dashboard password")


@router.post("/set-password")
def set_dashboard_password(
    req: SetPasswordRequest,
    x_admin_password: Optional[str] = Header(None, alias="X-Admin-Password"),
    db: Session = Depends(get_db)
):
    """
    Sets, updates, or clears (if empty string) the single-user dashboard lock password.
    """
    current_candidate = req.current_password or x_admin_password
    if is_password_configured(db) and not check_admin_password(current_candidate, db):
        raise HTTPException(status_code=401, detail="Current password is required to change dashboard password")

    cleaned = req.new_password.strip()
    if not cleaned:
        set_system_setting(db, "admin_password_hash", "")
        return {"success": True, "password_configured": is_password_configured(db), "message": "Dashboard password removed"}

    set_system_setting(db, "admin_password_hash", _hash_password(cleaned))
    return {"success": True, "password_configured": True, "message": "Dashboard password saved"}


@router.get("/status", response_model=InstagramAccountResponse)
def get_account_status(db: Session = Depends(get_db)):
    """
    Returns the currently connected Instagram account.
    If none exists in mock mode, automatically creates a starter demo account.
    """
    account = db.query(InstagramAccount).first()
    if not account:
        if settings.MOCK_META_API:
            fake_token = "mock_token_dev_environment"
            account = InstagramAccount(
                instagram_user_id="17841405556677889",
                username="reelflow_creator",
                name="ReelFlow Creator Studio",
                profile_picture_url="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150",
                encrypted_access_token=token_vault.encrypt(fake_token),
                token_expires_at=datetime.now(timezone.utc) + timedelta(days=60),
                connection_status="CONNECTED",
                permissions="instagram_basic,instagram_manage_comments,instagram_manage_messages"
            )
            db.add(account)
            db.commit()
            db.refresh(account)
        else:
            raise HTTPException(status_code=404, detail="No Instagram account connected")

    return account


@router.get("/oauth-url")
def get_oauth_url():
    """
    Returns Meta OAuth dialog login URL if META_APP_ID is configured.
    """
    if not settings.META_APP_ID:
        return {"configured": False, "oauth_url": None}

    redirect_uri = settings.META_REDIRECT_URI
    scope = "instagram_basic,instagram_manage_comments,instagram_manage_messages,pages_show_list,pages_read_engagement"
    url = (
        f"https://www.facebook.com/v20.0/dialog/oauth"
        f"?client_id={settings.META_APP_ID}"
        f"&redirect_uri={redirect_uri}"
        f"&scope={scope}"
        f"&response_type=code"
    )
    return {"configured": True, "oauth_url": url}


@router.get("/meta/callback")
async def meta_oauth_callback(
    code: Optional[str] = Query(None),
    error: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    """
    Receives OAuth callback from Meta, exchanges authorization code, and saves connected account.
    """
    if error or not code:
        return RedirectResponse(url=f"/?oauth_error={error or 'missing_code'}")

    try:
        data = await meta_client.exchange_code_for_token(code)
        ig_user_id = str(data["instagram_user_id"])
        expires_at = datetime.now(timezone.utc) + timedelta(seconds=data.get("expires_in", 5184000))
        encrypted_token = token_vault.encrypt(data["access_token"])

        existing = db.query(InstagramAccount).filter(InstagramAccount.instagram_user_id == ig_user_id).first()
        if existing:
            existing.username = data.get("username", existing.username)
            existing.name = data.get("name", existing.name)
            if data.get("profile_picture_url"):
                existing.profile_picture_url = data.get("profile_picture_url")
            existing.encrypted_access_token = encrypted_token
            existing.token_expires_at = expires_at
            existing.connection_status = "CONNECTED"
            db.commit()
        else:
            new_acc = InstagramAccount(
                instagram_user_id=ig_user_id,
                username=data.get("username", "instagram_user"),
                name=data.get("name"),
                profile_picture_url=data.get("profile_picture_url"),
                encrypted_access_token=encrypted_token,
                token_expires_at=expires_at,
                connection_status="CONNECTED",
                permissions="instagram_basic,instagram_manage_comments,instagram_manage_messages"
            )
            db.add(new_acc)
            db.commit()

        return RedirectResponse(url="/?connected=true")
    except Exception as e:
        return RedirectResponse(url=f"/?oauth_error={str(e)}")


@router.post("/connect", response_model=InstagramAccountResponse)
async def connect_account(request: ConnectAccountRequest, db: Session = Depends(get_db)):
    """
    Connects or reconnects an Instagram Professional account via Access Token or OAuth code.
    Automatically exchanges short-lived tokens for 60-day tokens when App ID & Secret are provided.
    """
    # Persist App ID & App Secret if provided so future refreshes and webhook HMAC checks use them
    if request.app_id and request.app_id.strip():
        set_system_setting(db, "meta_app_id", request.app_id.strip())
    if request.app_secret and request.app_secret.strip():
        set_system_setting(db, "encrypted_app_secret", token_vault.encrypt(request.app_secret.strip()))

    effective_app_id = (request.app_id or get_system_setting(db, "meta_app_id") or settings.META_APP_ID or "").strip()
    effective_app_secret = (request.app_secret or "").strip()
    if not effective_app_secret:
        enc_secret = get_system_setting(db, "encrypted_app_secret")
        if enc_secret:
            try:
                effective_app_secret = token_vault.decrypt(enc_secret)
            except Exception:
                effective_app_secret = ""
    if not effective_app_secret and settings.META_APP_SECRET:
        effective_app_secret = settings.META_APP_SECRET.strip()

    try:
        if request.access_token and request.access_token.strip():
            data = await meta_client.resolve_account_from_token(
                access_token=request.access_token.strip(),
                custom_ig_id=request.instagram_user_id,
                custom_username=request.username,
                custom_app_id=effective_app_id,
                custom_app_secret=effective_app_secret
            )
        elif request.code and request.code.strip():
            data = await meta_client.exchange_code_for_token(request.code.strip())
        elif settings.MOCK_META_API:
            data = await meta_client.exchange_code_for_token("mock_code")
        else:
            raise HTTPException(
                status_code=400,
                detail="Please provide an Access Token to connect."
            )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Account verification failed: {str(e)}")

    ig_user_id = str(data["instagram_user_id"])
    existing = db.query(InstagramAccount).filter(InstagramAccount.instagram_user_id == ig_user_id).first()

    expires_at = datetime.now(timezone.utc) + timedelta(seconds=data.get("expires_in", 3600))
    encrypted_token = token_vault.encrypt(data["access_token"])

    if existing:
        existing.username = data.get("username", existing.username)
        existing.name = data.get("name", existing.name)
        if data.get("profile_picture_url"):
            existing.profile_picture_url = data.get("profile_picture_url")
        existing.encrypted_access_token = encrypted_token
        existing.token_expires_at = expires_at
        existing.connection_status = "CONNECTED"
        db.commit()
        db.refresh(existing)
        return existing

    # Ensure single-user clean state: replace any stale disconnected account
    db.query(InstagramAccount).delete()
    db.commit()

    new_account = InstagramAccount(
        instagram_user_id=ig_user_id,
        username=data.get("username", "instagram_user"),
        name=data.get("name"),
        profile_picture_url=data.get("profile_picture_url"),
        encrypted_access_token=encrypted_token,
        token_expires_at=expires_at,
        connection_status="CONNECTED",
        permissions="instagram_basic,instagram_manage_comments,instagram_manage_messages"
    )
    db.add(new_account)
    db.commit()
    db.refresh(new_account)
    return new_account


@router.post("/disconnect")
def disconnect_account(db: Session = Depends(get_db)):
    """
    Disconnects the active Instagram account and purges stored tokens.
    """
    account = db.query(InstagramAccount).first()
    if not account:
        raise HTTPException(status_code=404, detail="No active account found")

    db.delete(account)
    db.commit()
    return {"success": True, "message": "Account disconnected and local data removed"}
