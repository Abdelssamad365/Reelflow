"""Neon Auth (managed Better Auth) sessions and workspace (tenant) resolution.

The browser gets a short-lived EdDSA JWT from Neon Auth and sends it as a Bearer token;
we verify it against Neon Auth's JWKS. Every tenant-scoped route depends on get_workspace;
queries then filter by ws.id.
"""
from functools import lru_cache
from typing import Optional
from urllib.parse import urlsplit

import jwt
from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import Workspace, User, Membership


@lru_cache(maxsize=1)
def _jwks_client() -> jwt.PyJWKClient:
    # PyJWKClient caches keys and refetches on an unknown kid (key rotation).
    return jwt.PyJWKClient(settings.NEON_AUTH_JWKS_URL)


@lru_cache(maxsize=1)
def _auth_origin() -> str:
    parts = urlsplit(settings.NEON_AUTH_BASE_URL or settings.NEON_AUTH_JWKS_URL)
    return f"{parts.scheme}://{parts.netloc}"


def verify_access_token(token: str) -> dict:
    """Returns the token's claims, or raises HTTPException(401)."""
    try:
        alg = jwt.get_unverified_header(token).get("alg")
        if alg == "HS256":
            # Tests only. With no test secret configured, HS256 tokens are always rejected.
            if not settings.AUTH_TEST_JWT_SECRET:
                raise HTTPException(status_code=401, detail="Invalid or expired session")
            return jwt.decode(token, settings.AUTH_TEST_JWT_SECRET, algorithms=["HS256"], audience="authenticated")
        if not settings.NEON_AUTH_JWKS_URL:
            raise HTTPException(status_code=500, detail="NEON_AUTH_JWKS_URL is not configured")
        key = _jwks_client().get_signing_key_from_jwt(token).key
        # Neon Auth sets iss and aud to the Auth host's origin (checked against a real token).
        expected = _auth_origin()
        return jwt.decode(token, key, algorithms=["EdDSA"], issuer=expected, audience=expected,
                          options={"require": ["exp", "sub", "iss", "aud"]})
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired session")


def signup_allowed(email: Optional[str]) -> bool:
    """Invite-only mode: SIGNUP_ALLOWED_EMAILS lists emails and/or @domains. Empty = open sign-up."""
    allowed = {e.strip().lower() for e in settings.SIGNUP_ALLOWED_EMAILS.split(",") if e.strip()}
    if not allowed:
        return True
    email = (email or "").strip().lower()
    return bool(email) and (email in allowed or "@" + email.split("@")[-1] in allowed)


def _bootstrap_workspace(db: Session, user: User) -> None:
    """First login: every user gets their own new workspace."""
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
    claims = verify_access_token(authorization[7:].strip())

    user = db.query(User).filter(User.id == claims["sub"]).first()
    if not user:
        if not signup_allowed(claims.get("email")):
            raise HTTPException(status_code=403, detail="ReelFlow is invite-only right now. Ask for an invite to get access.")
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
