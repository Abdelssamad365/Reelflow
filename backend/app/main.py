from contextlib import asynccontextmanager
from typing import Optional
from fastapi import FastAPI, Request, Depends, HTTPException
from fastapi.responses import JSONResponse, RedirectResponse
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.config import settings
from app.database import engine, Base, SessionLocal, get_db
import app.models  # Ensures all models are imported and registered on Base
from app.models import Resource, AutomationExecution, LinkClick
from app.services.execution_engine import destination_url

from app.routers import auth, media, automations, webhooks, simulator, analytics


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize database schema
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title=settings.APP_NAME,
    description="Per-Reel Instagram Comment & DM Automation Dashboard API",
    version="1.0.0",
    lifespan=lifespan
)

PUBLIC_API_PATHS = {
    "/api/auth/lock-status",
    "/api/auth/unlock",
    "/api/auth/meta/callback",
    "/api/webhooks/instagram",
    "/api/webhooks/meta",
}


@app.middleware("http")
async def admin_password_guard(request: Request, call_next):
    if request.method == "OPTIONS":
        return await call_next(request)

    path = request.url.path.rstrip("/") or "/"
    if path.startswith("/api/") and path not in PUBLIC_API_PATHS:
        db = SessionLocal()
        try:
            candidate = request.headers.get("X-Admin-Password")
            if not auth.check_admin_password(candidate, db):
                return JSONResponse(
                    status_code=401,
                    content={"detail": "Dashboard is locked. Admin password required."}
                )
        finally:
            db.close()

    return await call_next(request)


# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if settings.DEBUG else settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(auth.router)
app.include_router(media.router)
app.include_router(automations.router)
app.include_router(webhooks.router)
app.include_router(simulator.router)
app.include_router(analytics.router)


@app.get("/r/{resource_id}")
def track_link_click(resource_id: str, e: Optional[str] = None, db: Session = Depends(get_db)):
    """Public redirect behind DM link buttons: logs the click, then sends the user on."""
    resource = db.query(Resource).filter(Resource.id == resource_id).first()
    if not resource:
        raise HTTPException(status_code=404, detail="Link not found")
    execution_exists = e and db.query(AutomationExecution.id).filter(AutomationExecution.id == e).first()
    db.add(LinkClick(resource_id=resource.id, execution_id=e if execution_exists else None))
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
