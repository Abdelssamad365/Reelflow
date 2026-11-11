from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import engine, Base, SessionLocal
import app.models  # Ensures all models are imported and registered on Base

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
