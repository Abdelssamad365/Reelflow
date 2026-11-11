import time
import random
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.account import InstagramAccount
from app.schemas.webhook import SimulateCommentRequest
from app.services.execution_engine import execution_engine

router = APIRouter(prefix="/api/simulator", tags=["Local Simulator"])


@router.post("/comment")
async def simulate_comment_event(payload: SimulateCommentRequest, db: Session = Depends(get_db)):
    """
    Test harness endpoint to simulate an incoming comment event on any Reel.
    Executes the exact same pipeline (evaluator, replier, DM, follower gate, logger)
    and returns full diagnostic trace.
    """
    account = db.query(InstagramAccount).first()
    if not account:
        raise HTTPException(status_code=400, detail="Please connect an Instagram account first")

    comment_id = payload.custom_comment_id or f"sim_cmt_{int(time.time()*1000)}_{random.randint(100, 999)}"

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
        commenter_username=commenter_username
    )

    return {
        "success": True,
        "simulated_comment_id": comment_id,
        "result": result
    }
