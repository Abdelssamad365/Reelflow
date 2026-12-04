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


def is_public_https_url(url: str) -> bool:
    """
    True only for https URLs whose host resolves exclusively to public IPs.
    Guards tenant-supplied webhook URLs against SSRF (localhost, private ranges, cloud metadata).
    Check again right before sending: DNS can change after the URL was saved.
    """
    import ipaddress
    import socket
    from urllib.parse import urlsplit

    try:
        parts = urlsplit(url)
        if parts.scheme != "https" or not parts.hostname:
            return False
        infos = socket.getaddrinfo(parts.hostname, parts.port or 443, proto=socket.IPPROTO_TCP)
    except (ValueError, OSError):
        return False
    return bool(infos) and all(ipaddress.ip_address(info[4][0]).is_global for info in infos)
