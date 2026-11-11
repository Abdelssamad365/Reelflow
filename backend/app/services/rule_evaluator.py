import re
import string
from typing import List, Tuple
from app.models.automation import Automation
from app.models.account import InstagramAccount


class RuleEvaluator:
    """
    Evaluates incoming Instagram comments against configured per-Reel automation rules.
    """

    @staticmethod
    def normalize_text(text: str) -> str:
        """
        Strips surrounding whitespace, lowers case, and standardizes spacing.
        """
        if not text:
            return ""
        # Lowercase and normalize multiple spaces to a single space
        cleaned = re.sub(r"\s+", " ", text.strip().lower())
        return cleaned

    @staticmethod
    def strip_punctuation(text: str) -> str:
        """
        Removes leading and trailing punctuation for clean keyword matching.
        """
        return text.strip(string.punctuation + " \t\n\r")

    def evaluate(
        self,
        automation: Automation,
        comment_text: str,
        commenter_id: str,
        commenter_username: str,
        account: InstagramAccount,
        has_commented_before: bool = False
    ) -> Tuple[bool, str]:
        """
        Evaluates whether an incoming comment satisfies the automation trigger conditions.
        Returns: (is_matched: bool, reason: str)
        """
        # Exclusion 1: Account's own comments
        if automation.exclude_own_comments:
            if commenter_id == account.instagram_user_id or (
                commenter_username and commenter_username.lower() == account.username.lower()
            ):
                return False, "Excluded: Account's own comment"

        # Exclusion 2: Duplicate commenters (if enabled)
        if automation.exclude_duplicate_commenters and has_commented_before:
            return False, "Excluded: Commenter already triggered this automation"

        norm_comment = self.normalize_text(comment_text)
        trigger_type = automation.trigger_type.upper() if automation.trigger_type else "CONTAINS_ANY"
        raw_keywords: List[str] = automation.keywords or []
        keywords = [self.normalize_text(k) for k in raw_keywords if k and k.strip()]

        # Trigger Type 1: ANY_COMMENT
        if trigger_type == "ANY_COMMENT":
            if len(norm_comment) > 0:
                return True, "Matched: Any comment rule"
            return False, "Comment is empty"

        # Trigger Type 2: EXACT_KEYWORD
        if trigger_type == "EXACT_KEYWORD":
            # Compare stripped punctuation version of the whole comment
            clean_comment = self.strip_punctuation(norm_comment)
            for kw in keywords:
                clean_kw = self.strip_punctuation(kw)
                if clean_comment == clean_kw:
                    return True, f"Matched exact keyword: '{kw}'"
            return False, f"Comment '{comment_text}' did not match exact keywords {keywords}"

        # Trigger Type 3: CONTAINS_ANY
        if trigger_type == "CONTAINS_ANY":
            for kw in keywords:
                # Use word-boundary or substring match
                pattern = rf"(?i)\b{re.escape(kw)}\b" if len(kw.split()) == 1 else re.escape(kw)
                if re.search(pattern, norm_comment) or kw in norm_comment:
                    return True, f"Matched keyword: '{kw}'"
            return False, f"Comment does not contain any of: {keywords}"

        # Trigger Type 4: CONTAINS_ALL
        if trigger_type == "CONTAINS_ALL":
            if not keywords:
                return False, "No keywords configured for CONTAINS_ALL rule"
            for kw in keywords:
                pattern = rf"(?i)\b{re.escape(kw)}\b" if len(kw.split()) == 1 else re.escape(kw)
                if not (re.search(pattern, norm_comment) or kw in norm_comment):
                    return False, f"Missing required keyword: '{kw}'"
            return True, f"Matched all keywords: {keywords}"

        # Trigger Type 5: REGEX
        if trigger_type == "REGEX":
            for pattern_str in raw_keywords:
                try:
                    if re.search(pattern_str, comment_text, re.IGNORECASE):
                        return True, f"Matched regex pattern: '{pattern_str}'"
                except re.error as e:
                    return False, f"Invalid regex pattern: {e}"
            return False, "Comment did not match regex patterns"

        return False, f"Unknown trigger type: {trigger_type}"


rule_evaluator = RuleEvaluator()
