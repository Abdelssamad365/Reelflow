from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import engine, Base
import app.models  # Ensures all models are imported and registered on Base

from app.routers import auth, media, automations, webhooks, simulator, analytics


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize SQLite database schema
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title=settings.APP_NAME,
    description="Per-Reel Instagram Comment & DM Automation Dashboard API",
    version="1.0.0",
    lifespan=lifespan
)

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
