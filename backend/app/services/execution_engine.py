import random
import re
from datetime import datetime, timezone, timedelta
from typing import Dict, Any, List, Optional, Tuple
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode

import httpx
from sqlalchemy.orm import Session

from app.config import settings
from app.models.account import InstagramAccount
from app.models.automation import Automation, Resource
from app.models.execution import CommentEvent, AutomationExecution, Contact, LinkClick
from app.models.workspace import Workspace, Job
from app.services.meta_client import meta_client, MetaApiClient, describe_error
from app.services.token_vault import token_vault
from app.services.rule_evaluator import rule_evaluator
from app.services.follower_policy import follower_policy_handler

GATE_PAYLOAD_PREFIX = "GATE:"
DEFAULT_EMAIL_PROMPT = "What's your email? Reply here and I'll send the link right away."
INVALID_EMAIL_REPLY = "That doesn't look like an email address. Try again, like name@example.com."
DEFAULT_FOLLOW_UP = "Just checking you got this! Here's the link again."
# Finds an email inside a longer reply ("sure, it's maya@gmail.com")
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")
MAX_EMAIL_TRIES = 3
GAVE_UP_REPLY = "No worries! Comment again anytime if you'd like the link."
MESSAGE_WINDOW = timedelta(hours=24)  # Meta's standard messaging window after the person's last message


def utcnow():
    return datetime.now(timezone.utc)


def naive_utcnow():
    return utcnow().replace(tzinfo=None)


def destination_url(resource: Resource) -> str:
    """Resource URL with utm_campaign merged into any existing query string."""
    if not resource.campaign_tag:
        return resource.destination_url
    parts = urlsplit(resource.destination_url)
    query = dict(parse_qsl(parts.query, keep_blank_values=True))
    query.setdefault("utm_campaign", resource.campaign_tag)
    return urlunsplit(parts._replace(query=urlencode(query)))


def tracked_url(resource: Resource, execution_id: str) -> str:
    base = settings.PUBLIC_BASE_URL.rstrip("/")
    if not base:
        return destination_url(resource)
    return f"{base}/r/{resource.id}?e={execution_id}"


def fill_name(text: str, username: Optional[str]) -> str:
    return (text or "").replace("{{commenter_name}}", username or "friend")


def build_link_message(
    automation: Automation,
    resources: List[Resource],
    execution_id: str,
    commenter_username: Optional[str],
) -> Tuple[str, List[Dict[str, str]]]:
    """DM text plus up to 3 link buttons; any extra resources go in the text."""
    text = fill_name(automation.dm_message_text, commenter_username)
    buttons = [{"title": r.name, "url": tracked_url(r, execution_id)} for r in resources[:3]]
    for r in resources[3:]:
        text += f"\n• {r.name}: {tracked_url(r, execution_id)}"
    return text, buttons


def _as_text_with_links(text: str, buttons: List[Dict[str, str]]) -> str:
    return text + "".join(f"\n• {b['title']}: {b['url']}" for b in buttons)


def _enabled_resources(db: Session, automation_id: str) -> List[Resource]:
    return db.query(Resource).filter(
        Resource.automation_id == automation_id,
        Resource.enabled == True
    ).all()


def touch_contact(db: Session, account: InstagramAccount, igsid: str,
                  username: Optional[str] = None, automation_id: Optional[str] = None) -> Contact:
    """Create or update the person behind an interaction."""
    contact = db.query(Contact).filter(Contact.instagram_account_id == account.id, Contact.igsid == igsid).first()
    if not contact:
        contact = Contact(workspace_id=account.workspace_id, instagram_account_id=account.id, igsid=igsid)
        db.add(contact)
    if username:
        contact.username = username
    if automation_id:
        contact.last_automation_id = automation_id
    contact.last_seen_at = naive_utcnow()
    db.flush()
    return contact


def display_name(db: Session, execution: AutomationExecution) -> Optional[str]:
    """Username for {{commenter_name}}: from the trigger, else what we know about the contact."""
    if execution.comment_event.commenter_username:
        return execution.comment_event.commenter_username
    contact = execution.contact_id and db.get(Contact, execution.contact_id)
    return contact.username if contact else None


