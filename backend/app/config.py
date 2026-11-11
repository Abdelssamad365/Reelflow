from typing import List
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "ReelFlow"
    DEBUG: bool = True
    PORT: int = 8000
    SECRET_KEY: str = "dev-secret-key-reelflow-automation-32chars-minimum"
    TOKEN_ENCRYPTION_KEY: str = "W3uJ4aQ0xV4nZ_zQe6Z3m7U2l1p8A9y0c7D6f5g4h3I="

    DATABASE_URL: str = "sqlite:///./reelflow.db"

    # Meta Instagram App credentials
    META_APP_ID: str = ""
    META_APP_SECRET: str = ""
    META_WEBHOOK_VERIFY_TOKEN: str = "reelflow_verify_token_secure_123"
    META_REDIRECT_URI: str = "http://localhost:8000/api/auth/meta/callback"

    # Optional Admin Password to lock the single-user dashboard
    ADMIN_PASSWORD: str = ""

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
