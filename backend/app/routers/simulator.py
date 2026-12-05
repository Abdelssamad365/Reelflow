import time
import random
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth import get_workspace
from app.ratelimit import per_user
from app.database import get_db
from app.models import Workspace
from app.models.account import workspace_account
from app.schemas.webhook import SimulateCommentRequest, SimulateGateTapRequest, SimulateMessageRequest
from app.services.execution_engine import execution_engine
from app.services.meta_client import MetaApiClient

# Tests never touch Instagram: same pipeline, Graph API calls are simulated.
dry_run_client = MetaApiClient(mock_mode=True)
TEST_COMMENT_PREFIX = "sim_cmt_"
TEST_SENDER_PREFIX = "test_"  # pretend people; kept out of Contacts


def _test_sender(sender_id: str | None) -> str:
    sender_id = sender_id or str(int(time.time() * 1000))
    return sender_id if sender_id.startswith(TEST_SENDER_PREFIX) else TEST_SENDER_PREFIX + sender_id

# Each test run writes rows: 30 a minute per user is plenty for a person, not for a script
router = APIRouter(prefix="/api/simulator", tags=["Local Simulator"], dependencies=[Depends(per_user("simulator", 30))])


@router.post("/comment")
async def simulate_comment_event(payload: SimulateCommentRequest, ws: Workspace = Depends(get_workspace), db: Session = Depends(get_db)):
    """
    Test harness endpoint to simulate an incoming comment event on any Reel.
    Executes the exact same pipeline (evaluator, replier, DM, follower gate, logger)
    and returns full diagnostic trace.
    """
    account = workspace_account(db, ws.id)
    if not account:
        raise HTTPException(status_code=400, detail="Please connect an Instagram account first")

    comment_id = payload.custom_comment_id or f"{TEST_COMMENT_PREFIX}{int(time.time()*1000)}_{random.randint(100, 999)}"

    # Determine commenter ID / username based on is_own_account flag
    commenter_id = account.instagram_user_id if payload.is_own_account else _test_sender(payload.commenter_id)
    commenter_username = account.username if payload.is_own_account else (payload.commenter_username or "sim_commenter")

    result = await execution_engine.process_comment(
        db=db,
        instagram_account_id=account.id,
        media_id=payload.media_id,
        comment_id=comment_id,
        commenter_id=commenter_id,
        comment_text=payload.comment_text,
        commenter_username=commenter_username,
        client=dry_run_client,
    )

    return {
        "success": True,
        "simulated_comment_id": comment_id,
        "result": result
    }


@router.post("/gate-tap")
async def simulate_gate_tap(payload: SimulateGateTapRequest, ws: Workspace = Depends(get_workspace), db: Session = Depends(get_db)):
    """
    Simulates the commenter tapping "I've followed" in the gate DM,
    which delivers the link buttons (same code path as the real messaging webhook).
    """
    account = workspace_account(db, ws.id)
    if not account:
        raise HTTPException(status_code=400, detail="Please connect an Instagram account first")

    result = await execution_engine.deliver_gated_resources(
        db=db, account=account, execution_id=payload.execution_id, recipient_igsid="sim_recipient", client=dry_run_client
    )
    return {"success": result["status"] in ("DELIVERED", "ALREADY_DELIVERED", "ASKED_EMAIL"), "result": result}


@router.post("/message")
async def simulate_message(payload: SimulateMessageRequest, ws: Workspace = Depends(get_workspace), db: Session = Depends(get_db)):
    """Simulates someone DMing the account: an email answer, a DM keyword, or a story mention."""
    account = workspace_account(db, ws.id)
    if not account:
        raise HTTPException(status_code=400, detail="Please connect an Instagram account first")
    result = await execution_engine.process_message(
        db=db, account=account,
        sender_id=_test_sender(payload.sender_id),
        message_id=f"{TEST_COMMENT_PREFIX}msg_{int(time.time() * 1000)}_{random.randint(100, 999)}",
        text=payload.text, story_mention=payload.story_mention, client=dry_run_client,
    )
    return {"success": True, "result": result}
