import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, ForeignKey, UniqueConstraint, Text, Integer, JSON
from sqlalchemy.orm import relationship
from app.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class Workspace(Base):
    """The tenant. Every tenant-owned row carries workspace_id."""
    __tablename__ = "workspaces"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String, nullable=False)
    # Optional: we POST captured emails here (Zapier, Make, your own server)
    webhook_url = Column(String, nullable=True)
    created_at = Column(DateTime, default=utcnow)

    memberships = relationship("Membership", back_populates="workspace", cascade="all, delete-orphan")


class User(Base):
    """Mirror of a Neon Auth user; id is the JWT `sub`."""
    __tablename__ = "users"

    id = Column(String, primary_key=True)
    email = Column(String, nullable=True, index=True)
    created_at = Column(DateTime, default=utcnow)

    memberships = relationship("Membership", back_populates="user", cascade="all, delete-orphan")


class Membership(Base):
    __tablename__ = "memberships"
    __table_args__ = (UniqueConstraint("user_id", "workspace_id", name="uq_membership"),)

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    workspace_id = Column(String, ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(String, nullable=False, default="owner")  # owner, member
    created_at = Column(DateTime, default=utcnow)

    user = relationship("User", back_populates="memberships")
    workspace = relationship("Workspace", back_populates="memberships")


class Job(Base):
    """Durable work queue (webhook events). Workers claim rows with SELECT ... FOR UPDATE SKIP LOCKED."""
    __tablename__ = "jobs"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    kind = Column(String, nullable=False)  # comment, gate_tap
    payload = Column(JSON, nullable=False)
    status = Column(String, nullable=False, default="PENDING", index=True)  # PENDING, DONE, FAILED
    attempts = Column(Integer, nullable=False, default=0)
    run_at = Column(DateTime, nullable=False, default=utcnow, index=True)
    last_error = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utcnow)
