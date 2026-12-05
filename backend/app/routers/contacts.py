import csv
import io
from typing import Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.auth import get_workspace
from app.ratelimit import per_user
from app.database import get_db
from app.models import Contact, Automation, Workspace
from app.routers.simulator import TEST_SENDER_PREFIX

router = APIRouter(prefix="/api/contacts", tags=["Contacts"])


def _query(db: Session, ws: Workspace, search: Optional[str], with_email: bool):
    q = db.query(Contact, Automation.name).outerjoin(Automation, Contact.last_automation_id == Automation.id) \
        .filter(Contact.workspace_id == ws.id, ~Contact.igsid.like(f"{TEST_SENDER_PREFIX}%"))  # not test runs
    if search:
        q = q.filter(Contact.username.ilike(f"%{search}%") | Contact.email.ilike(f"%{search}%"))
    if with_email:
        q = q.filter(Contact.email.isnot(None))
    return q.order_by(Contact.last_seen_at.desc())


def _row(contact: Contact, automation_name: Optional[str]) -> dict:
    return {
        "id": contact.id,
        "username": contact.username,
        "email": contact.email,
        "email_captured_at": contact.email_captured_at,
        "last_automation": automation_name,
        "first_seen_at": contact.first_seen_at,
        "last_seen_at": contact.last_seen_at,
    }


@router.get("")
def list_contacts(
    search: Optional[str] = Query(None),
    with_email: bool = Query(False),
    limit: int = Query(100, le=500),
    offset: int = Query(0, ge=0),
    ws: Workspace = Depends(get_workspace),
    db: Session = Depends(get_db),
):
    """People who triggered an automation, most recent first."""
    q = _query(db, ws, search, with_email)
    return {"total": q.count(), "items": [_row(c, name) for c, name in q.offset(offset).limit(limit).all()]}


def _cell(value) -> str:
    """Spreadsheet-safe cell: values starting with = + - @ would run as formulas in Excel/Sheets."""
    text = "" if value is None else str(value)
    return "'" + text if text[:1] in ("=", "+", "-", "@", "\t", "\r") else text


@router.get("/export", dependencies=[Depends(per_user("contacts-export", 10))])
def export_contacts(
    with_email: bool = Query(False),
    ws: Workspace = Depends(get_workspace),
    db: Session = Depends(get_db),
):
    """All contacts as CSV."""
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["instagram_username", "email", "email_captured_at", "last_automation", "first_seen_at", "last_seen_at"])
    for contact, name in _query(db, ws, None, with_email).all():
        writer.writerow([_cell(v) for v in (contact.username, contact.email, contact.email_captured_at, name,
                                            contact.first_seen_at, contact.last_seen_at)])
    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="reelflow-contacts.csv"'},
    )
