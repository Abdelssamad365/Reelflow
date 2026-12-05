"""Phase 1: every tenant route is scoped to the caller's workspace."""
import asyncio
from urllib.parse import urlsplit, parse_qs

from fastapi.testclient import TestClient

from app import worker
from app.main import app as fastapi_app
from tests.conftest import auth_headers


def _client():
    return TestClient(fastapi_app, headers=auth_headers())


def _setup(client):
    account = client.get("/api/auth/status").json()
    media = client.get("/api/media").json()
    auto = client.post("/api/automations", json={
        "name": "Mine", "media_id": media[0]["media_id"], "trigger_type": "ANY_COMMENT",
        "follower_gate_policy": "SKIP",
    }).json()
    return account, media, auto


def test_unauthenticated_requests_are_rejected():
    anon = TestClient(fastapi_app)
    for path in ["/api/me", "/api/media", "/api/automations", "/api/analytics/overview", "/api/auth/status"]:
        assert anon.get(path).status_code == 401, path
    bad = TestClient(fastapi_app, headers={"Authorization": "Bearer not-a-jwt"})
    assert bad.get("/api/media").status_code == 401


def test_workspaces_cannot_see_or_touch_each_other():
    alice, bob = _client(), _client()
    a_account, a_media, a_auto = _setup(alice)
    b_account, b_media, _ = _setup(bob)

    assert a_account["instagram_user_id"] != b_account["instagram_user_id"]
    assert {m["media_id"] for m in a_media}.isdisjoint({m["media_id"] for m in b_media})

    # Bob can't list, read, change, toggle or delete Alice's automation
    assert a_auto["id"] not in [a["id"] for a in bob.get("/api/automations").json()]
    assert bob.get(f"/api/automations/{a_auto['id']}").status_code == 404
    assert bob.put(f"/api/automations/{a_auto['id']}", json={"name": "pwned"}).status_code == 404
    assert bob.post(f"/api/automations/{a_auto['id']}/toggle").status_code == 404
    assert bob.delete(f"/api/automations/{a_auto['id']}").status_code == 404
    assert bob.get(f"/api/media/{a_media[0]['media_id']}").status_code == 404
    # ...or point his own automation at Alice's Reel
    assert bob.post("/api/automations", json={"name": "x", "media_id": a_media[1]["media_id"]}).status_code == 404

    # Bob can't switch into Alice's workspace
    a_ws = alice.get("/api/me").json()["workspaces"][0]["id"]
    assert bob.get("/api/automations", headers={"X-Workspace-Id": a_ws}).status_code == 403

    # A comment on Alice's account only shows up in Alice's workspace
    comment = {"object": "instagram", "entry": [{"id": a_account["instagram_user_id"], "time": 1, "changes": [{
        "field": "comments",
        "value": {"id": "c_iso_1", "text": "hi", "from": {"id": "fan", "username": "fan"},
                  "media": {"id": a_media[0]["media_id"]}},
    }]}]}
    assert TestClient(fastapi_app).post("/api/webhooks/instagram", json=comment).json()["queued"] == 1
    asyncio.run(worker.run_once())
    assert alice.get("/api/analytics/overview").json()["comments_received"] == 1
    assert bob.get("/api/analytics/overview").json()["comments_received"] == 0

    # Events for accounts nobody connected are dropped, not routed to someone
    stranger = {**comment, "entry": [{**comment["entry"][0], "id": "not_connected"}]}
    assert TestClient(fastapi_app).post("/api/webhooks/instagram", json=stranger).json()["queued"] == 0


def test_instagram_oauth_flow_connects_to_the_right_workspace():
    client = TestClient(fastapi_app, headers=auth_headers(), follow_redirects=False)
    ws_id = client.get("/api/me").json()["workspaces"][0]["id"]

    oauth = client.get("/api/auth/oauth-url").json()
    callback = urlsplit(oauth["oauth_url"])
    res = client.get(callback.path, params={k: v[0] for k, v in parse_qs(callback.query).items()})
    assert res.status_code == 307 and res.headers["location"].endswith("/?connected=true")
    assert client.get("/api/auth/status").json()["instagram_user_id"] == f"mock_{ws_id}"

    # A tampered state is refused
    res = client.get(callback.path, params={"code": "x", "state": "forged"})
    assert "oauth_error=expired" in res.headers["location"]


def test_new_users_never_join_an_unowned_workspace_and_throttle_defers_jobs(monkeypatch):
    from app.config import settings
    from app.database import SessionLocal
    from app.models import Workspace, Job

    db = SessionLocal()
    unowned = Workspace(name="My workspace")  # what migration 0002 creates for pre-multi-tenant data
    db.add(unowned)
    db.commit()

    # Whatever their email, every new user gets a fresh workspace of their own
    owner = TestClient(fastapi_app, headers=auth_headers(email="owner@example.com"))
    other = TestClient(fastapi_app, headers=auth_headers(email="someone@example.com"))
    owner_ws = owner.get("/api/me").json()["workspaces"]
    other_ws = other.get("/api/me").json()["workspaces"]
    assert len(owner_ws) == len(other_ws) == 1
    assert unowned.id not in {owner_ws[0]["id"], other_ws[0]["id"]} and owner_ws[0]["id"] != other_ws[0]["id"]

    # Over the hourly DM limit, comment jobs wait instead of running
    account = owner.get("/api/auth/status").json()
    monkeypatch.setattr(settings, "DM_HOURLY_LIMIT", 0)
    job = Job(kind="comment", payload={"instagram_account_id": account["id"], "media_id": "m", "comment_id": "c",
                                       "commenter_id": "u", "comment_text": "hi"})
    db.add(job)
    db.commit()
    asyncio.run(worker.run_once())
    db.refresh(job)
    assert job.status == "PENDING" and job.attempts == 0 and job.run_at > worker.now()
    db.close()


def test_invite_only_signup(monkeypatch):
    from app.config import settings

    monkeypatch.setattr(settings, "SIGNUP_ALLOWED_EMAILS", "friend@example.com, @mybrand.co")
    existing = auth_headers(email="early@example.com")
    monkeypatch.setattr(settings, "SIGNUP_ALLOWED_EMAILS", "")
    assert TestClient(fastapi_app, headers=existing).get("/api/me").status_code == 200  # signed up while open

    monkeypatch.setattr(settings, "SIGNUP_ALLOWED_EMAILS", "friend@example.com, @mybrand.co")
    assert TestClient(fastapi_app, headers=auth_headers(email="Friend@Example.com")).get("/api/me").status_code == 200
    assert TestClient(fastapi_app, headers=auth_headers(email="anna@mybrand.co")).get("/api/me").status_code == 200
    blocked = TestClient(fastapi_app, headers=auth_headers(email="stranger@gmail.com")).get("/api/me")
    assert blocked.status_code == 403 and "invite-only" in blocked.json()["detail"]
    assert TestClient(fastapi_app, headers=existing).get("/api/me").status_code == 200  # never locked out
