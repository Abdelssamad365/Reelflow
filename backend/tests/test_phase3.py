"""Phase 3: contacts, email capture, DM / story triggers, follow-ups, export, webhook settings."""
import asyncio

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app import worker
from app.database import Base
from app.main import app as fastapi_app
from app.models import InstagramAccount, Automation, Resource, Workspace, Contact, Job, LinkClick
from app.routers.contacts import _cell
from app.routers.webhooks import parse_events
from app.services.execution_engine import execution_engine
from app.services.token_vault import token_vault
from tests.conftest import auth_headers


@pytest.fixture
def db():
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=engine)
    session = sessionmaker(bind=engine)()
    ws = Workspace(name="T", webhook_url="https://hooks.example.com/x")
    session.add(ws)
    session.flush()
    session.add(InstagramAccount(workspace_id=ws.id, instagram_user_id="ig_1", username="creator",
                                 encrypted_access_token=token_vault.encrypt("tok"), connection_status="CONNECTED"))
    session.commit()
    yield session
    session.close()


def account(db):
    return db.query(InstagramAccount).first()


def automation(db, **kw):
    acc = account(db)
    defaults = dict(name="A", status="ACTIVE", channel="comment", media_id="reel_1", trigger_type="CONTAINS_ANY",
                    keywords=["guide"], dm_flow_enabled=True, dm_message_text="Here {{commenter_name}}",
                    follower_gate_policy="SKIP")
    auto = Automation(workspace_id=acc.workspace_id, instagram_account_id=acc.id, **{**defaults, **kw})
    db.add(auto)
    db.commit()
    db.add(Resource(automation_id=auto.id, name="Guide", destination_url="https://x.com/g"))
    db.commit()
    return auto


async def comment(db, text="guide please", cid="c1", who="fan_1"):
    return await execution_engine.process_comment(db=db, instagram_account_id=account(db).id, media_id="reel_1",
                                                  comment_id=cid, commenter_id=who, comment_text=text,
                                                  commenter_username="fan")


@pytest.mark.asyncio
async def test_email_capture_flow(db):
    automation(db, collect_email=True, exclude_duplicate_commenters=False)
    res = await comment(db)
    assert res["awaiting_email"] and "RESOURCE_DELIVERY" not in res["actions_succeeded"]

    bad = await execution_engine.process_message(db, account(db), "fan_1", "m1", "not an email")
    assert bad["status"] == "INVALID_EMAIL"

    ok = await execution_engine.process_message(db, account(db), "fan_1", "m2", " Fan@Example.com ")
    assert ok["status"] == "EMAIL_CAPTURED"
    contact = db.query(Contact).one()
    assert contact.email == "fan@example.com" and contact.username == "fan"
    hook = db.query(Job).filter(Job.kind == "outgoing_webhook").one()
    assert hook.payload["body"]["email"] == "fan@example.com"

    # Someone who already gave their email goes straight to the link next time
    again = await comment(db, cid="c2")
    assert "RESOURCE_DELIVERY" in again["actions_succeeded"] and not again["awaiting_email"]


@pytest.mark.asyncio
async def test_follow_gate_then_email_then_link_with_follow_up(db):
    automation(db, follower_gate_policy="SELF_ATTESTATION", collect_email=True, follow_up_enabled=True,
               follow_up_after_hours=3)
    res = await comment(db)
    assert res["awaiting_gate_tap"]

    tap = await execution_engine.deliver_gated_resources(db, account(db), res["execution_id"], "fan_1")
    assert tap["status"] == "ASKED_EMAIL"
    done = await execution_engine.process_message(db, account(db), "fan_1", "m1", "fan@example.com")
    assert done["status"] == "EMAIL_CAPTURED"

    # Link went out inside the window the fan opened, so a follow-up is scheduled
    job = db.query(Job).filter(Job.kind == "follow_up").one()
    assert (await execution_engine.send_follow_up(db, job.payload["execution_id"], "fan_1"))["status"] == "SENT"
    db.add(LinkClick(workspace_id=account(db).workspace_id, resource_id=db.query(Resource).first().id,
                     execution_id=job.payload["execution_id"]))
    db.commit()
    assert (await execution_engine.send_follow_up(db, job.payload["execution_id"], "fan_1"))["status"] == "SKIPPED"


@pytest.mark.asyncio
async def test_no_follow_up_after_a_private_reply(db):
    # A private reply to a comment doesn't open a messaging window, so no follow-up is allowed
    automation(db, follow_up_enabled=True)
    res = await comment(db)
    assert "RESOURCE_DELIVERY" in res["actions_succeeded"]
    assert db.query(Job).filter(Job.kind == "follow_up").count() == 0


