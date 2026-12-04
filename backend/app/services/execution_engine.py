import random
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional, Tuple
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode

import httpx
from sqlalchemy.orm import Session

from app.config import settings
from app.models.account import InstagramAccount
from app.models.automation import Automation, Resource
from app.models.execution import CommentEvent, AutomationExecution
from app.services.meta_client import meta_client, MetaApiClient
from app.services.token_vault import token_vault
from app.services.rule_evaluator import rule_evaluator
from app.services.follower_policy import follower_policy_handler

GATE_PAYLOAD_PREFIX = "GATE:"


def utcnow():
    return datetime.now(timezone.utc)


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


def build_link_message(
    automation: Automation,
    resources: List[Resource],
    execution_id: str,
    commenter_username: Optional[str],
) -> Tuple[str, List[Dict[str, str]]]:
    """DM text plus up to 3 link buttons; any extra resources go in the text."""
    text = automation.dm_message_text.replace("{{commenter_name}}", commenter_username or "friend")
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


class ExecutionEngine:
    """
    Coordinates comment ingestion, rule evaluation, public reply dispatch,
    follower gating, resource delivery, and audit logging.
    """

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
        """
        Main execution pipeline for incoming comments.
        Guarantees idempotency via CommentEvent unique lookup.
        `client` overrides the Meta API client (the simulator passes a dry-run one).
        """
        client = client or meta_client
        # Step 1: Idempotency & Deduplication Check
        existing_event = db.query(CommentEvent).filter(
            CommentEvent.instagram_account_id == instagram_account_id,
            CommentEvent.comment_id == comment_id
        ).first()

        if existing_event:
            return {
                "status": "DUPLICATE_SKIPPED",
                "message": f"Comment {comment_id} was already processed",
                "event_id": existing_event.id
            }

        account = db.query(InstagramAccount).filter(InstagramAccount.id == instagram_account_id).first()
        if not account:
            return {"status": "ERROR", "message": f"Instagram account {instagram_account_id} not found"}

        comment_event = CommentEvent(
            workspace_id=account.workspace_id,
            instagram_account_id=instagram_account_id,
            media_id=media_id,
            comment_id=comment_id,
            commenter_id=commenter_id,
            commenter_username=commenter_username or "user",
            comment_text=comment_text,
            processing_status="RECEIVED"
        )
        db.add(comment_event)
        db.commit()
        db.refresh(comment_event)

        # Step 2: Access Token
        decrypted_token = token_vault.decrypt(account.encrypted_access_token)

        # Step 3: Candidate automations — this Reel's rules first, then account-wide defaults,
        # each by priority. The first one whose trigger matches wins.
        def active(media_filter):
            return db.query(Automation).filter(
                Automation.instagram_account_id == instagram_account_id,
                media_filter,
                Automation.status == "ACTIVE"
            ).order_by(Automation.priority.desc()).all()

        candidates = active(Automation.media_id == media_id) + active(Automation.media_id == None)

        if not candidates:
            comment_event.processing_status = "SKIPPED"
            db.commit()
            return {
                "status": "NO_RULE_MATCHED",
                "message": f"No active automation found for media {media_id}",
                "event_id": comment_event.id
            }

        # Steps 4-5: Evaluate each candidate until one matches
        automation = None
        reasons = []
        for candidate in candidates:
            has_commented_before = db.query(AutomationExecution).join(CommentEvent).filter(
                AutomationExecution.automation_id == candidate.id,
                CommentEvent.commenter_id == commenter_id,
                AutomationExecution.status.in_(["SUCCESS", "PARTIAL"])
            ).first() is not None

            matched, reason = rule_evaluator.evaluate(
                automation=candidate,
                comment_text=comment_text,
                commenter_id=commenter_id,
                commenter_username=commenter_username,
                account=account,
                has_commented_before=has_commented_before
            )
            if matched:
                automation = candidate
                break
            reasons.append(f"{candidate.name}: {reason}")

        if not automation:
            comment_event.processing_status = "SKIPPED"
            db.commit()
            return {
                "status": "RULE_NOT_MET",
                "reason": " | ".join(reasons),
                "automation_name": candidates[0].name,
                "event_id": comment_event.id
            }

        # Step 6: Create Execution Record
        execution = AutomationExecution(
            workspace_id=account.workspace_id,
            automation_id=automation.id,
            comment_event_id=comment_event.id,
            status="SUCCESS",
            actions_attempted=[],
            actions_succeeded=[],
            started_at=utcnow()
        )
        db.add(execution)
        db.commit()
        db.refresh(execution)

        actions_attempted = []
        actions_succeeded = []
        errors = []

        # Step 7: Public Reply (if enabled)
        if automation.public_reply_enabled:
            actions_attempted.append("PUBLIC_REPLY")
            templates = automation.public_reply_templates or [
                "Thanks @{{commenter_name}}! Check your direct messages for the details. 📥"
            ]
            reply_message = random.choice(templates).replace("{{commenter_name}}", commenter_username or "friend")

            try:
                public_res = await client.post_public_reply(
                    comment_id=comment_id,
                    message=reply_message,
                    access_token=decrypted_token
                )
                execution.public_reply_sent = True
                execution.public_reply_id = str(public_res.get("id", ""))
                actions_succeeded.append("PUBLIC_REPLY")
            except Exception as e:
                errors.append(f"Public reply failed: {str(e)}")

        # Step 8: Follower Gate & DM Flow
        gated = False
        if automation.dm_flow_enabled:
            actions_attempted.append("PRIVATE_DM")

            is_eligible, elig_status, gate_info = follower_policy_handler.evaluate_eligibility(
                policy=automation.follower_gate_policy,
                account_username=account.username,
                custom_prompt=automation.follower_prompt_text
            )
            execution.eligibility_status = elig_status

            recipient = {"comment_id": comment_id}  # private reply: Meta allows one per comment
            delivers_links = False

            if not is_eligible and gate_info.get("requires_action"):
                # Gate first. Each button carries this execution's ID so the tap
                # (a messaging webhook) can deliver the links — see deliver_gated_resources.
                gated = True
                text = gate_info["message"]
                quick_replies = [(t, f"{GATE_PAYLOAD_PREFIX}{execution.id}") for t in gate_info.get("quick_replies", [])]
                buttons = []
            else:
                resources = _enabled_resources(db, automation.id)
                text, buttons = build_link_message(automation, resources, execution.id, commenter_username)
                quick_replies = automation.dm_quick_replies or []
                delivers_links = bool(buttons)

            try:
                try:
                    dm_res = await client.send_dm(
                        instagram_user_id=account.instagram_user_id,
                        access_token=decrypted_token,
                        recipient=recipient,
                        text=text,
                        quick_replies=quick_replies,
                        buttons=buttons
                    )
                except httpx.HTTPStatusError:
                    if not buttons:
                        raise
                    # ponytail: Meta documents private replies as text; if the button template
                    # is rejected, resend once with the links inline.
                    dm_res = await client.send_dm(
                        instagram_user_id=account.instagram_user_id,
                        access_token=decrypted_token,
                        recipient=recipient,
                        text=_as_text_with_links(text, buttons),
                        quick_replies=quick_replies
                    )
                execution.dm_sent = True
                execution.dm_message_id = str(dm_res.get("message_id", ""))
                actions_succeeded.append("PRIVATE_DM")
                if delivers_links:
                    execution.resource_delivered = True
                    actions_succeeded.append("RESOURCE_DELIVERY")
            except Exception as e:
                errors.append(f"Private DM failed: {str(e)}")

        # Step 9: Finalize Status
        execution.actions_attempted = actions_attempted
        execution.actions_succeeded = actions_succeeded
        execution.completed_at = utcnow()

        if errors:
            execution.error_summary = " | ".join(errors)
            execution.status = "PARTIAL" if len(actions_succeeded) > 0 else "FAILED"
            comment_event.processing_status = "FAILED" if not actions_succeeded else "PROCESSED"
        else:
            execution.status = "SUCCESS"
            comment_event.processing_status = "PROCESSED"

        db.commit()

        return {
            "status": execution.status,
            "automation_id": automation.id,
            "automation_name": automation.name,
            "actions_attempted": actions_attempted,
            "actions_succeeded": actions_succeeded,
            "eligibility_status": execution.eligibility_status,
            "awaiting_gate_tap": gated and bool(execution.dm_sent),
            "errors": errors,
            "execution_id": execution.id,
            "event_id": comment_event.id
        }

    async def deliver_gated_resources(
        self,
        db: Session,
        account: InstagramAccount,
        execution_id: str,
        recipient_igsid: str,
        client: Optional[MetaApiClient] = None,
    ) -> Dict[str, Any]:
        """
        Second step of the follower gate: the commenter tapped "I've followed".
        The tap opened a 24h messaging window, so we DM them by IGSID with link buttons.
        """
        # ponytail: the execution UUID in the payload is the capability — only the DM's
        # recipient ever sees the button. No sender==commenter check (ID formats differ by login type).
        client = client or meta_client
        execution = db.query(AutomationExecution).filter(AutomationExecution.id == execution_id).first()
        if not execution or execution.automation.instagram_account_id != account.id:
            return {"status": "IGNORED", "reason": "Unknown execution"}
        if execution.resource_delivered:
            return {"status": "ALREADY_DELIVERED", "execution_id": execution.id}

        automation = execution.automation
        resources = _enabled_resources(db, automation.id)
        text, buttons = build_link_message(
            automation, resources, execution.id, execution.comment_event.commenter_username
        )

        try:
            await client.send_dm(
                instagram_user_id=account.instagram_user_id,
                access_token=token_vault.decrypt(account.encrypted_access_token),
                recipient={"id": recipient_igsid},
                text=text,
                buttons=buttons
            )
        except Exception as e:
            execution.error_summary = " | ".join(filter(None, [execution.error_summary, f"Link delivery failed: {e}"]))
            db.commit()
            return {"status": "FAILED", "execution_id": execution.id, "error": str(e)}

        execution.resource_delivered = True  # also our idempotency flag for webhook redelivery
        execution.actions_succeeded = [*(execution.actions_succeeded or []), "RESOURCE_DELIVERY"]
        db.commit()
        return {"status": "DELIVERED", "execution_id": execution.id, "links": len(resources)}


execution_engine = ExecutionEngine()
