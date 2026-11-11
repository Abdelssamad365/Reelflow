import random
from datetime import datetime, timezone
from typing import Dict, Any, Optional
from sqlalchemy.orm import Session

from app.models.account import InstagramAccount
from app.models.automation import Automation, Resource
from app.models.execution import CommentEvent, AutomationExecution
from app.services.meta_client import meta_client
from app.services.token_vault import token_vault
from app.services.rule_evaluator import rule_evaluator
from app.services.follower_policy import follower_policy_handler


def utcnow():
    return datetime.now(timezone.utc)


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
        commenter_username: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Main execution pipeline for incoming comments.
        Guarantees idempotency via CommentEvent unique lookup.
        """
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

        # Create persistent CommentEvent
        comment_event = CommentEvent(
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

        # Step 2: Fetch Account & Access Token
        account = db.query(InstagramAccount).filter(InstagramAccount.id == instagram_account_id).first()
        if not account:
            comment_event.processing_status = "FAILED"
            db.commit()
            return {"status": "ERROR", "message": f"Instagram account {instagram_account_id} not found"}

        decrypted_token = token_vault.decrypt(account.encrypted_access_token)

        # Step 3: Find Active Automation for this Reel (or account-level default)
        automation = db.query(Automation).filter(
            Automation.instagram_account_id == instagram_account_id,
            Automation.media_id == media_id,
            Automation.status == "ACTIVE"
        ).order_by(Automation.priority.desc()).first()

        if not automation:
            # Fallback to account-wide rule if configured
            automation = db.query(Automation).filter(
                Automation.instagram_account_id == instagram_account_id,
                Automation.media_id == None,
                Automation.status == "ACTIVE"
            ).order_by(Automation.priority.desc()).first()

        if not automation:
            comment_event.processing_status = "SKIPPED"
            db.commit()
            return {
                "status": "NO_RULE_MATCHED",
                "message": f"No active automation found for media {media_id}",
                "event_id": comment_event.id
            }

        # Step 4: Check if commenter has already triggered this automation (for deduplication exclusion)
        has_commented_before = False
        prior_execution = db.query(AutomationExecution).join(CommentEvent).filter(
            AutomationExecution.automation_id == automation.id,
            CommentEvent.commenter_id == commenter_id,
            AutomationExecution.status.in_(["SUCCESS", "PARTIAL"])
        ).first()
        if prior_execution:
            has_commented_before = True

        # Step 5: Evaluate Rule Conditions
        matched, reason = rule_evaluator.evaluate(
            automation=automation,
            comment_text=comment_text,
            commenter_id=commenter_id,
            commenter_username=commenter_username,
            account=account,
            has_commented_before=has_commented_before
        )

        if not matched:
            comment_event.processing_status = "SKIPPED"
            db.commit()
            return {
                "status": "RULE_NOT_MET",
                "reason": reason,
                "automation_name": automation.name,
                "event_id": comment_event.id
            }

        # Step 6: Create Execution Record
        execution = AutomationExecution(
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
            chosen_template = random.choice(templates)
            reply_message = chosen_template.replace("{{commenter_name}}", commenter_username or "friend")

            try:
                public_res = await meta_client.post_public_reply(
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
        if automation.dm_flow_enabled:
            actions_attempted.append("PRIVATE_DM")

            # Check follower policy
            is_eligible, elig_status, gate_info = follower_policy_handler.evaluate_eligibility(
                policy=automation.follower_gate_policy,
                account_username=account.username,
                custom_prompt=automation.follower_prompt_text
            )
            execution.eligibility_status = elig_status

            # Fetch active resources attached to this automation
            resources = db.query(Resource).filter(
                Resource.automation_id == automation.id,
                Resource.enabled == True
            ).all()

            # Construct DM Message
            if not is_eligible and gate_info.get("requires_action"):
                # Deliver gate message first (Self-attestation prompt)
                dm_body = gate_info["message"]
                quick_replies = gate_info.get("quick_replies", [])
            else:
                # Deliver configured message + resources
                dm_body = automation.dm_message_text.replace("{{commenter_name}}", commenter_username or "friend")
                if resources:
                    dm_body += "\n\n🔗 Your Resources:"
                    for r in resources:
                        tag_suffix = f"?utm_campaign={r.campaign_tag}" if r.campaign_tag else ""
                        dm_body += f"\n• {r.name}: {r.destination_url}{tag_suffix}"
                    execution.resource_delivered = True
                    actions_succeeded.append("RESOURCE_DELIVERY")

                quick_replies = automation.dm_quick_replies or []

            try:
                dm_res = await meta_client.send_private_reply_dm(
                    instagram_user_id=account.instagram_user_id,
                    comment_id=comment_id,
                    message_text=dm_body,
                    access_token=decrypted_token,
                    quick_replies=quick_replies
                )
                execution.dm_sent = True
                execution.dm_message_id = str(dm_res.get("message_id", ""))
                actions_succeeded.append("PRIVATE_DM")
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
            "errors": errors,
            "execution_id": execution.id,
            "event_id": comment_event.id
        }


execution_engine = ExecutionEngine()
