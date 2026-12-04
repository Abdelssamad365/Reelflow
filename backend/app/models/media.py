import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, Text, Integer, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class Media(Base):
    __tablename__ = "media"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    workspace_id = Column(String, ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True)
    instagram_account_id = Column(String, ForeignKey("instagram_accounts.id", ondelete="CASCADE"), nullable=False, index=True)
    media_id = Column(String, unique=True, nullable=False, index=True)
    media_type = Column(String, nullable=False)  # REELS, VIDEO, IMAGE, CAROUSEL_ALBUM
    media_product_type = Column(String, nullable=True)  # REELS, FEED
    caption = Column(Text, nullable=True)
    thumbnail_url = Column(Text, nullable=True)
    permalink = Column(String, nullable=True)
    comments_count = Column(Integer, default=0)
    published_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utcnow)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    # Relationships
    account = relationship("InstagramAccount", back_populates="media")
    automations = relationship("Automation", back_populates="media", cascade="all, delete-orphan")