@pytest.mark.asyncio
async def test_dm_keyword_and_story_mention_triggers(db):
    automation(db, name="DM", channel="dm", media_id=None, keywords=["guide"])
    automation(db, name="Mentions", channel="story_mention", media_id=None, keywords=[])

    dm = await execution_engine.process_message(db, account(db), "fan_2", "m1", "GUIDE")
    assert dm["automation_name"] == "DM" and "RESOURCE_DELIVERY" in dm["actions_succeeded"]

    # A comment with the same word doesn't fire the DM automation
    assert (await comment(db, "guide", cid="c9"))["status"] == "NO_RULE_MATCHED"

    mention = await execution_engine.process_message(db, account(db), "fan_3", "m2", story_mention=True)
    assert mention["automation_name"] == "Mentions"

    # Redelivered webhook: handled once
    assert (await execution_engine.process_message(db, account(db), "fan_2", "m1", "GUIDE"))["status"] == "DUPLICATE_SKIPPED"


def test_webhook_parses_messages_mentions_and_ignores_echoes():
    payload = {"entry": [{"id": "ig_1", "messaging": [
        {"sender": {"id": "u1"}, "message": {"mid": "m1", "text": "GUIDE"}},
        {"sender": {"id": "u2"}, "message": {"mid": "m2", "attachments": [{"type": "story_mention"}]}},
        {"sender": {"id": "ig_1"}, "message": {"mid": "m3", "text": "our reply", "is_echo": True}},
        {"sender": {"id": "u3"}, "message": {"mid": "m4", "text": "x", "quick_reply": {"payload": "ACTION_OTHER"}}},
    ]}]}
    jobs = parse_events(payload, {"ig_1": "acc"})
    assert [(j.kind, j.payload["sender_id"], j.payload["story_mention"]) for j in jobs] == \
        [("message", "u1", False), ("message", "u2", True)]


def test_csv_cells_cannot_run_formulas():
    assert _cell("=HYPERLINK(\"evil\")") == "'=HYPERLINK(\"evil\")"
    assert _cell("@sum") == "'@sum"
    assert _cell("fan@example.com") == "fan@example.com"
    assert _cell(None) == ""


def test_webhook_url_must_be_public_https():
    client = TestClient(fastapi_app, headers=auth_headers())
    for bad in ["http://example.com/hook", "https://localhost/hook", "https://169.254.169.254/latest", "https://10.0.0.5/"]:
        assert client.patch("/api/workspace", json={"webhook_url": bad}).status_code == 400, bad
    assert client.patch("/api/workspace", json={"webhook_url": ""}).json()["webhook_url"] is None


def test_contacts_are_scoped_and_exportable():
    alice, bob = TestClient(fastapi_app, headers=auth_headers()), TestClient(fastapi_app, headers=auth_headers())
    alice.get("/api/auth/status")
    media_id = alice.get("/api/media").json()[0]["media_id"]
    alice.post("/api/automations", json={"name": "x", "media_id": media_id, "trigger_type": "ANY_COMMENT",
                                         "follower_gate_policy": "SKIP", "dm_message_text": "hi"})
    alice.post("/api/simulator/comment", json={"media_id": media_id, "comment_text": "hi", "commenter_username": "fan"})

    # Test runs never become contacts
    assert alice.get("/api/contacts").json()["total"] == 0

    # A real comment (via the webhook) does, and only in Alice's workspace
    ig_id = alice.get("/api/auth/status").json()["instagram_user_id"]
    TestClient(fastapi_app).post("/api/webhooks/instagram", json={"object": "instagram", "entry": [{"id": ig_id, "changes": [{
        "field": "comments", "value": {"id": "real_c1", "text": "hi", "from": {"id": "real_fan", "username": "fan"},
                                       "media": {"id": media_id}}}]}]})
    asyncio.run(worker.run_once())
    assert alice.get("/api/contacts").json()["total"] == 1
    assert bob.get("/api/contacts").json()["total"] == 0
    csv_text = alice.get("/api/contacts/export").text
    assert csv_text.splitlines()[0].startswith("instagram_username,email") and "fan" in csv_text


@pytest.mark.asyncio
async def test_email_found_inside_a_sentence_and_question_stops_after_three_misses(db):
    automation(db, collect_email=True, exclude_duplicate_commenters=False)
    await comment(db)
    ok = await execution_engine.process_message(db, account(db), "fan_1", "m1", "sure! it's Maya.Fan@Example.com thanks")
    assert ok["status"] == "EMAIL_CAPTURED" and db.query(Contact).one().email == "maya.fan@example.com"

    automation(db, name="B", collect_email=True, keywords=["promo"], exclude_duplicate_commenters=False)
    await comment(db, "promo", cid="c2", who="fan_2")
    statuses = [(await execution_engine.process_message(db, account(db), "fan_2", f"x{i}", "what?"))["status"] for i in range(4)]
    assert statuses[:3] == ["INVALID_EMAIL", "INVALID_EMAIL", "EMAIL_GAVE_UP"]
    assert statuses[3] in ("NO_RULE_MATCHED", "RULE_NOT_MET")  # no longer treated as an email answer
