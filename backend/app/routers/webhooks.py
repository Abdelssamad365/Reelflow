import json
from datetime import datetime, timezone
from fastapi import APIRouter, Request, Response, HTTPException, Depends, Query, Header
from sqlalchemy.orm import Session

from app.auth import get_workspace
from app.config import settings, instagram_app_credentials
from app.database import get_db
from app.models import InstagramAccount, Job
from app.models.account import get_system_setting, set_system_setting
from app.utils.security import verify_webhook_signature
from app.services.execution_engine import GATE_PAYLOAD_PREFIX

router = APIRouter(prefix="/api/webhooks", tags=["Meta Webhooks"])


def _app_secrets() -> list[str]:
    """Platform-level secrets only (env). Instagram-login apps can sign with their own secret."""
    return [s for s in {settings.META_APP_SECRET.strip(), instagram_app_credentials()[1].strip()} if s]


@router.get("/status", dependencies=[Depends(get_workspace)])
def get_webhook_status(db: Session = Depends(get_db)):
    """Platform webhook telemetry (shared by all workspaces; Meta has one callback per app)."""
    return {
        "callback_path": "/api/webhooks/instagram",
        "verify_token": settings.META_WEBHOOK_VERIFY_TOKEN,
        "webhook_verified_at": get_system_setting(db, "webhook_verified_at"),
        "last_webhook_received_at": get_system_setting(db, "last_webhook_received_at"),
        "signature_verification_enabled": bool(_app_secrets()),
        "saved_app_id": instagram_app_credentials()[0],
        "has_saved_app_secret": bool(_app_secrets()),
    }


@router.post("/test-verify", dependencies=[Depends(get_workspace)])
def test_webhook_verification(db: Session = Depends(get_db)):
    """Self-test endpoint to confirm webhook challenge verification is operational."""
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
    """Verification challenge endpoint required by Meta Developer App."""
    if hub_mode == "subscribe" and hub_verify_token == settings.META_WEBHOOK_VERIFY_TOKEN:
        try:
            set_system_setting(db, "webhook_verified_at", datetime.now(timezone.utc).isoformat())
        except Exception:
            pass
        return Response(content=str(hub_challenge or ""), media_type="text/plain", status_code=200)

    raise HTTPException(status_code=403, detail="Verification token mismatch")


def parse_events(payload: dict, account_ids: dict[str, str]) -> list[Job]:
    """Turns a Meta webhook payload into queued jobs. account_ids maps Instagram user ID -> account.id."""
    jobs = []
    for entry in payload.get("entry", []):
        account_id = account_ids.get(str(entry.get("id")))
        if not account_id:
            continue  # not connected to any workspace

        for change in entry.get("changes", []):
            val = change.get("value", {})
            media_info = val.get("media", {})
            media_id = media_info.get("id") if isinstance(media_info, dict) else val.get("media_id")
            if change.get("field") == "comments" and val.get("id") and media_id and val.get("text"):
                from_user = val.get("from", {})
                jobs.append(Job(kind="comment", payload={
                    "instagram_account_id": account_id,
                    "media_id": media_id,
                    "comment_id": val["id"],
                    "commenter_id": from_user.get("id", "anonymous"),
                    "commenter_username": from_user.get("username", "user"),
                    "comment_text": val["text"],
                }))

        # DMs: button taps (follower gate), story mentions, and text (email answers, DM keywords, story replies)
        for event in entry.get("messaging", []):
            message = event.get("message") or {}
            sender_id = (event.get("sender") or {}).get("id")
            if message.get("is_echo") or message.get("is_deleted") or not sender_id:
                continue
            payload_str = (message.get("quick_reply") or {}).get("payload") \
                or (event.get("postback") or {}).get("payload") or ""
            if payload_str.startswith(GATE_PAYLOAD_PREFIX):
                jobs.append(Job(kind="gate_tap", payload={
                    "instagram_account_id": account_id,
                    "execution_id": payload_str[len(GATE_PAYLOAD_PREFIX):],
                    "recipient_igsid": sender_id,
                }))
            elif payload_str:
                continue  # other buttons: nothing to do
            elif message.get("mid") and (message.get("text") or _is_story_mention(message)):
                jobs.append(Job(kind="message", payload={
                    "instagram_account_id": account_id,
                    "sender_id": sender_id,
                    "message_id": message["mid"],
                    "text": message.get("text", ""),
                    "story_mention": _is_story_mention(message),
                }))
    return jobs


def _is_story_mention(message: dict) -> bool:
    return any(a.get("type") == "story_mention" for a in message.get("attachments") or [])


@router.post("/instagram")
@router.post("/meta")
async def handle_meta_webhook(
    request: Request,
    x_hub_signature_256: str = Header(None, alias="X-Hub-Signature-256"),
    db: Session = Depends(get_db)
):
    """
    Receives Instagram webhook events, verifies the signature, and queues them.
    Returns fast so Meta doesn't retry; the worker does the Graph API calls.
    """
    raw_body = await request.body()

    # Outside mock mode every event must be signed: unsigned events could make us DM anyone.
    if not settings.MOCK_META_API:
        secrets = _app_secrets()
        if not secrets:
            raise HTTPException(status_code=403, detail="App Secret not configured; cannot verify webhook signature")
        if not any(verify_webhook_signature(raw_body, x_hub_signature_256, s) for s in secrets):
            raise HTTPException(status_code=403, detail="Invalid X-Hub-Signature-256")

    try:
        payload = json.loads(raw_body.decode("utf-8"))
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON payload")

    if payload.get("object") != "instagram":
        return {"status": "ignored", "reason": "Not an instagram object"}

    ig_ids = [str(e.get("id")) for e in payload.get("entry", [])]
    account_ids = dict(db.query(InstagramAccount.instagram_user_id, InstagramAccount.id)
                       .filter(InstagramAccount.instagram_user_id.in_(ig_ids)).all())

    jobs = parse_events(payload, account_ids)
    db.add_all(jobs)
    set_system_setting(db, "last_webhook_received_at", datetime.now(timezone.utc).isoformat())  # commits
    return {"status": "ok", "queued": len(jobs)}
