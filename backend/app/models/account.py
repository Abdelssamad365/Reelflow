import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, Text
from sqlalchemy.orm import relationship
from app.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class InstagramAccount(Base):
    __tablename__ = "instagram_accounts"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    instagram_user_id = Column(String, unique=True, nullable=False, index=True)
    username = Column(String, nullable=False, index=True)
    name = Column(String, nullable=True)
    profile_picture_url = Column(String, nullable=True)
    encrypted_access_token = Column(Text, nullable=False)
    token_expires_at = Column(DateTime, nullable=True)
    connection_status = Column(String, default="CONNECTED")  # CONNECTED, EXPIRED, DISCONNECTED
    permissions = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utcnow)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    # Relationships
    media = relationship("Media", back_populates="account", cascade="all, delete-orphan")
    automations = relationship("Automation", back_populates="account", cascade="all, delete-orphan")
    comment_events = relationship("CommentEvent", back_populates="account", cascade="all, delete-orphan")


class SystemSetting(Base):
    __tablename__ = "system_settings"

    key = Column(String, primary_key=True, index=True)
    value = Column(Text, nullable=True)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)


def get_system_setting(db, key: str, default: str | None = None) -> str | None:
    item = db.query(SystemSetting).filter(SystemSetting.key == key).first()
    if item and item.value is not None:
        return item.value
    return default


def set_system_setting(db, key: str, value: str | None) -> None:
    item = db.query(SystemSetting).filter(SystemSetting.key == key).first()
    if item:
        item.value = value
        item.updated_at = utcnow()
    else:
        item = SystemSetting(key=key, value=value)
        db.add(item)
    db.commit()
