"""Rate limits on endpoints that do real work, and unique link-tap counting."""
from fastapi.testclient import TestClient

from app import ratelimit
from app.main import app as fastapi_app
from tests.conftest import auth_headers


def test_sliding_window():
    assert all(ratelimit.allow("t:window", 3, 60) for _ in range(3))
    assert not ratelimit.allow("t:window", 3, 60)
    assert ratelimit.allow("t:other-key", 3, 60)  # limits are per key


def test_simulator_is_limited_per_user():
    alice, bob = TestClient(fastapi_app, headers=auth_headers()), TestClient(fastapi_app, headers=auth_headers())
    statuses = [alice.post("/api/simulator/message", json={"text": "hi"}).status_code for _ in range(31)]
    assert statuses[:30].count(429) == 0 and statuses[30] == 429
    assert alice.post("/api/simulator/message", json={"text": "hi"}).headers.get("retry-after") == "60"
    assert bob.post("/api/simulator/message", json={"text": "hi"}).status_code != 429  # others unaffected


def test_link_taps_count_once_per_person():
    client = TestClient(fastapi_app, headers=auth_headers(), follow_redirects=False)
    client.get("/api/auth/status")
    media_id = client.get("/api/media").json()[0]["media_id"]
    auto = client.post("/api/automations", json={
        "name": "x", "media_id": media_id, "trigger_type": "ANY_COMMENT", "follower_gate_policy": "SKIP",
        "dm_message_text": "hi", "resources": [{"name": "Go", "destination_url": "https://example.com"}]}).json()
    run = client.post("/api/simulator/comment", json={"media_id": media_id, "comment_text": "hi"}).json()["result"]
    link = f"/r/{auto['resources'][0]['id']}?e={run['execution_id']}"
    before = client.get("/api/analytics/overview").json()["link_clicks"]
    assert all(client.get(link).status_code == 302 for _ in range(3))
    assert client.get("/api/analytics/overview").json()["link_clicks"] == before + 1
