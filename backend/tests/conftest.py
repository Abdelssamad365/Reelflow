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
