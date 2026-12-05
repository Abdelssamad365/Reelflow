import asyncio
import logging
from contextlib import asynccontextmanager
from typing import Optional
from fastapi import FastAPI, Depends, HTTPException
from fastapi.responses import RedirectResponse
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
import app.models  # Ensures all models are imported and registered on Base
from app import worker
from app.migrate import run_migrations
from app.models import Resource, AutomationExecution, LinkClick
from app.services.execution_engine import destination_url
from app.ratelimit import per_ip

from app.routers import auth, media, automations, webhooks, simulator, analytics, workspaces, contacts

# App loggers (reelflow.*) at INFO on stderr, which Render shows in Logs
logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):
    run_migrations()
    worker_task = asyncio.create_task(worker.run_forever()) if settings.RUN_WORKER_IN_PROCESS else None
    yield
    if worker_task:
        worker_task.cancel()


app = FastAPI(
    title=settings.APP_NAME,
    description="Per-Reel Instagram Comment & DM Automation Dashboard API",
    version="1.0.0",
    lifespan=lifespan
)

# Auth is per-route: tenant routes depend on app.auth.get_workspace.
# Public by design: /health, /r/{id}, /api/webhooks/{instagram,meta}, /api/auth/meta/callback.

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if settings.DEBUG else settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(workspaces.router)
app.include_router(auth.router)
app.include_router(media.router)
app.include_router(automations.router)
app.include_router(webhooks.router)
app.include_router(webhooks.meta_router)
app.include_router(simulator.router)
app.include_router(analytics.router)
app.include_router(contacts.router)


@app.get("/r/{resource_id}", dependencies=[Depends(per_ip("link", 120))])
def track_link_click(resource_id: str, e: Optional[str] = None, db: Session = Depends(get_db)):
    """Public redirect behind DM link buttons: logs the click, then sends the user on."""
    resource = db.query(Resource).filter(Resource.id == resource_id).first()
    if not resource:
        raise HTTPException(status_code=404, detail="Link not found")
    ws_id = resource.automation.workspace_id
    execution_exists = e and db.query(AutomationExecution.id).filter(
        AutomationExecution.id == e, AutomationExecution.workspace_id == ws_id).first()
    # Count each person's tap on a link once: repeat taps (or a bot replaying the URL)
    # still redirect but don't inflate the numbers.
    already_counted = execution_exists and db.query(LinkClick.id).filter(
        LinkClick.execution_id == e, LinkClick.resource_id == resource.id).first()
    if not already_counted:
        db.add(LinkClick(workspace_id=ws_id, resource_id=resource.id,
                         execution_id=e if execution_exists else None))
        db.commit()
    return RedirectResponse(url=destination_url(resource), status_code=302)


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "app": settings.APP_NAME,
        "mock_mode": settings.MOCK_META_API,
        "database": "connected"
    }


@app.get("/")
def root():
    return {
        "message": "Welcome to ReelFlow API",
        "docs_url": "/docs",
        "health_url": "/health"
    }
