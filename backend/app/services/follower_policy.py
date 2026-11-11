from typing import Tuple, Dict, Any, Optional


class FollowerPolicyHandler:
    """
    Handles Follower Gate policies in compliance with Meta's official Instagram API terms.
    Distinguishes verified status from user assertions and skip gates.
    """

    POLICY_SKIP = "SKIP"
    POLICY_SELF_ATTESTATION = "SELF_ATTESTATION"
    POLICY_VERIFIED = "VERIFIED_WHEN_SUPPORTED"
    POLICY_MANUAL = "MANUAL"

    def evaluate_eligibility(
        self,
        policy: str,
        account_username: str,
        custom_prompt: Optional[str] = None
    ) -> Tuple[bool, str, Dict[str, Any]]:
        """
        Determines eligibility and message content based on the selected follower policy.
        Returns:
            (is_immediately_eligible: bool, eligibility_status: str, payload_info: dict)
        """
        norm_policy = (policy or self.POLICY_SELF_ATTESTATION).upper()

        if norm_policy == self.POLICY_SKIP:
            return True, "SKIPPED", {
                "requires_action": False,
                "message": None,
                "quick_replies": []
            }

        elif norm_policy == self.POLICY_SELF_ATTESTATION:
            # Self-attestation prompt: polite request to follow, with interactive user assertion
            prompt = custom_prompt or f"Follow @{account_username} to support our content, then tap below to claim your resource! ✨"
            return False, "SELF_ATTESTED", {
                "requires_action": True,
                "message": prompt,
                "quick_replies": ["I've followed! ✅", "Already following! 🚀"]
            }

        elif norm_policy == self.POLICY_VERIFIED:
            # Meta official stance: arbitrary commenter follower status is not exposed in public Graph API.
            # Transparent fallback to compliant self-attestation or skip with explicit status tag.
            prompt = custom_prompt or f"Follow @{account_username} and tap below to proceed!"
            return False, "UNKNOWN", {
                "requires_action": True,
                "message": prompt,
                "quick_replies": ["I've followed! ✅"],
                "note": "Verified follower check is not provided by the standard Instagram Graph API."
            }

        elif norm_policy == self.POLICY_MANUAL:
            return False, "MANUAL", {
                "requires_action": True,
                "message": f"Thanks for commenting! Your request is pending verification from @{account_username}.",
                "quick_replies": []
            }

        # Fallback default to SKIP
        return True, "SKIPPED", {"requires_action": False, "message": None, "quick_replies": []}


follower_policy_handler = FollowerPolicyHandler()
