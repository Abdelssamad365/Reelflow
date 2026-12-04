import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, Text, Boolean, ForeignKey, JSON, UniqueConstraint
from sqlalchemy.orm import relationship
from app.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class CommentEvent(Base):
    __tablename__ = "comment_events"
    __table_args__ = (
        UniqueConstraint("instagram_account_id", "comment_id", name="uq_account_comment"),
    )

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    workspace_id = Column(String, ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True)
    instagram_account_id = Column(String, ForeignKey("instagram_accounts.id", ondelete="CASCADE"), nullable=False, index=True)
    media_id = Column(String, nullable=False, index=True)
    comment_id = Column(String, nullable=False, index=True)
    commenter_id = Column(String, nullable=False)
    commenter_username = Column(String, nullable=True)
    comment_text = Column(Text, nullable=False)
    received_at = Column(DateTime, default=utcnow)
    # Processing Status: RECEIVED, PROCESSED, SKIPPED, DUPLICATE, FAILED
    processing_status = Column(String, default="RECEIVED", index=True)

    # Relationships
    account = relationship("InstagramAccount", back_populates="comment_events")
    executions = relationship("AutomationExecution", back_populates="comment_event", cascade="all, delete-orphan")


class AutomationExecution(Base):
    __tablename__ = "automation_executions"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    workspace_id = Column(String, ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True)
    automation_id = Column(String, ForeignKey("automations.id", ondelete="CASCADE"), nullable=False, index=True)
    comment_event_id = Column(String, ForeignKey("comment_events.id", ondelete="CASCADE"), nullable=False, index=True)

    # Status: SUCCESS, PARTIAL, FAILED, SKIPPED
    status = Column(String, default="SUCCESS", index=True)
    # Eligibility: VERIFIED, SELF_ATTESTED, SKIPPED, UNKNOWN, NOT_FOLLOWING
    eligibility_status = Column(String, default="SKIPPED")

    public_reply_sent = Column(Boolean, default=False)
    public_reply_id = Column(String, nullable=True)

    dm_sent = Column(Boolean, default=False)
    dm_message_id = Column(String, nullable=True)

    resource_delivered = Column(Boolean, default=False)

    # Conversation state: who this is with, and which reply we're waiting for (GATE, EMAIL) if any
    contact_id = Column(String, ForeignKey("contacts.id", ondelete="SET NULL"), nullable=True, index=True)
    awaiting = Column(String, nullable=True)

    actions_attempted = Column(JSON, default=list)
    actions_succeeded = Column(JSON, default=list)
    error_summary = Column(Text, nullable=True)

    started_at = Column(DateTime, default=utcnow)
    completed_at = Column(DateTime, nullable=True)

    # Relationships
    automation = relationship("Automation", back_populates="executions")
    comment_event = relationship("CommentEvent", back_populates="executions")


class LinkClick(Base):
    """One row per tap on a tracked /r/ link sent in a DM."""
    __tablename__ = "link_clicks"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    workspace_id = Column(String, ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True)
    resource_id = Column(String, ForeignKey("resources.id", ondelete="CASCADE"), nullable=False, index=True)
    execution_id = Column(String, ForeignKey("automation_executions.id", ondelete="SET NULL"), nullable=True, index=True)
    clicked_at = Column(DateTime, default=utcnow)


class Contact(Base):
    """Someone who interacted with an automation. igsid is their Instagram-scoped ID."""
    __tablename__ = "contacts"
    __table_args__ = (UniqueConstraint("instagram_account_id", "igsid", name="uq_contact_account_igsid"),)

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    workspace_id = Column(String, ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True)
    instagram_account_id = Column(String, ForeignKey("instagram_accounts.id", ondelete="CASCADE"), nullable=False, index=True)
    igsid = Column(String, nullable=False)
    username = Column(String, nullable=True)
    email = Column(String, nullable=True)
    email_captured_at = Column(DateTime, nullable=True)
    last_automation_id = Column(String, ForeignKey("automations.id", ondelete="SET NULL"), nullable=True)
    first_seen_at = Column(DateTime, default=utcnow)
    last_seen_at = Column(DateTime, default=utcnow)
