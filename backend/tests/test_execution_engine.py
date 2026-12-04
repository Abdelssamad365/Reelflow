import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.models.account import InstagramAccount
from app.models.workspace import Workspace
from app.models.media import Media
from app.models.automation import Automation, Resource
from app.models.execution import CommentEvent, AutomationExecution
from app.services.execution_engine import execution_engine
from app.services.token_vault import token_vault


@pytest.fixture
def test_db():
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=engine)
    Session = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    db = Session()

    ws = Workspace(name="Test")
    db.add(ws)
    db.flush()

    # Seed test account
    account = InstagramAccount(
        workspace_id=ws.id,
        instagram_user_id="1784140000000001",
        username="reelflow_test",
        encrypted_access_token=token_vault.encrypt("test_token"),
        connection_status="CONNECTED"
    )
    db.add(account)
    db.commit()
    db.refresh(account)

    # Seed test media (Reel)
    media = Media(
        workspace_id=ws.id,
        instagram_account_id=account.id,
        media_id="reel_test_100",
        media_type="VIDEO",
        media_product_type="REELS",
        caption="Comment PLAYBOOK to get the free link!"
    )
    db.add(media)
    db.commit()
    db.refresh(media)

    # Seed test automation
    auto = Automation(
        workspace_id=ws.id,
        instagram_account_id=account.id,
        media_id="reel_test_100",
        name="Playbook Reel Auto",
        status="ACTIVE",
        trigger_type="EXACT_KEYWORD",
        keywords=["PLAYBOOK"],
        public_reply_enabled=True,
        public_reply_templates=["Thanks @{{commenter_name}}! Check DMs."],
        dm_flow_enabled=True,
        dm_message_text="Here is your guide!",
        follower_gate_policy="SKIP"
    )
    db.add(auto)
    db.commit()
    db.refresh(auto)

    # Seed resource
    res = Resource(
        automation_id=auto.id,
        name="Growth Playbook PDF",
        destination_url="https://example.com/playbook.pdf",
        campaign_tag="reel_100"
    )
    db.add(res)
    db.commit()

    yield db
    db.close()


@pytest.mark.asyncio
async def test_execution_engine_pipeline(test_db):
    account = test_db.query(InstagramAccount).first()

    # Step 1: Matching comment
    result = await execution_engine.process_comment(
        db=test_db,
        instagram_account_id=account.id,
        media_id="reel_test_100",
        comment_id="cmt_99901",
        commenter_id="user_fan_01",
        comment_text="PLAYBOOK",
        commenter_username="fan_sarah"
    )

    assert result["status"] == "SUCCESS"
    assert "PUBLIC_REPLY" in result["actions_succeeded"]
    assert "PRIVATE_DM" in result["actions_succeeded"]
    assert "RESOURCE_DELIVERY" in result["actions_succeeded"]

    # Step 2: Deduplication - sending the same comment_id again must be SKIPPED
    dup_result = await execution_engine.process_comment(
        db=test_db,
        instagram_account_id=account.id,
        media_id="reel_test_100",
        comment_id="cmt_99901",
        commenter_id="user_fan_01",
        comment_text="PLAYBOOK",
        commenter_username="fan_sarah"
    )
    assert dup_result["status"] == "DUPLICATE_SKIPPED"


@pytest.mark.asyncio
async def test_execution_engine_no_match(test_db):
    account = test_db.query(InstagramAccount).first()

    # Non-matching comment
    result = await execution_engine.process_comment(
        db=test_db,
        instagram_account_id=account.id,
        media_id="reel_test_100",
        comment_id="cmt_99902",
        commenter_id="user_fan_02",
        comment_text="Hello world nice weather",
        commenter_username="fan_mike"
    )

    assert result["status"] == "RULE_NOT_MET"
