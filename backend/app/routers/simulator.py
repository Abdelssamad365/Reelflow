import time
import random
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth import get_workspace
from app.database import get_db
from app.models import Workspace
from app.models.account import workspace_account
from app.schemas.webhook import SimulateCommentRequest, SimulateGateTapRequest
from app.services.execution_engine import execution_engine
from app.services.meta_client import MetaApiClient

# Tests never touch Instagram: same pipeline, Graph API calls are simulated.
dry_run_client = MetaApiClient(mock_mode=True)
TEST_COMMENT_PREFIX = "sim_cmt_"

router = APIRouter(prefix="/api/simulator", tags=["Local Simulator"])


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
    commenter_id = account.instagram_user_id if payload.is_own_account else (payload.commenter_id or "sim_user_123")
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
    return {"success": result["status"] in ("DELIVERED", "ALREADY_DELIVERED"), "result": result}
