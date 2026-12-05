"""Meta's deauthorize and data-deletion callbacks: signed by the app secret, delete the account's data."""
import base64
import hashlib
import hmac
import json

from fastapi.testclient import TestClient

from app.config import settings
from app.main import app as fastapi_app
from tests.conftest import auth_headers

SECRET = "test-app-secret"


def signed(payload: dict, secret: str = SECRET) -> str:
    enc = lambda b: base64.urlsafe_b64encode(b).rstrip(b"=").decode()
    body = enc(json.dumps({"algorithm": "HMAC-SHA256", **payload}).encode())
    return enc(hmac.new(secret.encode(), body.encode(), hashlib.sha256).digest()) + "." + body


def test_data_deletion_deletes_the_account_and_returns_a_status_link(monkeypatch):
    monkeypatch.setattr(settings, "META_APP_SECRET", SECRET)
    monkeypatch.setattr(settings, "INSTAGRAM_APP_SECRET", "")
    user = TestClient(fastapi_app, headers=auth_headers())
    ig_id = user.get("/api/auth/status").json()["instagram_user_id"]  # mock mode connects a demo account
    public = TestClient(fastapi_app)

    assert public.post("/api/meta/data-deletion", data={"signed_request": signed({"user_id": ig_id}, "wrong")}).status_code == 403
    assert public.post("/api/meta/data-deletion", data={"signed_request": "garbage"}).status_code == 400

    res = public.post("/api/meta/data-deletion", data={"signed_request": signed({"user_id": ig_id})})
    body = res.json()
    assert res.status_code == 200 and body["confirmation_code"] and "/data-deletion?code=" in body["url"]

    monkeypatch.setattr(settings, "MOCK_META_API", False)  # don't auto-reconnect the demo account
    assert user.get("/api/auth/status").status_code == 404


def test_deauthorize_removes_the_account(monkeypatch):
    monkeypatch.setattr(settings, "META_APP_SECRET", SECRET)
    user = TestClient(fastapi_app, headers=auth_headers())
    ig_id = user.get("/api/auth/status").json()["instagram_user_id"]
    res = TestClient(fastapi_app).post("/api/meta/deauthorize", data={"signed_request": signed({"user_id": ig_id})})
    assert res.json() == {"success": True}
    monkeypatch.setattr(settings, "MOCK_META_API", False)
    assert user.get("/api/auth/status").status_code == 404
