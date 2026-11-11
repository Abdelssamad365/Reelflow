import json
from fastapi import APIRouter, Request, Response, HTTPException, Depends, Query, Header
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models.account import InstagramAccount
from app.utils.security import verify_webhook_signature
from app.services.execution_engine import execution_engine

router = APIRouter(prefix="/api/webhooks", tags=["Meta Webhooks"])


@router.get("/instagram")
def verify_meta_webhook(
    hub_mode: str = Query(None, alias="hub.mode"),
    hub_challenge: str = Query(None, alias="hub.challenge"),
    hub_verify_token: str = Query(None, alias="hub.verify_token")
):
    """
    Verification challenge endpoint required by Meta Developer App.
    """
    if hub_mode == "subscribe" and hub_verify_token == settings.META_WEBHOOK_VERIFY_TOKEN:
        try:
            return Response(content=hub_challenge, media_type="text/plain", status_code=200)
        except Exception:
            return int(hub_challenge)

    raise HTTPException(status_code=403, detail="Verification token mismatch")


@router.post("/instagram")
async def handle_meta_webhook(
    request: Request,
    x_hub_signature_256: str = Header(None, alias="X-Hub-Signature-256"),
    db: Session = Depends(get_db)
):
    """
    Receives and processes incoming Instagram webhook events (comments, mentions).
    Validates HMAC-SHA256 signature against META_APP_SECRET.
    """
    raw_body = await request.body()

    # Validate signature in production mode
    if not settings.MOCK_META_API and settings.META_APP_SECRET:
        if not verify_webhook_signature(raw_body, x_hub_signature_256, settings.META_APP_SECRET):
            raise HTTPException(status_code=403, detail="Invalid X-Hub-Signature-256")

    try:
        payload = json.loads(raw_body.decode("utf-8"))
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON payload")

    if payload.get("object") != "instagram":
        return {"status": "ignored", "reason": "Not an instagram object"}

    results = []
    entries = payload.get("entry", [])

    for entry in entries:
        ig_user_id = entry.get("id")
        account = db.query(InstagramAccount).filter(InstagramAccount.instagram_user_id == ig_user_id).first()
        if not account:
            # Fall back to active account if only one is connected
            account = db.query(InstagramAccount).first()

        if not account:
            continue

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
