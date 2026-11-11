from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.account import InstagramAccount
from app.schemas.account import InstagramAccountResponse, ConnectAccountRequest
from app.services.meta_client import meta_client
from app.services.token_vault import token_vault
from app.config import settings

router = APIRouter(prefix="/api/auth", tags=["Authentication & Accounts"])


@router.get("/status", response_model=InstagramAccountResponse)
def get_account_status(db: Session = Depends(get_db)):
    """
    Returns the currently connected Instagram account.
    If none exists in mock mode, automatically creates a starter demo account.
    """
    account = db.query(InstagramAccount).first()
    if not account:
        if settings.MOCK_META_API:
            # Auto-seed a demo account in mock mode so user is productive right away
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


@router.post("/connect", response_model=InstagramAccountResponse)
async def connect_account(request: ConnectAccountRequest, db: Session = Depends(get_db)):
    """
    Connects or reconnects an Instagram Professional account via OAuth code or token.
    """
    try:
        data = await meta_client.exchange_code_for_token(request.code or "mock_code")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Meta OAuth exchange failed: {str(e)}")

    ig_user_id = data["instagram_user_id"]
    existing = db.query(InstagramAccount).filter(InstagramAccount.instagram_user_id == ig_user_id).first()

    expires_at = datetime.now(timezone.utc) + timedelta(seconds=data.get("expires_in", 5184000))
    encrypted_token = token_vault.encrypt(data["access_token"])

    if existing:
        existing.username = data.get("username", existing.username)
        existing.name = data.get("name", existing.name)
        existing.profile_picture_url = data.get("profile_picture_url", existing.profile_picture_url)
        existing.encrypted_access_token = encrypted_token
        existing.token_expires_at = expires_at
        existing.connection_status = "CONNECTED"
        db.commit()
        db.refresh(existing)
        return existing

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
