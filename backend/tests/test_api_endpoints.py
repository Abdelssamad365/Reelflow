import pytest
from fastapi.testclient import TestClient
from app.main import app as fastapi_app
from tests.conftest import auth_headers
from app.database import engine, Base
from app import models  # ensure models are loaded

# Ensure database tables exist
Base.metadata.create_all(bind=engine)


@pytest.fixture
def client():
    # One user for the module: these tests build on each other (status connects the mock account)
    return TestClient(fastapi_app, headers=auth_headers(sub="api-endpoints-user"))


def test_health_endpoint(client):
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["app"] == "ReelFlow"


def test_auth_status_endpoint(client):
    response = client.get("/api/auth/status")
    assert response.status_code == 200
    data = response.json()
    assert "username" in data
    assert data["connection_status"] == "CONNECTED"


def test_media_list_endpoint(client):
    response = client.get("/api/media")
    assert response.status_code == 200
    media_list = response.json()
    assert len(media_list) > 0
    first_item = media_list[0]
    assert "media_id" in first_item
    assert "caption" in first_item


def test_create_and_toggle_automation(client):
    # 1. Get first media item
    media_res = client.get("/api/media")
    media_id = media_res.json()[0]["media_id"]

    # Clean up any pre-existing automation for this media item
    autos_res = client.get("/api/automations")
    for a in autos_res.json():
        if a.get("media_id") == media_id:
            client.delete(f"/api/automations/{a['id']}")

    # 2. Create automation for this Reel
    payload = {
        "name": "Integration Test Reel Flow",
        "media_id": media_id,
        "status": "ACTIVE",
        "trigger_type": "CONTAINS_ANY",
        "keywords": ["TEST", "DEMO"],
        "public_reply_enabled": True,
        "public_reply_templates": ["Thanks @{{commenter_name}}! Test reply."],
        "dm_flow_enabled": True,
        "dm_message_text": "Hey there! Here is your test link.",
        "follower_gate_policy": "SKIP",
        "resources": [
            {
                "name": "Demo PDF",
                "destination_url": "https://example.com/demo.pdf",
                "campaign_tag": "test_camp"
            }
        ]
    }
    create_res = client.post("/api/automations", json=payload)
    assert create_res.status_code == 200
    auto = create_res.json()
    auto_id = auto["id"]
    assert auto["name"] == "Integration Test Reel Flow"
    assert len(auto["resources"]) == 1

    # 3. Toggle status
    toggle_res = client.post(f"/api/automations/{auto_id}/toggle")
    assert toggle_res.status_code == 200
    assert toggle_res.json()["status"] == "PAUSED"

    # Toggle back to ACTIVE
    toggle_back = client.post(f"/api/automations/{auto_id}/toggle")
    assert toggle_back.status_code == 200
    assert toggle_back.json()["status"] == "ACTIVE"

    # 4. Test simulator endpoint with matching comment
    sim_res = client.post("/api/simulator/comment", json={
        "media_id": media_id,
        "comment_text": "Send me the DEMO please!",
        "commenter_username": "happy_customer",
        "commenter_id": "cust_12345"
    })
    assert sim_res.status_code == 200
    sim_data = sim_res.json()
    assert sim_data["success"] is True
    assert sim_data["result"]["status"] == "SUCCESS"
    assert "PUBLIC_REPLY" in sim_data["result"]["actions_succeeded"]
    assert "PRIVATE_DM" in sim_data["result"]["actions_succeeded"]

    # 5. Check analytics overview
    metrics_res = client.get("/api/analytics/overview")
    assert metrics_res.status_code == 200
    metrics = metrics_res.json()
    # Simulator test runs never count toward the creator's numbers
    assert metrics["comments_received"] == 0
    assert metrics["comments_matched"] == 0

    # 6. Check activity logs
    activity_res = client.get("/api/analytics/activity")
    assert activity_res.status_code == 200
    logs = activity_res.json()
    assert logs["total"] >= 1
    assert logs["items"][0]["commenter_username"] == "happy_customer"
