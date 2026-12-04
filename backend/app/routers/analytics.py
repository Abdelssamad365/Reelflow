from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.auth import get_workspace
from app.database import get_db
from app.models import Workspace
from app.models.media import Media
from app.models.automation import Automation
from app.models.execution import CommentEvent, AutomationExecution, LinkClick
from app.schemas.analytics import OverviewMetrics, ActivityLogsResponse, ActivityLogItem

router = APIRouter(prefix="/api/analytics", tags=["Analytics & Activity Logs"])


@router.get("/overview", response_model=OverviewMetrics)
def get_overview_metrics(ws: Workspace = Depends(get_workspace), db: Session = Depends(get_db)):
    """
    Computes high-level KPI metrics for the dashboard overview.
    """
    total_comments = db.query(CommentEvent).filter(CommentEvent.workspace_id == ws.id).count()
    active_automations = db.query(Automation).filter(Automation.workspace_id == ws.id).filter(Automation.status == "ACTIVE").count()
    total_reels = db.query(Media).filter(Media.workspace_id == ws.id).count()

    total_executions = db.query(AutomationExecution).filter(AutomationExecution.workspace_id == ws.id).count()
    matched_comments = db.query(AutomationExecution).filter(AutomationExecution.workspace_id == ws.id).filter(
        AutomationExecution.status.in_(["SUCCESS", "PARTIAL"])
    ).count()

    public_replies = db.query(AutomationExecution).filter(AutomationExecution.workspace_id == ws.id).filter(
        AutomationExecution.public_reply_sent == True
    ).count()

    dms_sent = db.query(AutomationExecution).filter(AutomationExecution.workspace_id == ws.id).filter(
        AutomationExecution.dm_sent == True
    ).count()

    resources_delivered = db.query(AutomationExecution).filter(AutomationExecution.workspace_id == ws.id).filter(
        AutomationExecution.resource_delivered == True
    ).count()

    link_clicks = db.query(LinkClick).filter(LinkClick.workspace_id == ws.id).count()

    failed_actions = db.query(AutomationExecution).filter(AutomationExecution.workspace_id == ws.id).filter(
        AutomationExecution.status == "FAILED"
    ).count()

    match_rate = round((matched_comments / total_comments * 100), 1) if total_comments > 0 else 0.0

    return OverviewMetrics(
        comments_received=total_comments,
        comments_matched=matched_comments,
        public_replies_sent=public_replies,
        dms_sent=dms_sent,
        resources_delivered=resources_delivered,
        link_clicks=link_clicks,
        failed_actions=failed_actions,
        active_automations_count=active_automations,
        total_reels_count=total_reels,
        match_rate_percentage=match_rate
    )


@router.get("/activity", response_model=ActivityLogsResponse)
def get_activity_logs(
    media_id: Optional[str] = Query(None, description="Filter by media_id"),
    status: Optional[str] = Query(None, description="Filter by status"),
    search: Optional[str] = Query(None, description="Search comment or username"),
    limit: int = Query(50, le=100),
    offset: int = Query(0, ge=0),
    ws: Workspace = Depends(get_workspace),
    db: Session = Depends(get_db)
):
    """
    Returns searchable, filterable activity history of received comments and attempted actions.
    """
    query = db.query(AutomationExecution).filter(AutomationExecution.workspace_id == ws.id).join(CommentEvent)

    if media_id:
        query = query.filter(CommentEvent.media_id == media_id)

    if status:
        query = query.filter(AutomationExecution.status == status.upper())

    if search:
        query = query.filter(
            (CommentEvent.comment_text.ilike(f"%{search}%")) |
            (CommentEvent.commenter_username.ilike(f"%{search}%"))
        )

    total = query.count()
    executions = query.order_by(AutomationExecution.started_at.desc()).offset(offset).limit(limit).all()

    items = []
    for exec_item in executions:
        event = exec_item.comment_event
        automation = exec_item.automation

        items.append(
            ActivityLogItem(
                id=exec_item.id,
                timestamp=exec_item.started_at,
                media_id=event.media_id if event else "unknown",
                comment_id=event.comment_id if event else "unknown",
                commenter_username=event.commenter_username if event else None,
                comment_text=event.comment_text if event else "",
                automation_id=automation.id if automation else None,
                automation_name=automation.name if automation else None,
                status=exec_item.status,
                eligibility_status=exec_item.eligibility_status or "SKIPPED",
                public_reply_sent=exec_item.public_reply_sent,
                dm_sent=exec_item.dm_sent,
                resource_delivered=exec_item.resource_delivered,
                actions_attempted=exec_item.actions_attempted or [],
                actions_succeeded=exec_item.actions_succeeded or [],
                error_summary=exec_item.error_summary
            )
        )

    return ActivityLogsResponse(items=items, total=total)
