from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.auth import get_current_user, get_workspace
from app.database import get_db
from app.models import User, Workspace, Membership
from app.utils.security import is_public_https_url

router = APIRouter(prefix="/api", tags=["Users & Workspaces"])


class WorkspaceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)


def _workspaces(user: User):
    return [{"id": m.workspace.id, "name": m.workspace.name, "role": m.role}
            for m in sorted(user.memberships, key=lambda m: m.created_at)]


@router.get("/me")
def get_me(user: User = Depends(get_current_user)):
    """The signed-in user and the workspaces they belong to (first one is the default)."""
    return {"id": user.id, "email": user.email, "workspaces": _workspaces(user)}


@router.post("/workspaces")
def create_workspace(payload: WorkspaceCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ws = Workspace(name=payload.name.strip())
    db.add(ws)
    db.flush()
    db.add(Membership(user_id=user.id, workspace_id=ws.id, role="owner"))
    db.commit()
    return {"id": ws.id, "name": ws.name, "role": "owner"}


class WorkspaceUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    webhook_url: str | None = Field(default=None, max_length=2000)  # "" clears it


@router.get("/workspace")
def get_workspace_settings(ws: Workspace = Depends(get_workspace)):
    return {"id": ws.id, "name": ws.name, "webhook_url": ws.webhook_url}


@router.patch("/workspace")
def update_workspace_settings(payload: WorkspaceUpdate, ws: Workspace = Depends(get_workspace), db: Session = Depends(get_db)):
    if payload.name is not None:
        ws.name = payload.name.strip()
    if payload.webhook_url is not None:
        url = payload.webhook_url.strip()
        if url and not is_public_https_url(url):
            raise HTTPException(status_code=400, detail="Use a public https:// address, like the one Zapier or Make gives you.")
        ws.webhook_url = url or None
    db.commit()
    return {"id": ws.id, "name": ws.name, "webhook_url": ws.webhook_url}
