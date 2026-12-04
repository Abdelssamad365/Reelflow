from datetime import datetime
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, ConfigDict


class OverviewMetrics(BaseModel):
    comments_received: int = 0
    comments_matched: int = 0
    public_replies_sent: int = 0
    dms_sent: int = 0
    resources_delivered: int = 0
    link_clicks: int = 0
    failed_actions: int = 0
    active_automations_count: int = 0
    total_reels_count: int = 0
    match_rate_percentage: float = 0.0


class ActivityLogItem(BaseModel):
    id: str
    timestamp: datetime
    media_id: str
    comment_id: str
    commenter_username: Optional[str] = None
    comment_text: str
    automation_id: Optional[str] = None
    automation_name: Optional[str] = None
    status: str
    eligibility_status: str
    public_reply_sent: bool
    dm_sent: bool
    resource_delivered: bool
    actions_attempted: List[str] = []
    actions_succeeded: List[str] = []
    error_summary: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class ActivityLogsResponse(BaseModel):
    items: List[ActivityLogItem]
    total: int
