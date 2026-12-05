"""Small sliding-window rate limits for FastAPI routes.

Keyed by the signed-in user where possible (a verified token can't be forged), else by client IP.
"""
import threading
import time
from collections import defaultdict, deque

from fastapi import Depends, HTTPException, Request

from app.auth import get_current_user
from app.models import User

# ponytail: per-process memory. Fine for one instance; use Redis if the API runs on several.
_hits: dict[str, deque] = defaultdict(deque)
_lock = threading.Lock()  # sync routes run in a thread pool


def allow(key: str, limit: int, window_s: float) -> bool:
    now = time.monotonic()
    with _lock:
        q = _hits[key]
        while q and now - q[0] > window_s:
            q.popleft()
        if len(q) >= limit:
            return False
        q.append(now)
        return True


def client_ip(request: Request) -> str:
    # Behind Render's proxies the socket peer is the proxy; the first X-Forwarded-For entry is
    # the client as reported. It can be spoofed, so only use IP limits as a coarse backstop.
    forwarded = request.headers.get("x-forwarded-for", "")
    return forwarded.split(",")[0].strip() or (request.client.host if request.client else "unknown")


def _too_many(window_s: float):
    return HTTPException(status_code=429, detail="Too many requests. Wait a moment and try again.",
                         headers={"Retry-After": str(int(window_s))})


def per_user(name: str, limit: int, window_s: float = 60):
    def dependency(user: User = Depends(get_current_user)) -> None:
        if not allow(f"{name}:user:{user.id}", limit, window_s):
            raise _too_many(window_s)
    return dependency


def per_ip(name: str, limit: int, window_s: float = 60):
    def dependency(request: Request) -> None:
        if not allow(f"{name}:ip:{client_ip(request)}", limit, window_s):
            raise _too_many(window_s)
    return dependency
