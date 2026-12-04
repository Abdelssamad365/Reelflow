import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, Text, Integer, Boolean, ForeignKey, JSON
from sqlalchemy.orm import relationship
from app.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class Automation(Base):
    __tablename__ = "automations"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    workspace_id = Column(String, ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True)
    instagram_account_id = Column(String, ForeignKey("instagram_accounts.id", ondelete="CASCADE"), nullable=False, index=True)
    media_id = Column(String, ForeignKey("media.media_id", ondelete="CASCADE"), nullable=True, index=True)
    name = Column(String, nullable=False)
    status = Column(String, default="ACTIVE", index=True)  # ACTIVE, PAUSED, DRAFT, ERROR
    priority = Column(Integer, default=0)

    # Where the trigger comes from: comment (on media_id, or any post when null),
    # dm (keyword in a DM or story reply), story_mention (someone mentions you in their story)
    channel = Column(String, nullable=False, default="comment", server_default="comment")

    # Trigger Configuration
    trigger_type = Column(String, default="CONTAINS_ANY")  # EXACT_KEYWORD, CONTAINS_ANY, CONTAINS_ALL, ANY_COMMENT, REGEX
    keywords = Column(JSON, default=list)  # List of keywords/phrases
    exclude_own_comments = Column(Boolean, default=True)
    exclude_duplicate_commenters = Column(Boolean, default=True)

    # Public Comment Reply Configuration
    public_reply_enabled = Column(Boolean, default=False)
    public_reply_templates = Column(JSON, default=list)  # List of candidate reply messages for rotation

    # Private Message (DM) Configuration
    dm_flow_enabled = Column(Boolean, default=True)
    dm_message_text = Column(Text, nullable=False, default="Thanks for your comment! Here is your link.")
    dm_quick_replies = Column(JSON, default=list)  # List of button texts: ["Get Playbook", "Learn More"]

    # Follower Gate Policy
    # Options: SKIP, SELF_ATTESTATION, VERIFIED_WHEN_SUPPORTED, MANUAL
    follower_gate_policy = Column(String, default="SELF_ATTESTATION")
    follower_prompt_text = Column(Text, nullable=True, default="Follow our account to support us, then tap below!")

    # Ask for an email before sending the link (saved on the contact)
    collect_email = Column(Boolean, nullable=False, default=False, server_default="0")
    email_prompt_text = Column(Text, nullable=True)

    # Nudge people who didn't tap the link. Only possible inside the 24h window they opened.
    follow_up_enabled = Column(Boolean, nullable=False, default=False, server_default="0")
    follow_up_after_hours = Column(Integer, nullable=False, default=4, server_default="4")
    follow_up_text = Column(Text, nullable=True)

    # Controls
    cooldown_seconds = Column(Integer, default=0)
    daily_action_limit = Column(Integer, nullable=True)

    created_at = Column(DateTime, default=utcnow)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    # Relationships
    account = relationship("InstagramAccount", back_populates="automations")
    media = relationship("Media", back_populates="automations")
    resources = relationship("Resource", back_populates="automation", cascade="all, delete-orphan")
    executions = relationship("AutomationExecution", back_populates="automation", cascade="all, delete-orphan")


class Resource(Base):
    __tablename__ = "resources"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    automation_id = Column(String, ForeignKey("automations.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String, nullable=False)
    destination_url = Column(Text, nullable=False)
    campaign_tag = Column(String, nullable=True)
    delivery_message = Column(Text, nullable=True)
    enabled = Column(Boolean, default=True)
    created_at = Column(DateTime, default=utcnow)

    # Relationships
    automation = relationship("Automation", back_populates="resources")
