import time
import httpx
from typing import List, Dict, Any, Optional
from app.config import settings


class MetaApiClient:
    """
    Client for Meta Instagram Graph API with dual-mode support:
    - Real API mode via httpx
    - Mock / Simulator mode for zero-cost offline development & testing
    """

    GRAPH_URL = "https://graph.facebook.com/v20.0"

    def __init__(self, mock_mode: Optional[bool] = None):
        self.mock_mode = mock_mode if mock_mode is not None else settings.MOCK_META_API

    async def exchange_code_for_token(self, code: str) -> Dict[str, Any]:
        """
        Exchanges OAuth code for short-lived token, then converts to long-lived 60-day token.
        """
        if self.mock_mode:
            return {
                "access_token": f"mock_meta_token_{int(time.time())}",
                "expires_in": 5184000,  # 60 days in seconds
                "token_type": "bearer",
                "instagram_user_id": "17841405556677889",
                "username": "reelflow_creator",
                "name": "ReelFlow Creator Lab",
                "profile_picture_url": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150"
            }

        async with httpx.AsyncClient(timeout=15.0) as client:
            # Step 1: Exchange code
            token_resp = await client.get(
                f"{self.GRAPH_URL}/oauth/access_token",
                params={
                    "client_id": settings.META_APP_ID,
                    "client_secret": settings.META_APP_SECRET,
                    "redirect_uri": settings.META_REDIRECT_URI,
                    "code": code,
                }
            )
            token_resp.raise_for_status()
            short_lived = token_resp.json()
            short_token = short_lived.get("access_token")

            # Step 2: Exchange for long-lived token
            long_resp = await client.get(
                f"{self.GRAPH_URL}/oauth/access_token",
                params={
                    "grant_type": "fb_exchange_token",
                    "client_id": settings.META_APP_ID,
                    "client_secret": settings.META_APP_SECRET,
                    "fb_exchange_token": short_token,
                }
            )
            long_resp.raise_for_status()
            long_lived = long_resp.json()
            long_token = long_lived.get("access_token", short_token)
            expires_in = long_lived.get("expires_in", 5184000)

            # Step 3: Fetch linked Instagram Business Account
            accounts_resp = await client.get(
                f"{self.GRAPH_URL}/me/accounts",
                params={
                    "access_token": long_token,
                    "fields": "instagram_business_account{id,username,name,profile_picture_url}"
                }
            )
            accounts_resp.raise_for_status()
            data = accounts_resp.json().get("data", [])

            ig_account = None
            for page in data:
                if "instagram_business_account" in page:
                    ig_account = page["instagram_business_account"]
                    break

            if not ig_account:
                raise ValueError("No Instagram Business or Creator account connected to your Facebook Pages.")

            return {
                "access_token": long_token,
                "expires_in": expires_in,
                "instagram_user_id": ig_account["id"],
                "username": ig_account.get("username", "instagram_user"),
                "name": ig_account.get("name"),
                "profile_picture_url": ig_account.get("profile_picture_url")
            }

    async def fetch_media(self, instagram_user_id: str, access_token: str) -> List[Dict[str, Any]]:
        """
        Fetches Reels and media from the Instagram account.
        """
        if self.mock_mode:
            return [
                {
                    "id": "reel_17992837461928301",
                    "media_type": "VIDEO",
                    "media_product_type": "REELS",
                    "caption": "🔥 Drop 'PLAYBOOK' in the comments to receive our 2026 Creator Growth Masterclass PDF directly to your DMs! 🚀 #creatorgrowth #instagramtips #viralreels",
                    "thumbnail_url": "https://images.unsplash.com/photo-1611162617474-5b21e879e113?w=600",
                    "permalink": "https://instagram.com/reel/C38xYz1",
                    "comments_count": 84,
                    "timestamp": "2026-10-25T14:30:00Z"
                },
                {
                    "id": "reel_17992837461928302",
                    "media_type": "VIDEO",
                    "media_product_type": "REELS",
                    "caption": "Stop wasting time writing manual replies! Comment 'GUIDE' to test our new automation setup! 👇",
                    "thumbnail_url": "https://images.unsplash.com/photo-1579869847514-7c1a19d2d2ad?w=600",
                    "permalink": "https://instagram.com/reel/C38xYz2",
                    "comments_count": 42,
                    "timestamp": "2026-10-24T18:00:00Z"
                },
                {
                    "id": "reel_17992837461928303",
                    "media_type": "VIDEO",
                    "media_product_type": "REELS",
                    "caption": "5 Secret tactics top agencies use to scale their engagement. Comment 'SECRET' to unlock the PDF checklist.",
                    "thumbnail_url": "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600",
                    "permalink": "https://instagram.com/reel/C38xYz3",
                    "comments_count": 129,
                    "timestamp": "2026-10-22T09:15:00Z"
                },
                {
                    "id": "post_17992837461928304",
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
                f"{self.GRAPH_URL}/{instagram_user_id}/media",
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
                f"{self.GRAPH_URL}/{comment_id}/replies",
                params={"access_token": access_token},
                json={"message": message}
            )
            resp.raise_for_status()
            return resp.json()

    async def send_private_reply_dm(
        self,
        instagram_user_id: str,
        comment_id: str,
        message_text: str,
        access_token: str,
        quick_replies: Optional[List[str]] = None
    ) -> Dict[str, Any]:
        """
        Sends an official Instagram Direct Message in response to a comment.
        Uses POST /{instagram_user_id}/messages with recipient: {"comment_id": comment_id}.
        """
        if self.mock_mode:
            return {
                "recipient_id": "mock_recipient_999",
                "message_id": f"mid.mock_dm_{int(time.time()*1000)}",
                "success": True
            }

        payload: Dict[str, Any] = {
            "recipient": {
                "comment_id": comment_id
            },
            "message": {
                "text": message_text
            }
        }

        if quick_replies and len(quick_replies) > 0:
            payload["message"]["quick_replies"] = [
                {
                    "content_type": "text",
                    "title": title[:20],  # Meta max 20 chars
                    "payload": f"ACTION_{title.upper().replace(' ', '_')}"
                }
                for title in quick_replies[:10]  # Meta max 13 items
            ]

        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                f"{self.GRAPH_URL}/{instagram_user_id}/messages",
                params={"access_token": access_token},
                json=payload
            )
            resp.raise_for_status()
            return resp.json()


meta_client = MetaApiClient()
