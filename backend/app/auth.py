"""Supabase-backed authentication and workspace (tenant) resolution.

Every tenant-scoped route depends on get_workspace; queries then filter by ws.id.
"""
from functools import lru_cache
from typing import Optional

import jwt
from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import Workspace, User, Membership


@lru_cache(maxsize=1)
def _jwks_client() -> jwt.PyJWKClient:
    # PyJWKClient caches keys and refetches on an unknown kid (key rotation).
    return jwt.PyJWKClient(f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1/.well-known/jwks.json")


def verify_supabase_token(token: str) -> dict:
    """Returns the token's claims, or raises HTTPException(401)."""
    try:
        alg = jwt.get_unverified_header(token).get("alg")
        if alg == "HS256":
            if not settings.SUPABASE_JWT_SECRET:
                raise HTTPException(status_code=401, detail="HS256 tokens need SUPABASE_JWT_SECRET")
            key = settings.SUPABASE_JWT_SECRET
        else:
            if not settings.SUPABASE_URL:
                raise HTTPException(status_code=500, detail="SUPABASE_URL is not configured")
            key = _jwks_client().get_signing_key_from_jwt(token).key
        return jwt.decode(token, key, algorithms=["HS256", "RS256", "ES256"], audience="authenticated")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired session")


def _bootstrap_workspace(db: Session, user: User) -> None:
    """First login: the owner claims the migrated legacy workspace; everyone else gets a fresh one."""
    if settings.OWNER_EMAIL and user.email and user.email.lower() == settings.OWNER_EMAIL.strip().lower():
        orphan = db.query(Workspace).filter(~Workspace.memberships.any()).order_by(Workspace.created_at).first()
        if orphan:
            db.add(Membership(user_id=user.id, workspace_id=orphan.id, role="owner"))
            return
    name = f"{(user.email or 'My').split('@')[0]}'s workspace"
    ws = Workspace(name=name)
    db.add(ws)
    db.flush()
    db.add(Membership(user_id=user.id, workspace_id=ws.id, role="owner"))


def get_current_user(
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db),
) -> User:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Not signed in")
    claims = verify_supabase_token(authorization[7:].strip())

    user = db.query(User).filter(User.id == claims["sub"]).first()
    if not user:
        user = User(id=claims["sub"], email=claims.get("email"))
        db.add(user)
        db.flush()
        _bootstrap_workspace(db, user)
        db.commit()
        db.refresh(user)
    return user


def get_workspace(
    x_workspace_id: Optional[str] = Header(None, alias="X-Workspace-Id"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Workspace:
    """The workspace named in X-Workspace-Id (must be a member), else the user's first one."""
    query = db.query(Membership).filter(Membership.user_id == user.id)
    if x_workspace_id:
        query = query.filter(Membership.workspace_id == x_workspace_id)
    membership = query.order_by(Membership.created_at).first()
    if not membership:
        raise HTTPException(status_code=403, detail="You don't have access to this workspace")
    return membership.workspace
