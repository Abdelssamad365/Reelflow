import logging
from datetime import datetime, timezone, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.auth import get_workspace
from app.ratelimit import per_user
from app.database import get_db
from app.models import Workspace
from app.models.account import workspace_account
from app.models.media import Media
from app.models.automation import Automation
from app.schemas.media import MediaResponse
from app.services.meta_client import meta_client, describe_error, cover_url
from app.models.account import get_system_setting, set_system_setting
from app.services.token_vault import token_vault

router = APIRouter(prefix="/api/media", tags=["Reels & Media"])
log = logging.getLogger("reelflow.media")
MEDIA_RESYNC_AFTER = timedelta(hours=6)


def _map_media_response(media: Media, db: Session) -> MediaResponse:
    # Check for active or paused automation for this media
    automation = db.query(Automation).filter(
        Automation.workspace_id == media.workspace_id, Automation.media_id == media.media_id
    ).first()
    status = automation.status if automation else "NONE"
    automation_id = automation.id if automation else None

    return MediaResponse(
        id=media.id,
        instagram_account_id=media.instagram_account_id,
        media_id=media.media_id,
        media_type=media.media_type,
        media_product_type=media.media_product_type,
        caption=media.caption,
        thumbnail_url=media.thumbnail_url,
        permalink=media.permalink,
        comments_count=media.comments_count or 0,
        published_at=media.published_at,
        automation_status=status,
        automation_id=automation_id
    )


@router.get("", response_model=List[MediaResponse])
async def list_media(
    media_type: Optional[str] = Query(None, description="Filter by media_type (e.g. REELS, VIDEO)"),
    status: Optional[str] = Query(None, description="Filter by automation_status (ACTIVE, NONE, etc.)"),
    search: Optional[str] = Query(None, description="Search in caption"),
    ws: Workspace = Depends(get_workspace),
    db: Session = Depends(get_db)
):
    """
    Lists synced Reels and posts, syncing from Instagram first when the list is missing or stale.
    """
    account = workspace_account(db, ws.id)
    if not account:
        return []

    # Sync on first visit, and again once the list is stale: new Reels appear on their own and
    # cover images (Instagram links expire after a few days) stay fresh.
    synced_at = get_system_setting(db, f"media_synced_at:{account.id}")
    stale = not synced_at or datetime.now(timezone.utc) - datetime.fromisoformat(synced_at) > MEDIA_RESYNC_AFTER
    if stale:
        try:
            await sync_media(ws, db)
        except HTTPException as e:
            if not db.query(Media.id).filter(Media.instagram_account_id == account.id).first():
                raise
            log.warning("background post sync failed for @%s: %s", account.username, e.detail)  # show what we have

    query = db.query(Media).filter(Media.instagram_account_id == account.id)

    if media_type:
        query = query.filter(
            (Media.media_type == media_type) | (Media.media_product_type == media_type)
        )

    if search:
        query = query.filter(Media.caption.ilike(f"%{search}%"))

    items = query.order_by(Media.published_at.desc()).all()
    results = [_map_media_response(m, db) for m in items]

    if status:
        results = [r for r in results if r.automation_status == status.upper()]

    return results


@router.post("/sync", response_model=List[MediaResponse], dependencies=[Depends(per_user("media-sync", 6))])
async def sync_media(ws: Workspace = Depends(get_workspace), db: Session = Depends(get_db)):
    """
    Fetches the latest media and Reels from Instagram Graph API.
    """
    account = workspace_account(db, ws.id)
    if not account:
        raise HTTPException(status_code=404, detail="No connected account found to sync media")

    token = token_vault.decrypt(account.encrypted_access_token)
    try:
        raw_items = await meta_client.fetch_media(
            instagram_user_id=account.instagram_user_id,
            access_token=token
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Couldn't load your posts from Instagram. {describe_error(e)}")

    synced_items = []
    for item in raw_items:
        media_id = item["id"]
        existing = db.query(Media).filter(Media.workspace_id == ws.id, Media.media_id == media_id).first()

        pub_date = None
        if item.get("timestamp"):
            try:
                pub_date = datetime.fromisoformat(item["timestamp"].replace("Z", "+00:00"))
            except Exception:
                pub_date = datetime.now(timezone.utc)

        if existing:
            existing.caption = item.get("caption", existing.caption)
            existing.thumbnail_url = cover_url(item) or existing.thumbnail_url  # Instagram's image links expire; refresh each sync
            existing.comments_count = item.get("comments_count", existing.comments_count)
            existing.permalink = item.get("permalink", existing.permalink)
            synced_items.append(existing)
        else:
            new_media = Media(
                workspace_id=ws.id,
                instagram_account_id=account.id,
                media_id=media_id,
                media_type=item.get("media_type", "VIDEO"),
                media_product_type=item.get("media_product_type", "REELS"),
                caption=item.get("caption", ""),
                thumbnail_url=cover_url(item),
                permalink=item.get("permalink", ""),
                comments_count=item.get("comments_count", 0),
                published_at=pub_date
            )
            db.add(new_media)
            synced_items.append(new_media)

    db.commit()
    set_system_setting(db, f"media_synced_at:{account.id}", datetime.now(timezone.utc).isoformat())
    for m in synced_items:
        db.refresh(m)

    return [_map_media_response(m, db) for m in synced_items]


@router.get("/{media_id}", response_model=MediaResponse)
def get_media_detail(media_id: str, ws: Workspace = Depends(get_workspace), db: Session = Depends(get_db)):
    """
    Returns media details and linked automation status.
    """
    media = db.query(Media).filter(Media.workspace_id == ws.id, Media.media_id == media_id).first()
    if not media:
        raise HTTPException(status_code=404, detail=f"Media {media_id} not found")

    return _map_media_response(media, db)
