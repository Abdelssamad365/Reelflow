import pytest
from app.services.rule_evaluator import rule_evaluator
from app.models.automation import Automation
from app.models.account import InstagramAccount


@pytest.fixture
def dummy_account():
    return InstagramAccount(
        instagram_user_id="1784140000000001",
        username="my_creator_account",
        encrypted_access_token="fake"
    )


def test_exact_keyword_matching(dummy_account):
    auto = Automation(
        name="Exact Playbook Rule",
        trigger_type="EXACT_KEYWORD",
        keywords=["PLAYBOOK"],
        exclude_own_comments=True
    )

    # Positive matches
    assert rule_evaluator.evaluate(auto, "PLAYBOOK", "user1", "alice", dummy_account)[0] is True
    assert rule_evaluator.evaluate(auto, "playbook", "user1", "alice", dummy_account)[0] is True
    assert rule_evaluator.evaluate(auto, "  playbook!  ", "user1", "alice", dummy_account)[0] is True

    # Negative matches
    assert rule_evaluator.evaluate(auto, "I want the playbook please", "user1", "alice", dummy_account)[0] is False
    assert rule_evaluator.evaluate(auto, "SOMETHING_ELSE", "user1", "alice", dummy_account)[0] is False


def test_contains_any_matching(dummy_account):
    auto = Automation(
        name="Contains Any Rule",
        trigger_type="CONTAINS_ANY",
        keywords=["guide", "link", "price"],
        exclude_own_comments=True
    )

    assert rule_evaluator.evaluate(auto, "Can I get the link please?", "user1", "alice", dummy_account)[0] is True
    assert rule_evaluator.evaluate(auto, "What is the price?", "user1", "alice", dummy_account)[0] is True
    assert rule_evaluator.evaluate(auto, "Send guide!!", "user1", "alice", dummy_account)[0] is True
    assert rule_evaluator.evaluate(auto, "Cool video!", "user1", "alice", dummy_account)[0] is False


def test_contains_all_matching(dummy_account):
    auto = Automation(
        name="Contains All Rule",
        trigger_type="CONTAINS_ALL",
        keywords=["free", "masterclass"],
        exclude_own_comments=True
    )

    assert rule_evaluator.evaluate(auto, "I want the free masterclass now", "user1", "alice", dummy_account)[0] is True
    assert rule_evaluator.evaluate(auto, "free info", "user1", "alice", dummy_account)[0] is False


def test_exclude_own_comments(dummy_account):
    auto = Automation(
        name="Exclusion Rule",
        trigger_type="ANY_COMMENT",
        keywords=[],
        exclude_own_comments=True
    )

    # Comment from the creator's own ID
    matched, reason = rule_evaluator.evaluate(
        auto, "Thanks everyone!", dummy_account.instagram_user_id, "my_creator_account", dummy_account
    )
    assert matched is False
    assert "own comment" in reason.lower()

    # Comment from normal user
    matched, _ = rule_evaluator.evaluate(auto, "Nice post!", "user999", "regular_fan", dummy_account)
    assert matched is True


def test_exclude_duplicate_commenter(dummy_account):
    auto = Automation(
        name="Deduplication Rule",
        trigger_type="EXACT_KEYWORD",
        keywords=["GUIDE"],
        exclude_duplicate_commenters=True
    )

    # First time -> matched
    matched, _ = rule_evaluator.evaluate(
        auto, "GUIDE", "user1", "alice", dummy_account, has_commented_before=False
    )
    assert matched is True

    # Second time -> excluded
    matched, reason = rule_evaluator.evaluate(
        auto, "GUIDE", "user1", "alice", dummy_account, has_commented_before=True
    )
    assert matched is False
    assert "already triggered" in reason.lower()
