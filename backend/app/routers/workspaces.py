from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import User, Workspace, Membership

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
