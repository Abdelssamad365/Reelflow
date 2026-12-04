from typing import List, Optional, Any, Dict
from pydantic import BaseModel, Field, ConfigDict


class MetaCommentFrom(BaseModel):
    id: str
    username: Optional[str] = None


class MetaCommentValue(BaseModel):
    id: str  # comment_id
    text: str
    media: Optional[Dict[str, Any]] = None  # contains id of media
    from_: Optional[MetaCommentFrom] = Field(default=None, alias="from")
    parent_id: Optional[str] = None

    model_config = ConfigDict(populate_by_name=True)


class MetaWebhookChange(BaseModel):
    field: str
    value: Dict[str, Any]


class MetaWebhookEntry(BaseModel):
    id: str  # instagram_account_id
    time: int
    changes: List[MetaWebhookChange] = []


class MetaWebhookPayload(BaseModel):
    object: str
    entry: List[MetaWebhookEntry] = []


class SimulateCommentRequest(BaseModel):
    instagram_account_id: Optional[str] = None
    media_id: str
    comment_text: str
    commenter_username: Optional[str] = "tester_user"
    commenter_id: Optional[str] = "999888777"
    custom_comment_id: Optional[str] = None
    is_own_account: bool = False


class SimulateGateTapRequest(BaseModel):
    execution_id: str


class SimulateMessageRequest(BaseModel):
    sender_id: Optional[str] = None  # reuse the test commenter's ID to answer an email question
    text: str = ""
    story_mention: bool = False
