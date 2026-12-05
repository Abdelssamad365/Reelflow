from typing import List
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "ReelFlow"
    DEBUG: bool = True
    PORT: int = 8000
    # Required: signs OAuth state. Generate: python -c "import secrets; print(secrets.token_urlsafe(48))"
    SECRET_KEY: str
    # Required, no default: a key committed to the repo protects nothing.
    # Generate: python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
    TOKEN_ENCRYPTION_KEY: str

    DATABASE_URL: str = "sqlite:///./reelflow.db"

    # Meta Instagram App credentials
    META_APP_ID: str = ""
    META_APP_SECRET: str = ""
    META_WEBHOOK_VERIFY_TOKEN: str = "reelflow_verify_token_secure_123"
    META_REDIRECT_URI: str = "http://localhost:8000/api/auth/meta/callback"

    # Public URL of this backend (e.g. https://api.example.com). Enables tracked /r/ links
    # in DMs; when empty, buttons point straight at the destination and clicks aren't counted.
    PUBLIC_BASE_URL: str = ""

    # Instagram API with Unified Login (default for new Meta apps): the Facebook Login for
    # Business configuration ID from Use cases > Instagram > API setup with Unified login >
    # Configure your app. Uses META_APP_ID / META_APP_SECRET. When set, it's used for Connect.
    META_LOGIN_CONFIG_ID: str = ""

    # Instagram Business Login app (older apps only) (Meta dashboard > Instagram > API setup with Instagram login).
    # Falls back to the Meta app credentials when not set separately.
    INSTAGRAM_APP_ID: str = ""
    INSTAGRAM_APP_SECRET: str = ""

    # Where the browser goes after the Instagram OAuth callback
    FRONTEND_URL: str = "http://localhost:5173"

    # Neon Auth (managed Better Auth). `neon deploy` / `neon env pull` write both to .env.local;
    # `neon neon-auth status` shows them. Tokens are EdDSA JWTs verified against the JWKS.
    NEON_AUTH_BASE_URL: str = ""
    NEON_AUTH_JWKS_URL: str = ""
    # Invite-only beta: comma-separated emails and/or @domains allowed to create a workspace.
    # Empty = anyone can sign up. People who already have a workspace are never locked out.
    SIGNUP_ALLOWED_EMAILS: str = ""
    # Tests only: lets the suite sign HS256 tokens. Never set in production.
    AUTH_TEST_JWT_SECRET: str = ""


    # Webhook worker: runs inside the API process unless disabled (then run `python -m app.worker`)
    RUN_WORKER_IN_PROCESS: bool = True
    # Meta caps automated DMs per account per hour; stay under it and queue the rest
    DM_HOURLY_LIMIT: int = 190

    # When false, uses real Meta Graph API for production interactions
    MOCK_META_API: bool = False

    CORS_ORIGINS: str = "http://localhost:3000,http://localhost:5173"

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )


settings = Settings()


def instagram_app_credentials() -> tuple[str, str]:
    return (settings.INSTAGRAM_APP_ID or settings.META_APP_ID,
            settings.INSTAGRAM_APP_SECRET or settings.META_APP_SECRET)
