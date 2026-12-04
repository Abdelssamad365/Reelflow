import os
import tempfile

# Must run before any app import: env vars override backend/.env, so tests never touch
# the real database, real Meta API, or the dashboard password.
os.environ["DATABASE_URL"] = "sqlite:///" + os.path.join(tempfile.mkdtemp(), "test.db")
os.environ["MOCK_META_API"] = "true"
os.environ["ADMIN_PASSWORD"] = ""
os.environ["PUBLIC_BASE_URL"] = ""
os.environ.setdefault("TOKEN_ENCRYPTION_KEY", "Zk1PQ3B0bHVsY3ZQUjJ6c0Y0b0VzNnJ6dGVzdGtleTA=")

import pytest
from app.config import settings
from app.services.meta_client import meta_client

@pytest.fixture(autouse=True)
def enable_mock_for_tests():
    original_setting = settings.MOCK_META_API
    original_client_mock = meta_client.mock_mode
    settings.MOCK_META_API = True
    meta_client.mock_mode = True
    yield
    settings.MOCK_META_API = original_setting
    meta_client.mock_mode = original_client_mock
