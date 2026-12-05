import os
import tempfile

# Must run before any app import: env vars override backend/.env, so tests never touch
# the real database, real Meta API, or real Neon Auth.
os.environ["DATABASE_URL"] = "sqlite:///" + os.path.join(tempfile.mkdtemp(), "test.db")
os.environ["MOCK_META_API"] = "true"
os.environ["PUBLIC_BASE_URL"] = ""
os.environ["NEON_AUTH_BASE_URL"] = ""
os.environ["NEON_AUTH_JWKS_URL"] = ""
os.environ["AUTH_TEST_JWT_SECRET"] = "test-auth-jwt-secret-at-least-32-bytes-long!"
os.environ["SECRET_KEY"] = "test-secret-key-that-is-long-enough-for-hs256"
os.environ["RUN_WORKER_IN_PROCESS"] = "false"
os.environ["TOKEN_ENCRYPTION_KEY"] = "Zk1PQ3B0bHVsY3ZQUjJ6c0Y0b0VzNnJ6dGVzdGtleTA="

import time
import uuid

import jwt
import pytest
from app.config import settings
from app.database import Base, engine
import app.models  # noqa: F401  registers every table
from app.services.meta_client import meta_client

# Every test file gets the schema, whatever order (or subset) pytest runs them in.
Base.metadata.create_all(bind=engine)


def auth_headers(sub: str | None = None, email: str | None = None) -> dict:
    """A test access token shaped like Neon Auth's (sub = user id, email) for a (new) user."""
    sub = sub or str(uuid.uuid4())
    token = jwt.encode(
        {"sub": sub, "email": email or f"{sub[:8]}@test.dev", "aud": "authenticated", "exp": int(time.time()) + 3600},
        os.environ["AUTH_TEST_JWT_SECRET"], algorithm="HS256",
    )
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(autouse=True)
def enable_mock_for_tests():
    original_setting = settings.MOCK_META_API
    original_client_mock = meta_client.mock_mode
    settings.MOCK_META_API = True
    meta_client.mock_mode = True
    yield
    settings.MOCK_META_API = original_setting
    meta_client.mock_mode = original_client_mock
