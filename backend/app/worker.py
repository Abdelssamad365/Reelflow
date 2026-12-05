"""Background worker: processes queued webhook events and refreshes Instagram tokens.

Runs inside the API process by default (RUN_WORKER_IN_PROCESS). To scale out, set it to
false and run `python -m app.worker` as many times as needed; on Postgres, workers claim
jobs with FOR UPDATE SKIP LOCKED so they never process the same job twice.
"""
import asyncio
import logging
from datetime import datetime, timezone, timedelta

import httpx
from sqlalchemy.orm import Session

from app.config import settings
from app.database import SessionLocal
from app.models import Job, InstagramAccount, AutomationExecution, CommentEvent
from app.services.execution_engine import execution_engine
from app.services.meta_client import meta_client, describe_error
from app.services.token_vault import token_vault
from app.utils.security import is_public_https_url

log = logging.getLogger("reelflow.worker")

LEASE = timedelta(minutes=5)   # a job claimed by a worker that dies becomes due again after this
MAX_ATTEMPTS = 5
THROTTLE_DELAY = timedelta(minutes=5)


def now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _claim(db: Session) -> Job | None:
    job = db.query(Job).filter(Job.status == "PENDING", Job.run_at <= now()) \
        .order_by(Job.run_at).with_for_update(skip_locked=True).first()
    if job:
        job.run_at = now() + LEASE
        job.attempts += 1
        db.commit()
    return job


def _dms_last_hour(db: Session, account_id: str) -> int:
    return db.query(AutomationExecution).join(CommentEvent).filter(
        CommentEvent.instagram_account_id == account_id,
        AutomationExecution.dm_sent == True,
        AutomationExecution.started_at >= now() - timedelta(hours=1),
    ).count()


async def _process(db: Session, job: Job) -> None:
    p = job.payload
    if job.kind == "outgoing_webhook":  # the customer's endpoint (Zapier, Make, their server)
        if not is_public_https_url(p["url"]):
            job.status, job.last_error = "FAILED", "Webhook URL must be https and resolve to a public address"
            return
        # ponytail: resolve-then-connect leaves a small DNS-rebinding window; pin the IP if that matters
        async with httpx.AsyncClient(timeout=10.0, follow_redirects=False) as client:
            (await client.post(p["url"], json=p["body"])).raise_for_status()
        job.status = "DONE"
        return
    if job.kind == "follow_up":
        await execution_engine.send_follow_up(db, p["execution_id"], p["recipient_igsid"])
        job.status = "DONE"
        return

    account = db.query(InstagramAccount).filter(InstagramAccount.id == p["instagram_account_id"]).first()
    if not account:
        job.status, job.last_error = "FAILED", "Account no longer connected"
        return

    if job.kind in ("comment", "message"):
        # ponytail: hourly count over executions; a per-account token bucket if this gets hot
        if _dms_last_hour(db, account.id) >= settings.DM_HOURLY_LIMIT:
            job.run_at, job.attempts = now() + THROTTLE_DELAY, job.attempts - 1
            return

    if job.kind == "message":
        await execution_engine.process_message(
            db=db, account=account, sender_id=p["sender_id"], message_id=p["message_id"],
            text=p.get("text", ""), story_mention=p.get("story_mention", False),
        )
    elif job.kind == "comment":
        await execution_engine.process_comment(
            db=db,
            instagram_account_id=account.id,
            media_id=p["media_id"],
            comment_id=p["comment_id"],
            commenter_id=p["commenter_id"],
            comment_text=p["comment_text"],
            commenter_username=p.get("commenter_username"),
        )
    elif job.kind == "gate_tap":
        await execution_engine.deliver_gated_resources(
            db=db, account=account, execution_id=p["execution_id"], recipient_igsid=p["recipient_igsid"]
        )
    job.status = "DONE"


async def run_once(limit: int = 50) -> int:
    """Processes up to `limit` due jobs. Returns how many it handled."""
    handled = 0
    db = SessionLocal()
    try:
        while handled < limit and (job := _claim(db)):
            handled += 1
            try:
                await _process(db, job)
            except Exception as e:
                db.rollback()
                job.last_error = describe_error(e)[:2000]
                if job.attempts >= MAX_ATTEMPTS:
                    job.status = "FAILED"
                else:
                    job.run_at = now() + timedelta(seconds=30 * 2 ** job.attempts)
                log.warning("job %s failed (attempt %s): %s", job.id, job.attempts, describe_error(e))
            db.commit()
    finally:
        db.close()
    return handled


async def refresh_expiring_tokens() -> None:
    """Instagram-login tokens last 60 days; extend any expiring within a week."""
    db = SessionLocal()
    try:
        accounts = db.query(InstagramAccount).filter(
            InstagramAccount.connection_status == "CONNECTED",
            InstagramAccount.token_expires_at <= now() + timedelta(days=7),
        ).all()
        for account in accounts:
            token = token_vault.decrypt(account.encrypted_access_token)
            if not token.startswith("IG"):
                continue  # Facebook-login tokens can't be refreshed this way
            try:
                data = await meta_client.refresh_instagram_token(token)
                account.encrypted_access_token = token_vault.encrypt(data["access_token"])
                account.token_expires_at = now() + timedelta(seconds=data.get("expires_in", 5184000))
            except Exception as e:
                log.warning("token refresh failed for account %s: %s", account.id, describe_error(e))
                if account.token_expires_at and account.token_expires_at <= now():
                    account.connection_status = "EXPIRED"
            db.commit()
    finally:
        db.close()


async def run_forever() -> None:
    next_refresh = datetime.min
    while True:
        try:
            if now() >= next_refresh:
                await refresh_expiring_tokens()
                next_refresh = now() + timedelta(hours=1)
            if not await run_once():
                await asyncio.sleep(1)
        except asyncio.CancelledError:
            raise
        except Exception:
            log.exception("worker loop error")
            await asyncio.sleep(5)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(run_forever())
