from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict


class InstagramAccountBase(BaseModel):
    username: str
    name: Optional[str] = None
    profile_picture_url: Optional[str] = None
    instagram_user_id: str


class InstagramAccountCreate(InstagramAccountBase):
    access_token: str
    token_expires_at: Optional[datetime] = None


class InstagramAccountResponse(InstagramAccountBase):
    id: str
    connection_status: str
    token_expires_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    # Set right after connecting if Meta refused to send this account's events to us
    webhook_warning: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class ConnectAccountRequest(BaseModel):
    code: Optional[str] = None
    access_token: Optional[str] = None
    username: Optional[str] = None
    instagram_user_id: Optional[str] = None
    app_id: Optional[str] = None
    app_secret: Optional[str] = None
