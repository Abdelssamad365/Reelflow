from datetime import datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


class ResourceBase(BaseModel):
    name: str
    destination_url: str
    campaign_tag: Optional[str] = None
    delivery_message: Optional[str] = None
    enabled: bool = True


class ResourceCreate(ResourceBase):
    pass


class ResourceResponse(ResourceBase):
    id: str
    automation_id: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AutomationBase(BaseModel):
    name: str
    media_id: Optional[str] = None  # Specific Reel media_id, or None for account-wide default
    status: str = "ACTIVE"
    priority: int = 0
    channel: Literal["comment", "dm", "story_mention"] = "comment"

    # Triggers
    trigger_type: str = "CONTAINS_ANY"  # EXACT_KEYWORD, CONTAINS_ANY, CONTAINS_ALL, ANY_COMMENT, REGEX
    keywords: List[str] = Field(default_factory=list)
    exclude_own_comments: bool = True
    exclude_duplicate_commenters: bool = True

    # Public Reply
    public_reply_enabled: bool = False
    public_reply_templates: List[str] = Field(default_factory=list)

    # Private Reply (DM)
    dm_flow_enabled: bool = True
    dm_message_text: str = "Thanks for your comment! Here is your requested resource."
    dm_quick_replies: List[str] = Field(default_factory=list)

    # Follower Gate
    follower_gate_policy: str = "SELF_ATTESTATION"  # SKIP, SELF_ATTESTATION, VERIFIED_WHEN_SUPPORTED, MANUAL
    follower_prompt_text: Optional[str] = "Follow our account to support us, then tap below to continue!"

    # Email capture
    collect_email: bool = False
    email_prompt_text: Optional[str] = None

    # Follow-up if the link wasn't tapped
    follow_up_enabled: bool = False
    follow_up_after_hours: int = Field(default=4, ge=1, le=23)  # must land inside Meta's 24h window
    follow_up_text: Optional[str] = None

    # Cooldown & Limits
    cooldown_seconds: int = 0
    daily_action_limit: Optional[int] = None


class AutomationCreate(AutomationBase):
    resources: List[ResourceCreate] = Field(default_factory=list)


class AutomationUpdate(BaseModel):
    name: Optional[str] = None
    media_id: Optional[str] = None
    status: Optional[str] = None
    priority: Optional[int] = None
    channel: Optional[Literal["comment", "dm", "story_mention"]] = None

    trigger_type: Optional[str] = None
    keywords: Optional[List[str]] = None
    exclude_own_comments: Optional[bool] = None
    exclude_duplicate_commenters: Optional[bool] = None

    public_reply_enabled: Optional[bool] = None
    public_reply_templates: Optional[List[str]] = None

    dm_flow_enabled: Optional[bool] = None
    dm_message_text: Optional[str] = None
    dm_quick_replies: Optional[List[str]] = None

    follower_gate_policy: Optional[str] = None
    follower_prompt_text: Optional[str] = None

    collect_email: Optional[bool] = None
    email_prompt_text: Optional[str] = None
    follow_up_enabled: Optional[bool] = None
    follow_up_after_hours: Optional[int] = Field(default=None, ge=1, le=23)
    follow_up_text: Optional[str] = None

    cooldown_seconds: Optional[int] = None
    daily_action_limit: Optional[int] = None

    resources: Optional[List[ResourceCreate]] = None


class AutomationResponse(AutomationBase):
    id: str
    instagram_account_id: str
    created_at: datetime
    updated_at: datetime
    resources: List[ResourceResponse] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)
