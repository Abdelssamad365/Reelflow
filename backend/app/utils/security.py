import hmac
import hashlib
from typing import Optional


def verify_webhook_signature(
    payload_bytes: bytes,
    signature_header: Optional[str],
    app_secret: str
) -> bool:
    """
    Validates Meta X-Hub-Signature-256 header against the request body.
    Meta sends 'sha256=<hex_signature>'.
    """
    if not signature_header or not app_secret:
        return False

    expected_signature = "sha256=" + hmac.new(
        key=app_secret.encode("utf-8"),
        msg=payload_bytes,
        digestmod=hashlib.sha256
    ).hexdigest()

    return hmac.compare_digest(expected_signature, signature_header)
