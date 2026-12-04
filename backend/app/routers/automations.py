from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.auth import get_workspace
from app.database import get_db
from app.models import Workspace, Media
from app.models.account import workspace_account
from app.models.automation import Automation, Resource
from app.schemas.automation import AutomationCreate, AutomationUpdate, AutomationResponse

router = APIRouter(prefix="/api/automations", tags=["Automations"])


@router.get("", response_model=List[AutomationResponse])
def list_automations(
    media_id: Optional[str] = Query(None, description="Filter by target media_id"),
    status: Optional[str] = Query(None, description="Filter by status (ACTIVE, PAUSED, DRAFT)"),
    ws: Workspace = Depends(get_workspace),
    db: Session = Depends(get_db)
):
    """
    Returns list of configured automations.
    """
    query = db.query(Automation).filter(Automation.workspace_id == ws.id)
    if media_id:
        query = query.filter(Automation.media_id == media_id)
    if status:
        query = query.filter(Automation.status == status.upper())

    return query.order_by(Automation.created_at.desc()).all()


@router.post("", response_model=AutomationResponse)
def create_automation(payload: AutomationCreate, ws: Workspace = Depends(get_workspace), db: Session = Depends(get_db)):
    """
    Creates a new automation rule with triggers, responses, and resources for a Reel.
    """
    account = workspace_account(db, ws.id)
    if not account:
        raise HTTPException(status_code=400, detail="Connect an Instagram account before creating automations")

    # If media_id is provided, it must be this workspace's media and not already automated
    if payload.media_id:
        if not db.query(Media).filter(Media.workspace_id == ws.id, Media.media_id == payload.media_id).first():
            raise HTTPException(status_code=404, detail=f"Media {payload.media_id} not found")
        existing = db.query(Automation).filter(
            Automation.instagram_account_id == account.id,
            Automation.media_id == payload.media_id
        ).first()
        if existing:
            raise HTTPException(
                status_code=400,
                detail=f"An automation ('{existing.name}') already exists for media {payload.media_id}. Edit or delete it first."
            )

    automation = Automation(
        workspace_id=ws.id,
        instagram_account_id=account.id,
        media_id=payload.media_id,
        name=payload.name,
        status=payload.status,
        priority=payload.priority,
        trigger_type=payload.trigger_type,
        keywords=payload.keywords,
        exclude_own_comments=payload.exclude_own_comments,
        exclude_duplicate_commenters=payload.exclude_duplicate_commenters,
        public_reply_enabled=payload.public_reply_enabled,
        public_reply_templates=payload.public_reply_templates,
        dm_flow_enabled=payload.dm_flow_enabled,
        dm_message_text=payload.dm_message_text,
        dm_quick_replies=payload.dm_quick_replies,
        follower_gate_policy=payload.follower_gate_policy,
        follower_prompt_text=payload.follower_prompt_text,
        cooldown_seconds=payload.cooldown_seconds,
        daily_action_limit=payload.daily_action_limit
    )
    db.add(automation)
    db.commit()
    db.refresh(automation)

    # Attach resources
    for res_in in payload.resources:
        resource = Resource(
            automation_id=automation.id,
            name=res_in.name,
            destination_url=res_in.destination_url,
            campaign_tag=res_in.campaign_tag,
            delivery_message=res_in.delivery_message,
            enabled=res_in.enabled
        )
        db.add(resource)

    db.commit()
    db.refresh(automation)
    return automation


@router.get("/{automation_id}", response_model=AutomationResponse)
def get_automation(automation_id: str, ws: Workspace = Depends(get_workspace), db: Session = Depends(get_db)):
    """
    Returns single automation details.
    """
    automation = db.query(Automation).filter(Automation.workspace_id == ws.id, Automation.id == automation_id).first()
    if not automation:
        raise HTTPException(status_code=404, detail="Automation not found")
    return automation


@router.put("/{automation_id}", response_model=AutomationResponse)
def update_automation(automation_id: str, payload: AutomationUpdate, ws: Workspace = Depends(get_workspace), db: Session = Depends(get_db)):
    """
    Updates an automation configuration.
    """
    automation = db.query(Automation).filter(Automation.workspace_id == ws.id, Automation.id == automation_id).first()
    if not automation:
        raise HTTPException(status_code=404, detail="Automation not found")

    update_data = payload.model_dump(exclude_unset=True)
    resources_data = update_data.pop("resources", None)
    new_media_id = update_data.get("media_id")
    if new_media_id and not db.query(Media).filter(Media.workspace_id == ws.id, Media.media_id == new_media_id).first():
        raise HTTPException(status_code=404, detail=f"Media {new_media_id} not found")

    for field, value in update_data.items():
        setattr(automation, field, value)

    # Replace resources if specified
    if resources_data is not None:
        db.query(Resource).filter(Resource.automation_id == automation.id).delete()
        for res_dict in resources_data:
            new_res = Resource(
                automation_id=automation.id,
                name=res_dict["name"],
                destination_url=res_dict["destination_url"],
                campaign_tag=res_dict.get("campaign_tag"),
                delivery_message=res_dict.get("delivery_message"),
                enabled=res_dict.get("enabled", True)
            )
            db.add(new_res)

    db.commit()
    db.refresh(automation)
    return automation


@router.post("/{automation_id}/toggle", response_model=AutomationResponse)
def toggle_automation_status(automation_id: str, ws: Workspace = Depends(get_workspace), db: Session = Depends(get_db)):
    """
    Toggles between ACTIVE and PAUSED.
    """
    automation = db.query(Automation).filter(Automation.workspace_id == ws.id, Automation.id == automation_id).first()
    if not automation:
        raise HTTPException(status_code=404, detail="Automation not found")

    automation.status = "PAUSED" if automation.status == "ACTIVE" else "ACTIVE"
    db.commit()
    db.refresh(automation)
    return automation


@router.delete("/{automation_id}")
def delete_automation(automation_id: str, ws: Workspace = Depends(get_workspace), db: Session = Depends(get_db)):
    """
    Deletes an automation rule.
    """
    automation = db.query(Automation).filter(Automation.workspace_id == ws.id, Automation.id == automation_id).first()
    if not automation:
        raise HTTPException(status_code=404, detail="Automation not found")

    db.delete(automation)
    db.commit()
    return {"success": True, "message": "Automation deleted"}
