from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict


class MediaResponse(BaseModel):
    id: str
    instagram_account_id: str
    media_id: str
    media_type: str
    media_product_type: Optional[str] = None
    caption: Optional[str] = None
    thumbnail_url: Optional[str] = None
    permalink: Optional[str] = None
    comments_count: int = 0
    published_at: Optional[datetime] = None
    automation_status: Optional[str] = "NONE"  # NONE, ACTIVE, PAUSED, DRAFT, ERROR
    automation_id: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)
