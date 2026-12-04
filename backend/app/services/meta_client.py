import time
import httpx
from typing import List, Dict, Any, Optional
from app.config import settings, instagram_app_credentials


class MetaApiClient:
    """
    Client for Meta Instagram Graph API with dual-mode support:
    - Real API mode via httpx
    - Mock / Simulator mode for zero-cost offline development & testing
    """

    GRAPH_URL = "https://graph.facebook.com/v20.0"
    IG_GRAPH_URL = "https://graph.instagram.com/v21.0"

    @classmethod
    def host_for(cls, access_token: str) -> str:
        # ponytail: Instagram-login tokens start with "IG" and only work on graph.instagram.com;
        # Facebook-login tokens ("EAA...") use graph.facebook.com.
        return cls.IG_GRAPH_URL if access_token.startswith("IG") else cls.GRAPH_URL

    def __init__(self, mock_mode: Optional[bool] = None):
        self.mock_mode = mock_mode if mock_mode is not None else settings.MOCK_META_API

    async def resolve_account_from_token(
        self,
        access_token: str,
        custom_ig_id: Optional[str] = None,
        custom_username: Optional[str] = None,
        custom_app_id: Optional[str] = None,
        custom_app_secret: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Validates an access token and resolves the connected Instagram Professional Account.
        Supports:
        1. Explicit Instagram User ID if provided.
        2. Facebook Page linked Instagram Business Account (via /me/accounts).
        3. Direct Instagram User token (graph.instagram.com/me or /me).
        """
        if self.mock_mode:
            return {
                "access_token": access_token,
                "expires_in": 5184000,
                "instagram_user_id": custom_ig_id or "17841405556677889",
                "username": custom_username or "reelflow_creator",
                "name": "ReelFlow Creator Studio",
                "profile_picture_url": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150"
            }

        async with httpx.AsyncClient(timeout=15.0) as client:
            final_token = access_token.strip()
            # Default to 1-hour (3600s) short-lived token unless upgraded or verified as long-lived
            expires_in = 3600
            is_long_lived = False

            app_id = (custom_app_id or settings.META_APP_ID or "").strip()
            app_secret = (custom_app_secret or settings.META_APP_SECRET or "").strip()

            # Exchange short-lived token for long-lived 60-day token if App ID & Secret are provided
            if app_id and app_secret:
                try:
                    long_resp = await client.get(
                        f"{self.GRAPH_URL}/oauth/access_token",
                        params={
                            "grant_type": "fb_exchange_token",
                            "client_id": app_id,
                            "client_secret": app_secret,
                            "fb_exchange_token": final_token,
                        }
                    )
                    if long_resp.is_success:
                        long_data = long_resp.json()
                        final_token = long_data.get("access_token", final_token)
                        expires_in = long_data.get("expires_in", 5184000)
                        is_long_lived = True
                except Exception:
                    pass

            # If not exchanged via App Secret, inspect debug_token to see if user already pasted a long-lived token
            if not is_long_lived:
                try:
                    dbg_resp = await client.get(
                        f"{self.GRAPH_URL}/debug_token",
                        params={
                            "input_token": final_token,
                            "access_token": final_token
                        }
                    )
                    if dbg_resp.is_success:
                        dbg_data = dbg_resp.json().get("data", {})
                        exp_at = dbg_data.get("expires_at")
                        if exp_at == 0:
                            # Never-expiring Page / System token
                            expires_in = 5184000 * 6
                            is_long_lived = True
                        elif isinstance(exp_at, int) and exp_at > int(time.time()):
                            remaining = exp_at - int(time.time())
                            expires_in = remaining
                            if remaining > 86400 * 2:
                                is_long_lived = True
                except Exception:
                    pass

            # 1. If explicit custom_ig_id provided, verify it directly on Graph API
            if custom_ig_id and custom_ig_id.strip():
                cid = custom_ig_id.strip()
                try:
                    ig_resp = await client.get(
                        f"{self.GRAPH_URL}/{cid}",
                        params={
                            "access_token": final_token,
                            "fields": "id,username,name,profile_picture_url"
                        }
                    )
                    if ig_resp.is_success:
                        info = ig_resp.json()
                        return {
                            "access_token": final_token,
                            "expires_in": expires_in,
                            "instagram_user_id": info.get("id", cid),
                            "username": info.get("username", custom_username or "instagram_user"),
                            "name": info.get("name", custom_username),
                            "profile_picture_url": info.get("profile_picture_url")
                        }
                except Exception:
                    pass

            # 2. Check Facebook Page connected Instagram Business Account via /me/accounts
            try:
                accounts_resp = await client.get(
                    f"{self.GRAPH_URL}/me/accounts",
                    params={
                        "access_token": final_token,
                        "fields": "id,name,access_token,instagram_business_account{id,username,name,profile_picture_url}"
                    }
                )
                if accounts_resp.is_success:
                    accounts_data = accounts_resp.json().get("data", [])
                    for page in accounts_data:
                        if "instagram_business_account" in page:
                            ig_account = page["instagram_business_account"]
                            page_token = page.get("access_token") or final_token
                            return {
                                "access_token": page_token,
                                "expires_in": expires_in,
                                "instagram_user_id": ig_account["id"],
                                "username": ig_account.get("username", custom_username or "instagram_user"),
                                "name": ig_account.get("name", page.get("name")),
                                "profile_picture_url": ig_account.get("profile_picture_url")
                            }
            except Exception:
                pass

            # 3. Direct Instagram Graph API endpoint (/me)
            try:
                ig_me = await client.get(
                    "https://graph.instagram.com/me",
                    params={
                        "access_token": final_token,
                        "fields": "id,user_id,username,account_type,profile_picture_url"
                    }
                )
                if ig_me.is_success:
                    data = ig_me.json()
                    return {
                        "access_token": final_token,
                        "expires_in": expires_in,
                        # user_id is the professional account ID that webhooks send as entry.id;
                        # id is app-scoped and won't match incoming events.
                        "instagram_user_id": data.get("user_id") or data.get("id"),
                        "username": data.get("username", custom_username or "instagram_user"),
                        "name": custom_username or data.get("username"),
                        "profile_picture_url": data.get("profile_picture_url")
                    }
            except Exception:
                pass

            # 4. Fallback check on standard /me
            try:
                me_resp = await client.get(
                    f"{self.GRAPH_URL}/me",
                    params={
                        "access_token": final_token,
                        "fields": "id,name"
                    }
                )
                if me_resp.is_success:
                    me_data = me_resp.json()
                    return {
                        "access_token": final_token,
                        "expires_in": expires_in,
                        "instagram_user_id": custom_ig_id or me_data.get("id"),
                        "username": custom_username or me_data.get("name", "instagram_user"),
                        "name": me_data.get("name"),
                        "profile_picture_url": None
                    }
            except Exception:
                pass

            if custom_ig_id and custom_username:
                return {
                    "access_token": final_token,
                    "expires_in": expires_in,
                    "instagram_user_id": custom_ig_id,
                    "username": custom_username,
                    "name": custom_username,
                    "profile_picture_url": None
                }

            raise ValueError(
                "Unable to verify access token with Meta Graph API. Please ensure the token is active "
                "and granted permissions: instagram_basic, instagram_manage_comments, instagram_manage_messages."
            )

    async def exchange_instagram_code(self, code: str) -> Dict[str, Any]:
        """
        Business Login for Instagram: code -> short-lived token -> 60-day token -> account profile.
        """
        if self.mock_mode:
            return {
                "access_token": f"IGmock_{int(time.time())}",
                "expires_in": 5184000,
                "instagram_user_id": f"mock_{code}",
                "username": "reelflow_creator",
                "name": "ReelFlow Creator Lab",
                "profile_picture_url": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150"
            }

        app_id, app_secret = instagram_app_credentials()
        async with httpx.AsyncClient(timeout=15.0) as client:
            short_resp = await client.post(
                "https://api.instagram.com/oauth/access_token",
                data={
                    "client_id": app_id,
                    "client_secret": app_secret,
                    "grant_type": "authorization_code",
                    "redirect_uri": settings.META_REDIRECT_URI,
                    "code": code,
                },
            )
            short_resp.raise_for_status()
            short = short_resp.json()
            short = (short.get("data") or [short])[0]  # docs show both shapes

            long_resp = await client.get(
                "https://graph.instagram.com/access_token",
                params={"grant_type": "ig_exchange_token", "client_secret": app_secret,
                        "access_token": short["access_token"]},
            )
            long_resp.raise_for_status()
            long_lived = long_resp.json()
            token = long_lived["access_token"]

            me_resp = await client.get(
                f"{self.IG_GRAPH_URL}/me",
                params={"access_token": token, "fields": "user_id,username,name,profile_picture_url"},
            )
            me_resp.raise_for_status()
            me = me_resp.json()

        return {
            "access_token": token,
            "expires_in": long_lived.get("expires_in", 5184000),
            # user_id is the professional account ID that webhooks send as entry.id
            "instagram_user_id": str(me.get("user_id") or short.get("user_id")),
            "username": me.get("username", "instagram_user"),
            "name": me.get("name"),
            "profile_picture_url": me.get("profile_picture_url"),
        }

    async def refresh_instagram_token(self, access_token: str) -> Dict[str, Any]:
        """Extends a long-lived Instagram-login token for another 60 days."""
        if self.mock_mode:
            return {"access_token": access_token, "expires_in": 5184000}
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(
                "https://graph.instagram.com/refresh_access_token",
                params={"grant_type": "ig_refresh_token", "access_token": access_token},
            )
            resp.raise_for_status()
            return resp.json()

    async def fetch_media(self, instagram_user_id: str, access_token: str) -> List[Dict[str, Any]]:
        """
        Fetches Reels and media from the Instagram account.
        """
        if self.mock_mode:
            return [
                {
                    "id": f"reel_17992837461928301_{instagram_user_id}",
                    "media_type": "VIDEO",
                    "media_product_type": "REELS",
                    "caption": "🔥 Drop 'PLAYBOOK' in the comments to receive our 2026 Creator Growth Masterclass PDF directly to your DMs! 🚀 #creatorgrowth #instagramtips #viralreels",
                    "thumbnail_url": "https://images.unsplash.com/photo-1611162617474-5b21e879e113?w=600",
                    "permalink": "https://instagram.com/reel/C38xYz1",
                    "comments_count": 84,
                    "timestamp": "2026-10-25T14:30:00Z"
                },
                {
                    "id": f"reel_17992837461928302_{instagram_user_id}",
                    "media_type": "VIDEO",
                    "media_product_type": "REELS",
                    "caption": "Stop wasting time writing manual replies! Comment 'GUIDE' to test our new automation setup! 👇",
                    "thumbnail_url": "https://images.unsplash.com/photo-1579869847514-7c1a19d2d2ad?w=600",
                    "permalink": "https://instagram.com/reel/C38xYz2",
                    "comments_count": 42,
                    "timestamp": "2026-10-24T18:00:00Z"
                },
                {
                    "id": f"reel_17992837461928303_{instagram_user_id}",
                    "media_type": "VIDEO",
                    "media_product_type": "REELS",
                    "caption": "5 Secret tactics top agencies use to scale their engagement. Comment 'SECRET' to unlock the PDF checklist.",
                    "thumbnail_url": "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600",
                    "permalink": "https://instagram.com/reel/C38xYz3",
                    "comments_count": 129,
                    "timestamp": "2026-10-22T09:15:00Z"
                },
                {
                    "id": f"post_17992837461928304_{instagram_user_id}",
                    "media_type": "IMAGE",
                    "media_product_type": "FEED",
                    "caption": "Infographic: The anatomy of a viral Reel in 2026. Save this post for your next batch creation day!",
                    "thumbnail_url": "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=600",
                    "permalink": "https://instagram.com/p/C38xYz4",
                    "comments_count": 19,
                    "timestamp": "2026-10-20T11:00:00Z"
                }
            ]

        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.get(
                f"{self.host_for(access_token)}/{instagram_user_id}/media",
                params={
                    "access_token": access_token,
                    "fields": "id,caption,media_type,media_product_type,thumbnail_url,permalink,timestamp,comments_count",
                    "limit": 50
                }
            )
            resp.raise_for_status()
            return resp.json().get("data", [])

    async def post_public_reply(self, comment_id: str, message: str, access_token: str) -> Dict[str, Any]:
        """
        Replies publicly to an Instagram comment using POST /{comment_id}/replies.
        """
        if self.mock_mode:
            return {
                "id": f"reply_{int(time.time()*1000)}",
                "success": True,
                "message": message
            }

        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                f"{self.host_for(access_token)}/{comment_id}/replies",
                params={"access_token": access_token},
                json={"message": message}
            )
            resp.raise_for_status()
            return resp.json()

    @staticmethod
    def build_message(
        text: str,
        quick_replies: Optional[List[Any]] = None,
        buttons: Optional[List[Dict[str, str]]] = None,
    ) -> Dict[str, Any]:
        """
        Text message (optionally with quick replies), or a button template when
        link buttons are given: {"title": ..., "url": ...}, max 3 per Meta.
        Quick replies are plain titles or (title, payload) tuples.
        """
        if buttons:
            return {
                "attachment": {
                    "type": "template",
                    "payload": {
                        "template_type": "button",
                        "text": text[:640],
                        "buttons": [
                            {"type": "web_url", "url": b["url"], "title": b["title"][:20]}
                            for b in buttons[:3]
                        ],
                    },
                }
            }

        message: Dict[str, Any] = {"text": text}
        if quick_replies:
            items = []
            for qr in quick_replies[:13]:
                title, payload = qr if isinstance(qr, tuple) else (qr, f"ACTION_{qr.upper().replace(' ', '_')}")
                items.append({"content_type": "text", "title": title[:20], "payload": payload})
            message["quick_replies"] = items
        return message

    async def send_dm(
        self,
        instagram_user_id: str,
        access_token: str,
        recipient: Dict[str, str],
        text: str,
        quick_replies: Optional[List[Any]] = None,
        buttons: Optional[List[Dict[str, str]]] = None,
    ) -> Dict[str, Any]:
        """
        Sends an Instagram DM via POST /{instagram_user_id}/messages.
        recipient is {"comment_id": ...} for a private reply to a comment (one per comment),
        or {"id": IGSID} for follow-ups inside the 24h window the user opened.
        """
        payload = {"recipient": recipient, "message": self.build_message(text, quick_replies, buttons)}

        if self.mock_mode:
            return {
                "recipient_id": "mock_recipient_999",
                "message_id": f"mid.mock_dm_{int(time.time()*1000)}",
                "success": True,
                "payload": payload,
            }

        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                f"{self.host_for(access_token)}/{instagram_user_id}/messages",
                params={"access_token": access_token},
                json=payload
            )
            resp.raise_for_status()
            return resp.json()


meta_client = MetaApiClient()
