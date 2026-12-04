"""Phase 0: follower-gate link delivery, link buttons, click tracking, multi-rule matching."""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.main import app as fastapi_app
from app.models import InstagramAccount, Automation, Resource, Workspace
from app import worker
from tests.conftest import auth_headers
import asyncio
from app.services.execution_engine import execution_engine, GATE_PAYLOAD_PREFIX
from app.services.meta_client import meta_client
from app.services.token_vault import token_vault


@pytest.fixture
def db():
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=engine)
    session = sessionmaker(bind=engine)()
    ws = Workspace(name="T")
    session.add(ws)
    session.flush()
    session.add(InstagramAccount(
        workspace_id=ws.id,
        instagram_user_id="ig_1", username="creator",
        encrypted_access_token=token_vault.encrypt("tok"), connection_status="CONNECTED"
    ))
    session.commit()
    yield session
    session.close()


def _automation(db, **kw):
    account = db.query(InstagramAccount).first()
    auto = Automation(workspace_id=account.workspace_id, instagram_account_id=account.id, media_id="reel_1", status="ACTIVE",
                      dm_flow_enabled=True, dm_message_text="Here you go {{commenter_name}}", **kw)
    db.add(auto)
    db.commit()
    db.add(Resource(automation_id=auto.id, name="Playbook", destination_url="https://x.com/p?ref=ig", campaign_tag="r1"))
    db.commit()
    return auto


async def _comment(db, text, comment_id="c1"):
    account = db.query(InstagramAccount).first()
    return await execution_engine.process_comment(
        db=db, instagram_account_id=account.id, media_id="reel_1", comment_id=comment_id,
        commenter_id="fan_1", comment_text=text, commenter_username="fan"
    )


def test_button_template_and_quick_reply_payloads():
    msg = meta_client.build_message("hi", buttons=[{"title": "A very long button title here", "url": "https://x.com"}])
    payload = msg["attachment"]["payload"]
    assert payload["template_type"] == "button"
    assert payload["buttons"][0] == {"type": "web_url", "url": "https://x.com", "title": "A very long button t"}

    msg = meta_client.build_message("follow us", quick_replies=[("I've followed! ✅", "GATE:abc")])
    assert msg["quick_replies"][0]["payload"] == "GATE:abc"


@pytest.mark.asyncio
async def test_gate_tap_delivers_links_once(db):
    _automation(db, name="Gated", trigger_type="CONTAINS_ANY", keywords=["guide"],
                follower_gate_policy="SELF_ATTESTATION")

    res = await _comment(db, "send the GUIDE")
    assert res["awaiting_gate_tap"] is True
    assert "RESOURCE_DELIVERY" not in res["actions_succeeded"]

    account = db.query(InstagramAccount).first()
    first = await execution_engine.deliver_gated_resources(db, account, res["execution_id"], "igsid_fan")
    assert first["status"] == "DELIVERED"
    again = await execution_engine.deliver_gated_resources(db, account, res["execution_id"], "igsid_fan")
    assert again["status"] == "ALREADY_DELIVERED"
    unknown = await execution_engine.deliver_gated_resources(db, account, "nope", "igsid_fan")
    assert unknown["status"] == "IGNORED"


@pytest.mark.asyncio
async def test_second_rule_on_same_reel_matches(db):
    _automation(db, name="Guide", priority=10, trigger_type="CONTAINS_ANY", keywords=["guide"], follower_gate_policy="SKIP")
    _automation(db, name="Price", priority=1, trigger_type="CONTAINS_ANY", keywords=["price"], follower_gate_policy="SKIP")

    res = await _comment(db, "what is the price?")
    assert res["status"] == "SUCCESS"
    assert res["automation_name"] == "Price"
    assert "RESOURCE_DELIVERY" in res["actions_succeeded"]


def test_webhook_tap_and_tracked_click_end_to_end():
    client = TestClient(fastapi_app, headers=auth_headers())
    account = client.get("/api/auth/status").json()
    media_id = client.get("/api/media").json()[1]["media_id"]
    for a in client.get("/api/automations").json():
        if a.get("media_id") == media_id:
            client.delete(f"/api/automations/{a['id']}")

    auto = client.post("/api/automations", json={
        "name": "Gate E2E", "media_id": media_id, "trigger_type": "CONTAINS_ANY", "keywords": ["LINK"],
        "dm_flow_enabled": True, "dm_message_text": "Here it is", "follower_gate_policy": "SELF_ATTESTATION",
        "resources": [{"name": "Guide", "destination_url": "https://example.com/g", "campaign_tag": "e2e"}],
    }).json()

    sim = client.post("/api/simulator/comment", json={"media_id": media_id, "comment_text": "LINK pls"}).json()["result"]
    assert sim["awaiting_gate_tap"] is True

    tap = {"object": "instagram", "entry": [{"id": account["instagram_user_id"], "time": 1, "messaging": [{
        "sender": {"id": "igsid_42"}, "recipient": {"id": account["instagram_user_id"]},
        "message": {"mid": "m1", "text": "I've followed! ✅",
                    "quick_reply": {"payload": f"{GATE_PAYLOAD_PREFIX}{sim['execution_id']}"}},
    }]}]}
    assert client.post("/api/webhooks/instagram", json=tap).json()["queued"] == 1
    assert asyncio.run(worker.run_once()) == 1
    assert client.get("/api/analytics/activity").json()["items"][0]["resource_delivered"] is True

    clicks_before = client.get("/api/analytics/overview").json()["link_clicks"]
    redirect = client.get(f"/r/{auto['resources'][0]['id']}?e={sim['execution_id']}", follow_redirects=False)
    assert redirect.status_code == 302
    assert redirect.headers["location"] == "https://example.com/g?utm_campaign=e2e"
    assert client.get("/api/analytics/overview").json()["link_clicks"] == clicks_before + 1


@pytest.mark.asyncio
async def test_private_reply_falls_back_to_text_links(db, monkeypatch):
    import httpx
    _automation(db, name="NoGate", trigger_type="ANY_COMMENT", follower_gate_policy="SKIP")
    sent = []

    async def fake_send_dm(**kw):
        sent.append(kw)
        if kw.get("buttons"):
            raise httpx.HTTPStatusError("templates not allowed", request=None, response=None)
        return {"message_id": "m1"}

    monkeypatch.setattr(meta_client, "send_dm", fake_send_dm)
    res = await _comment(db, "hello")
    assert res["status"] == "SUCCESS"
    assert "RESOURCE_DELIVERY" in res["actions_succeeded"]
    assert "Playbook: https://x.com/p?ref=ig&utm_campaign=r1" in sent[-1]["text"]
