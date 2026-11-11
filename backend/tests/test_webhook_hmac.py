import hmac
import hashlib
from app.utils.security import verify_webhook_signature


def test_verify_webhook_signature_valid():
    secret = "my_meta_app_secret_12345"
    body = b'{"object":"instagram","entry":[{"id":"123"}]}'

    # Compute valid signature
    digest = hmac.new(secret.encode("utf-8"), body, hashlib.sha256).hexdigest()
    valid_header = f"sha256={digest}"

    assert verify_webhook_signature(body, valid_header, secret) is True


def test_verify_webhook_signature_invalid():
    secret = "my_meta_app_secret_12345"
    body = b'{"object":"instagram","entry":[{"id":"123"}]}'
    invalid_header = "sha256=1234567890abcdef"

    assert verify_webhook_signature(body, invalid_header, secret) is False
    assert verify_webhook_signature(body, None, secret) is False
    assert verify_webhook_signature(body, invalid_header, "") is False
