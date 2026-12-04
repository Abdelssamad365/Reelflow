import json
from datetime import datetime, timezone
from fastapi import APIRouter, Request, Response, HTTPException, Depends, Query, Header
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models.account import InstagramAccount, get_system_setting, set_system_setting
from app.utils.security import verify_webhook_signature
from app.services.execution_engine import execution_engine, GATE_PAYLOAD_PREFIX
from app.services.token_vault import token_vault

router = APIRouter(prefix="/api/webhooks", tags=["Meta Webhooks"])


def _get_active_app_secret(db: Session) -> str:
    if settings.META_APP_SECRET and settings.META_APP_SECRET.strip():
        return settings.META_APP_SECRET.strip()
    enc_secret = get_system_setting(db, "encrypted_app_secret")
    if enc_secret:
        try:
            return token_vault.decrypt(enc_secret)
        except Exception:
            return ""
    return ""


@router.get("/status")
def get_webhook_status(db: Session = Depends(get_db)):
    """
    Returns live webhook configuration and verification telemetry.
    """
    app_secret = _get_active_app_secret(db)
    saved_app_id = get_system_setting(db, "meta_app_id") or settings.META_APP_ID or ""
    return {
        "callback_path": "/api/webhooks/instagram",
        "verify_token": settings.META_WEBHOOK_VERIFY_TOKEN,
        "webhook_verified_at": get_system_setting(db, "webhook_verified_at"),
        "last_webhook_received_at": get_system_setting(db, "last_webhook_received_at"),
        "signature_verification_enabled": bool(app_secret),
        "saved_app_id": saved_app_id,
        "has_saved_app_secret": bool(app_secret)
    }


@router.post("/test-verify")
def test_webhook_verification(db: Session = Depends(get_db)):
    """
    Self-test endpoint to confirm webhook challenge verification is operational.
    """
    challenge = "reelflow_challenge_test_987654"
    res = verify_meta_webhook(
        hub_mode="subscribe",
        hub_challenge=challenge,
        hub_verify_token=settings.META_WEBHOOK_VERIFY_TOKEN,
        db=db
    )
    return {
        "success": True,
        "verified_challenge": challenge,
        "status_code": res.status_code,
        "message": "Webhook endpoint responded with 200 OK to hub.challenge."
    }


@router.get("/instagram")
@router.get("/meta")
def verify_meta_webhook(
    hub_mode: str = Query(None, alias="hub.mode"),
    hub_challenge: str = Query(None, alias="hub.challenge"),
    hub_verify_token: str = Query(None, alias="hub.verify_token"),
    db: Session = Depends(get_db)
):
    """
    Verification challenge endpoint required by Meta Developer App.
    Supports both /api/webhooks/instagram and /api/webhooks/meta.
    """
    if hub_mode == "subscribe" and hub_verify_token == settings.META_WEBHOOK_VERIFY_TOKEN:
        try:
            set_system_setting(db, "webhook_verified_at", datetime.now(timezone.utc).isoformat())
        except Exception:
            pass
        return Response(content=str(hub_challenge or ""), media_type="text/plain", status_code=200)

    raise HTTPException(status_code=403, detail="Verification token mismatch")


@router.post("/instagram")
@router.post("/meta")
async def handle_meta_webhook(
    request: Request,
    x_hub_signature_256: str = Header(None, alias="X-Hub-Signature-256"),
    db: Session = Depends(get_db)
):
    """
    Receives and processes incoming Instagram webhook events (comments, mentions).
    Validates HMAC-SHA256 signature against META_APP_SECRET or stored App Secret.
    """
    raw_body = await request.body()

    # Outside mock mode every event must be signed: unsigned events could make us DM anyone.
    if not settings.MOCK_META_API:
        active_app_secret = _get_active_app_secret(db)
        if not active_app_secret:
            raise HTTPException(status_code=403, detail="App Secret not configured; cannot verify webhook signature")
        if not verify_webhook_signature(raw_body, x_hub_signature_256, active_app_secret):
            raise HTTPException(status_code=403, detail="Invalid X-Hub-Signature-256")

    try:
        payload = json.loads(raw_body.decode("utf-8"))
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON payload")

    if payload.get("object") != "instagram":
        return {"status": "ignored", "reason": "Not an instagram object"}

    try:
        set_system_setting(db, "last_webhook_received_at", datetime.now(timezone.utc).isoformat())
    except Exception:
        pass

    results = []
    entries = payload.get("entry", [])

    for entry in entries:
        ig_user_id = entry.get("id")
        account = db.query(InstagramAccount).filter(InstagramAccount.instagram_user_id == ig_user_id).first()
        if not account and db.query(InstagramAccount).count() == 1:
            # ponytail: single-account installs may have stored an app-scoped ID that differs
            # from entry.id; events are signed, so they're ours. Delete in Phase 1 (multi-tenant).
            account = db.query(InstagramAccount).first()

        if not account:
            results.append({"status": "IGNORED", "reason": f"Unknown Instagram account {ig_user_id}"})
            continue

        # Messaging events: quick-reply taps and postbacks (the follower-gate "I've followed" button)
        for event in entry.get("messaging", []):
            message = event.get("message") or {}
            if message.get("is_echo"):
                continue
            payload_str = (message.get("quick_reply") or {}).get("payload")                 or (event.get("postback") or {}).get("payload") or ""
            sender_id = (event.get("sender") or {}).get("id")
            if payload_str.startswith(GATE_PAYLOAD_PREFIX) and sender_id:
                res = await execution_engine.deliver_gated_resources(
                    db=db,
                    account=account,
                    execution_id=payload_str[len(GATE_PAYLOAD_PREFIX):],
                    recipient_igsid=sender_id
                )
                results.append(res)

        for change in entry.get("changes", []):
            if change.get("field") == "comments":
                val = change.get("value", {})
                comment_id = val.get("id")
                comment_text = val.get("text", "")
                media_info = val.get("media", {})
                media_id = media_info.get("id") if isinstance(media_info, dict) else val.get("media_id")
                from_user = val.get("from", {})
                commenter_id = from_user.get("id", "anonymous")
                commenter_username = from_user.get("username", "user")

                if comment_id and media_id and comment_text:
                    res = await execution_engine.process_comment(
                        db=db,
                        instagram_account_id=account.id,
                        media_id=media_id,
                        comment_id=comment_id,
                        commenter_id=commenter_id,
                        comment_text=comment_text,
                        commenter_username=commenter_username
                    )
                    results.append(res)

    return {"status": "ok", "processed": len(results), "results": results}