class ExecutionEngine:
    """
    Runs automations. A conversation goes through up to three steps, in order:
    follow request (optional) -> ask for an email (optional) -> send the link.
    Triggers: comments (with a public reply), DM keywords / story replies, and story mentions.
    """

    # ---------- entry points ----------

    async def process_comment(
        self,
        db: Session,
        instagram_account_id: str,
        media_id: str,
        comment_id: str,
        commenter_id: str,
        comment_text: str,
        commenter_username: Optional[str] = None,
        client: Optional[MetaApiClient] = None,
    ) -> Dict[str, Any]:
        """A comment on a post. `client` overrides the Meta API client (the simulator passes a dry-run one)."""
        return await self._run_trigger(
            db, instagram_account_id, channel="comment", media_id=media_id, event_id=comment_id,
            sender_id=commenter_id, text=comment_text, username=commenter_username, client=client,
        )

    async def process_message(
        self,
        db: Session,
        account: InstagramAccount,
        sender_id: str,
        message_id: str,
        text: str = "",
        story_mention: bool = False,
        client: Optional[MetaApiClient] = None,
    ) -> Dict[str, Any]:
        """
        A DM (including story replies) or a story mention. A text reply first answers any
        email question we asked this person; otherwise it can trigger a DM-keyword automation.
        """
        if not story_mention:
            pending = await self._answer_email_question(db, account, sender_id, text, client or meta_client)
            if pending:
                return pending
        return await self._run_trigger(
            db, account.id, channel="story_mention" if story_mention else "dm", media_id=None, event_id=message_id,
            sender_id=sender_id, text=text or "(mentioned you in their story)", username=None, client=client,
        )

    async def deliver_gated_resources(
        self,
        db: Session,
        account: InstagramAccount,
        execution_id: str,
        recipient_igsid: str,
        client: Optional[MetaApiClient] = None,
    ) -> Dict[str, Any]:
        """
        The person tapped "I've followed". The tap opened a 24h messaging window, so we DM them
        by IGSID: the email question if the automation collects one, otherwise the links.
        """
        # ponytail: the execution UUID in the payload is the capability — only the DM's
        # recipient ever sees the button. No sender==commenter check (ID formats differ by login type).
        client = client or meta_client
        execution = db.query(AutomationExecution).filter(AutomationExecution.id == execution_id).first()
        if not execution or execution.automation.instagram_account_id != account.id:
            return {"status": "IGNORED", "reason": "Unknown execution"}
        if execution.resource_delivered or execution.awaiting == "EMAIL":
            return {"status": "ALREADY_DELIVERED", "execution_id": execution.id}

        recipient = {"id": recipient_igsid}
        contact = execution.contact_id and db.get(Contact, execution.contact_id)
        try:
            if execution.automation.collect_email and not (contact and contact.email):
                await self._ask_email(db, account, execution, recipient, client)
                db.commit()
                return {"status": "ASKED_EMAIL", "execution_id": execution.id}
            await self._deliver_links(db, account, execution, recipient, client)
        except Exception as e:
            execution.error_summary = " | ".join(filter(None, [execution.error_summary, f"Link delivery failed: {describe_error(e)}"]))
            db.commit()
            return {"status": "FAILED", "execution_id": execution.id, "error": describe_error(e)}
        db.commit()
        return {"status": "DELIVERED", "execution_id": execution.id}

    async def send_follow_up(self, db: Session, execution_id: str, recipient_igsid: str,
                             client: Optional[MetaApiClient] = None) -> Dict[str, Any]:
        """Re-sends the links once if nobody tapped them yet."""
        client = client or meta_client
        execution = db.get(AutomationExecution, execution_id)
        if not execution:
            return {"status": "IGNORED"}
        if db.query(LinkClick.id).filter(LinkClick.execution_id == execution.id).first():
            return {"status": "SKIPPED", "reason": "Link already tapped"}
        automation, account = execution.automation, execution.automation.account
        _, buttons = build_link_message(automation, _enabled_resources(db, automation.id), execution.id, None)
        await client.send_dm(
            instagram_user_id=account.instagram_user_id,
            access_token=token_vault.decrypt(account.encrypted_access_token),
            recipient={"id": recipient_igsid},
            text=fill_name(automation.follow_up_text or DEFAULT_FOLLOW_UP, display_name(db, execution)),
            buttons=buttons,
        )
        execution.actions_succeeded = [*(execution.actions_succeeded or []), "FOLLOW_UP"]
        db.commit()
        return {"status": "SENT", "execution_id": execution.id}

    # ---------- pipeline ----------

    async def _run_trigger(self, db: Session, instagram_account_id: str, channel: str, media_id: Optional[str],
                           event_id: str, sender_id: str, text: str, username: Optional[str],
                           client: Optional[MetaApiClient]) -> Dict[str, Any]:
        client = client or meta_client

        # Idempotency: Meta redelivers webhooks; each comment / message is handled once
        existing_event = db.query(CommentEvent).filter(
            CommentEvent.instagram_account_id == instagram_account_id,
            CommentEvent.comment_id == event_id
        ).first()
        if existing_event:
            return {"status": "DUPLICATE_SKIPPED", "message": f"Event {event_id} was already processed",
                    "event_id": existing_event.id}

        account = db.query(InstagramAccount).filter(InstagramAccount.id == instagram_account_id).first()
        if not account:
            return {"status": "ERROR", "message": f"Instagram account {instagram_account_id} not found"}

        # ponytail: DMs and story mentions reuse CommentEvent as the trigger log (media_id "dm" /
        # "story_mention", comment_id = message id), so Activity shows every trigger in one list.
        event = CommentEvent(
            workspace_id=account.workspace_id,
            instagram_account_id=instagram_account_id,
            media_id=media_id or channel,
            comment_id=event_id,
            commenter_id=sender_id,
            commenter_username=username,
            comment_text=text,
            processing_status="RECEIVED"
        )
        db.add(event)
        db.commit()
        db.refresh(event)

        # Candidates: comments try this post's automations, then "any post" ones; DMs and
        # mentions try their channel's. By priority; the first whose trigger matches wins.
        def active(*filters):
            return db.query(Automation).filter(
                Automation.instagram_account_id == instagram_account_id,
                Automation.channel == channel,
                Automation.status == "ACTIVE",
                *filters,
            ).order_by(Automation.priority.desc()).all()

        candidates = active(Automation.media_id == media_id) + active(Automation.media_id == None) \
            if channel == "comment" else active()

        if not candidates:
            event.processing_status = "SKIPPED"
            db.commit()
            return {"status": "NO_RULE_MATCHED", "message": f"No active automation for this {channel}",
                    "event_id": event.id}

        automation, reasons = None, []
        for candidate in candidates:
            has_triggered_before = db.query(AutomationExecution).join(CommentEvent).filter(
                AutomationExecution.automation_id == candidate.id,
                CommentEvent.commenter_id == sender_id,
                AutomationExecution.status.in_(["SUCCESS", "PARTIAL"])
            ).first() is not None
            if channel == "story_mention":  # no text to match: any mention counts
                matched = not (candidate.exclude_duplicate_commenters and has_triggered_before)
                reason = "Excluded: Already triggered this automation"
            else:
                matched, reason = rule_evaluator.evaluate(
                    automation=candidate, comment_text=text, commenter_id=sender_id,
                    commenter_username=username, account=account, has_commented_before=has_triggered_before,
                )
            if matched:
                automation = candidate
                break
            reasons.append(f"{candidate.name}: {reason}")

        if not automation:
            event.processing_status = "SKIPPED"
            db.commit()
            return {"status": "RULE_NOT_MET", "reason": " | ".join(reasons),
                    "automation_name": candidates[0].name, "event_id": event.id}

        contact = touch_contact(db, account, sender_id, username, automation.id)
        execution = AutomationExecution(
            workspace_id=account.workspace_id,
            automation_id=automation.id,
            comment_event_id=event.id,
            contact_id=contact.id,
            status="SUCCESS",
            actions_attempted=[],
            actions_succeeded=[],
            started_at=utcnow()
        )
        db.add(execution)
        db.commit()
        db.refresh(execution)

        token = token_vault.decrypt(account.encrypted_access_token)
        attempted, succeeded, errors = [], [], []

        # Public reply: comments only
        if channel == "comment" and automation.public_reply_enabled:
            attempted.append("PUBLIC_REPLY")
            templates = automation.public_reply_templates or ["Thanks @{{commenter_name}}! Check your DMs. 📥"]
            try:
                res = await client.post_public_reply(comment_id=event_id, message=fill_name(random.choice(templates), username),
                                                     access_token=token)
                execution.public_reply_sent = True
                execution.public_reply_id = str(res.get("id", ""))
                succeeded.append("PUBLIC_REPLY")
            except Exception as e:
                errors.append(f"Public reply failed: {describe_error(e)}")

        # Opening DM: a private reply to a comment (Meta allows one per comment), or a normal
        # DM inside the window the person just opened by messaging us.
        if automation.dm_flow_enabled:
            attempted.append("PRIVATE_DM")
            recipient = {"comment_id": event_id} if channel == "comment" else {"id": sender_id}
            try:
                await self._open_conversation(db, account, automation, execution, contact, recipient, client)
                succeeded.append("PRIVATE_DM")
                if execution.resource_delivered:
                    succeeded.append("RESOURCE_DELIVERY")
            except Exception as e:
                errors.append(f"Private DM failed: {describe_error(e)}")

        execution.actions_attempted = attempted
        execution.actions_succeeded = succeeded
        execution.completed_at = utcnow()
        if errors:
            execution.error_summary = " | ".join(errors)
            execution.status = "PARTIAL" if succeeded else "FAILED"
            event.processing_status = "PROCESSED" if succeeded else "FAILED"
        else:
            execution.status = "SUCCESS"
            event.processing_status = "PROCESSED"
        db.commit()

        return {
            "status": execution.status,
            "automation_id": automation.id,
            "automation_name": automation.name,
            "actions_attempted": attempted,
            "actions_succeeded": succeeded,
            "eligibility_status": execution.eligibility_status,
            "awaiting_gate_tap": execution.awaiting == "GATE",
            "awaiting_email": execution.awaiting == "EMAIL",
            "errors": errors,
            "execution_id": execution.id,
            "event_id": event.id
        }

    async def _open_conversation(self, db: Session, account: InstagramAccount, automation: Automation,
                                 execution: AutomationExecution, contact: Contact, recipient: dict,
                                 client: MetaApiClient) -> None:
        """First DM: follow request, else email question, else the links."""
        is_eligible, elig_status, gate_info = follower_policy_handler.evaluate_eligibility(
            policy=automation.follower_gate_policy,
            account_username=account.username,
            custom_prompt=fill_name(automation.follower_prompt_text, contact.username),
        )
        execution.eligibility_status = elig_status

        if not is_eligible and gate_info.get("requires_action"):
            # Each button carries this execution's ID so the tap (a messaging webhook) continues the flow
            quick_replies = [(t, f"{GATE_PAYLOAD_PREFIX}{execution.id}") for t in gate_info.get("quick_replies", [])]
            res = await client.send_dm(
                instagram_user_id=account.instagram_user_id, access_token=token_vault.decrypt(account.encrypted_access_token),
                recipient=recipient, text=gate_info["message"], quick_replies=quick_replies,
            )
            execution.dm_sent, execution.dm_message_id, execution.awaiting = True, str(res.get("message_id", "")), "GATE"
        elif automation.collect_email and not contact.email:
            await self._ask_email(db, account, execution, recipient, client)
        else:
            await self._deliver_links(db, account, execution, recipient, client)

    async def _ask_email(self, db: Session, account: InstagramAccount, execution: AutomationExecution, recipient: dict,
                         client: MetaApiClient) -> None:
        automation = execution.automation
        res = await client.send_dm(
            instagram_user_id=account.instagram_user_id, access_token=token_vault.decrypt(account.encrypted_access_token),
            recipient=recipient,
            text=fill_name(automation.email_prompt_text or DEFAULT_EMAIL_PROMPT, display_name(db, execution)),
        )
        execution.dm_sent = True
        execution.dm_message_id = execution.dm_message_id or str(res.get("message_id", ""))
        execution.awaiting = "EMAIL"

    async def _deliver_links(self, db: Session, account: InstagramAccount, execution: AutomationExecution,
                             recipient: dict, client: MetaApiClient) -> None:
        automation = execution.automation
        text, buttons = build_link_message(
            automation, _enabled_resources(db, automation.id), execution.id, display_name(db, execution)
        )
        token = token_vault.decrypt(account.encrypted_access_token)
        try:
            res = await client.send_dm(instagram_user_id=account.instagram_user_id, access_token=token,
                                       recipient=recipient, text=text,
                                       quick_replies=None if buttons else automation.dm_quick_replies, buttons=buttons)
        except httpx.HTTPStatusError:
            if not buttons:
                raise
            # ponytail: Meta documents private replies as text; if the button template
            # is rejected, resend once with the links inline.
            res = await client.send_dm(instagram_user_id=account.instagram_user_id, access_token=token,
                                       recipient=recipient, text=_as_text_with_links(text, buttons))
        execution.dm_sent = True
        execution.dm_message_id = execution.dm_message_id or str(res.get("message_id", ""))
        execution.resource_delivered = True  # also our idempotency flag for webhook redelivery
        execution.awaiting = None

        # Follow-ups need an open 24h window, i.e. the person messaged us (not a private reply)
        if automation.follow_up_enabled and buttons and "id" in recipient:
            db.add(Job(kind="follow_up", payload={"execution_id": execution.id, "recipient_igsid": recipient["id"]},
                       run_at=naive_utcnow() + timedelta(hours=min(automation.follow_up_after_hours or 4, 23))))

    async def _answer_email_question(self, db: Session, account: InstagramAccount, sender_id: str, text: str,
                                     client: MetaApiClient) -> Optional[Dict[str, Any]]:
        """If we asked this person for their email recently, treat their message as the answer."""
        contact = db.query(Contact).filter(Contact.instagram_account_id == account.id, Contact.igsid == sender_id).first()
        if not contact:
            return None
        execution = db.query(AutomationExecution).filter(
            AutomationExecution.contact_id == contact.id,
            AutomationExecution.awaiting == "EMAIL",
            AutomationExecution.started_at >= naive_utcnow() - MESSAGE_WINDOW,
        ).order_by(AutomationExecution.started_at.desc()).first()
        if not execution:
            return None

        recipient = {"id": sender_id}
        match = EMAIL_RE.search(text or "")
        email = match.group(0).lower() if match else ""
        if not email or len(email) > 254:
            # ponytail: failed tries are counted in actions_succeeded to avoid a schema change
            tries = (execution.actions_succeeded or []).count("EMAIL_INVALID") + 1
            execution.actions_succeeded = [*(execution.actions_succeeded or []), "EMAIL_INVALID"]
            gave_up = tries >= MAX_EMAIL_TRIES
            if gave_up:
                execution.awaiting = None  # stop treating their messages as email answers
            await client.send_dm(instagram_user_id=account.instagram_user_id,
                                 access_token=token_vault.decrypt(account.encrypted_access_token),
                                 recipient=recipient, text=GAVE_UP_REPLY if gave_up else INVALID_EMAIL_REPLY)
            db.commit()
            return {"status": "EMAIL_GAVE_UP" if gave_up else "INVALID_EMAIL", "execution_id": execution.id}

        contact.email, contact.email_captured_at = email, naive_utcnow()
        execution.actions_succeeded = [*(execution.actions_succeeded or []), "EMAIL_CAPTURED"]
        workspace = db.get(Workspace, account.workspace_id)
        if workspace and workspace.webhook_url:
            db.add(Job(kind="outgoing_webhook", payload={"url": workspace.webhook_url, "body": {
                "event": "contact.email_captured",
                "email": email,
                "instagram_username": contact.username,
                "instagram_user_id": contact.igsid,
                "automation": execution.automation.name,
                "captured_at": contact.email_captured_at.isoformat() + "Z",
            }}))
        await self._deliver_links(db, account, execution, recipient, client)
        db.commit()
        return {"status": "EMAIL_CAPTURED", "execution_id": execution.id}


execution_engine = ExecutionEngine()
