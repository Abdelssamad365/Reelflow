import time
import httpx
from typing import List, Dict, Any, Optional
from app.config import settings, instagram_app_credentials


class NotProfessionalAccount(ValueError):
    """The account isn't an Instagram Business/Creator account; the message is shown to the user."""


def describe_error(e: BaseException) -> str:
    """
    Error text that is safe to store, log and show. httpx's own message includes the request URL,
    and ours carry access tokens and the app secret in the query string, so it's never used.
    """
    if isinstance(e, httpx.HTTPStatusError):
        try:
            message = (e.response.json().get("error") or {}).get("message")
        except Exception:
            message = None
        return f"Instagram returned HTTP {e.response.status_code}" + (f": {message}" if message else "")
    if isinstance(e, httpx.HTTPError):
        return f"Couldn't reach Instagram ({type(e).__name__})"
    return str(e)


def cover_url(item: Dict[str, Any]) -> str:
    """The image to show for a post: video thumbnail, the photo itself, or a carousel's first slide."""
    if item.get("thumbnail_url"):
        return item["thumbnail_url"]
    if item.get("media_type") != "VIDEO" and item.get("media_url"):
        return item["media_url"]
    for child in (item.get("children") or {}).get("data", []):
        url = child.get("thumbnail_url") or (child.get("media_url") if child.get("media_type") != "VIDEO" else None)
        if url:
            return url
    return ""


# One Graph API version for both hosts; Meta retires versions about two years after release.
GRAPH_API_VERSION = "v27.0"


class WebhookSubscriptionError(ValueError):
    """Meta refused to send an account's events to us; the message is shown to the user."""


PROFESSIONAL_TYPES = {"BUSINESS", "MEDIA_CREATOR", "CREATOR"}
# Events each connected account must send us: comments trigger automations, messages carry
# email answers / DM keywords / story mentions, postbacks carry button taps.
WEBHOOK_FIELDS = "comments,messages,messaging_postbacks"
# ponytail: cap on posts kept in sync; raise it (or sync incrementally) for very large accounts
MAX_SYNCED_MEDIA = 1000


def ensure_professional(account_type: Optional[str], username: Optional[str] = None) -> None:
    """Personal Instagram accounts can't be automated: Meta only allows it for Business/Creator accounts."""
    # ponytail: a missing account_type is allowed; Business Login only issues tokens to professional
    # accounts, and blocking on an absent field would lock out legitimate users.
    if account_type and account_type.upper() not in PROFESSIONAL_TYPES:
        who = f"@{username} is" if username else "This is"
        raise NotProfessionalAccount(
            f"{who} a personal Instagram account. Switch it to a professional account in the Instagram app "
            "(Settings > Account type and tools > Switch to professional account), then connect again."
        )


class MetaApiClient:
    """
    Client for Meta Instagram Graph API with dual-mode support:
    - Real API mode via httpx
    - Mock / Simulator mode for zero-cost offline development & testing
    """

    GRAPH_URL = f"https://graph.facebook.com/{GRAPH_API_VERSION}"
    IG_GRAPH_URL = f"https://graph.instagram.com/{GRAPH_API_VERSION}"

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
    ) -> Dict[str, Any]:
        """
        Resolves the Instagram professional account behind a pasted access token.
        - Instagram-login token ("IG..."): the token's own account, which must be Business or Creator.
        - Facebook token ("EAA..."): an Instagram account linked to one of the user's Facebook Pages
          (custom_ig_id picks one when there are several). Such accounts are always professional.
        Never falls back to the personal Facebook profile or to unverified IDs.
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

        token = access_token.strip()
        async with httpx.AsyncClient(timeout=15.0) as client:
            if token.startswith("IG"):
                resp = await client.get(f"{self.IG_GRAPH_URL}/me", params={
                    "access_token": token, "fields": "user_id,username,name,account_type,profile_picture_url"})
                if not resp.is_success:
                    raise ValueError("Instagram didn't accept this access token. It may have expired.")
                me = resp.json()
                ensure_professional(me.get("account_type"), me.get("username"))
                return {
                    "access_token": token,
                    "expires_in": await self._token_lifetime(client, token),
                    # user_id is the professional account ID that webhooks send as entry.id
                    "instagram_user_id": str(me.get("user_id") or me.get("id")),
                    "username": me.get("username", "instagram_user"),
                    "name": me.get("name") or me.get("username"),
                    "profile_picture_url": me.get("profile_picture_url"),
                }

            token, expires_in = await self._long_lived_facebook_token(client, token)
            resp = await client.get(f"{self.GRAPH_URL}/me/accounts", params={
                "access_token": token,
                "fields": "id,name,access_token,instagram_business_account{id,username,name,profile_picture_url}"})
            if not resp.is_success:
                raise ValueError("Facebook didn't accept this access token. It may have expired or be missing permissions.")
            linked = [p for p in resp.json().get("data", []) if p.get("instagram_business_account")]
            if custom_ig_id:
                linked = [p for p in linked if p["instagram_business_account"]["id"] == custom_ig_id.strip()]
            if not linked:
                raise NotProfessionalAccount(
                    "No Instagram Business or Creator account is linked to a Facebook Page this token can manage. "
                    "Link your Instagram professional account to a Page in your business portfolio, or use "
                    "Connect with Instagram instead."
                )
            page = linked[0]
            ig = page["instagram_business_account"]
            return {
                "access_token": page.get("access_token") or token,
                "expires_in": expires_in,
                "instagram_user_id": ig["id"],
                "username": ig.get("username", "instagram_user"),
                "name": ig.get("name") or page.get("name"),
                "profile_picture_url": ig.get("profile_picture_url"),
            }

    async def _long_lived_facebook_token(self, client: httpx.AsyncClient, token: str) -> tuple[str, int]:
        """Upgrade a short-lived Facebook token to a 60-day one when app credentials are configured."""
        if settings.META_APP_ID and settings.META_APP_SECRET:
            try:
                resp = await client.get(f"{self.GRAPH_URL}/oauth/access_token", params={
                    "grant_type": "fb_exchange_token", "client_id": settings.META_APP_ID,
                    "client_secret": settings.META_APP_SECRET, "fb_exchange_token": token})
                if resp.is_success:
                    data = resp.json()
                    return data.get("access_token", token), data.get("expires_in", 5184000)
            except httpx.HTTPError:
                pass
        return token, await self._token_lifetime(client, token)

    async def _token_lifetime(self, client: httpx.AsyncClient, token: str) -> int:
        """Seconds until the token expires; 1 hour when Meta won't say."""
        if token.startswith("IG"):
            return 5184000  # tokens pasted from Instagram's dashboard are long-lived
        try:
            resp = await client.get(f"{self.GRAPH_URL}/debug_token", params={"input_token": token, "access_token": token})
            exp_at = resp.json().get("data", {}).get("expires_at") if resp.is_success else None
            if exp_at == 0:
                return 5184000 * 6  # never-expiring Page / system user token
            if isinstance(exp_at, int) and exp_at > time.time():
                return exp_at - int(time.time())
        except httpx.HTTPError:
            pass
        return 3600

    async def exchange_unified_code(self, code: str) -> Dict[str, Any]:
        """
        Instagram API with Unified Login: the client logged in with Instagram or Facebook through
        a Facebook Login for Business configuration. Exchange the code (Meta app ID + secret) for a
        Business Integration System User token, then find the Instagram account they shared.
        """
        if self.mock_mode:
            return {**(await self.exchange_instagram_code(code)), "login": "unified", "expires_in": None}

        async with httpx.AsyncClient(timeout=15.0) as client:
            token_resp = await client.get(f"{self.GRAPH_URL}/oauth/access_token", params={
                "client_id": settings.META_APP_ID, "client_secret": settings.META_APP_SECRET,
                "redirect_uri": settings.META_REDIRECT_URI, "code": code,
            })
            token_resp.raise_for_status()
            token_data = token_resp.json()
            token = token_data["access_token"]

            # With this token /me is the system user; the shared accounts are listed here
            accounts_resp = await client.get(f"{self.GRAPH_URL}/me/assigned_instagram_accounts", params={
                "access_token": token, "fields": "id,username,name,profile_picture_url"})
            accounts_resp.raise_for_status()
            accounts = accounts_resp.json().get("data", [])

        if not accounts:
            raise NotProfessionalAccount(
                "No Instagram professional account was shared with ReelFlow. Connect again and select "
                "your Instagram account when asked which assets to share."
            )
        # ponytail: one Instagram account per workspace; if several were shared, the first is used
        ig = accounts[0]
        return {
            "access_token": token,
            "expires_in": token_data.get("expires_in"),  # absent = the token doesn't expire
            "instagram_user_id": str(ig["id"]),
            "username": ig.get("username", "instagram_user"),
            "name": ig.get("name") or ig.get("username"),
            "profile_picture_url": ig.get("profile_picture_url"),
            "login": "unified",
        }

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
                params={"access_token": token, "fields": "user_id,username,name,account_type,profile_picture_url"},
            )
            me_resp.raise_for_status()
            me = me_resp.json()
            ensure_professional(me.get("account_type"), me.get("username"))

        return {
            "access_token": token,
            "expires_in": long_lived.get("expires_in", 5184000),
            # user_id is the professional account ID that webhooks send as entry.id
            "instagram_user_id": str(me.get("user_id") or short.get("user_id")),
            "username": me.get("username", "instagram_user"),
            "name": me.get("name"),
            "profile_picture_url": me.get("profile_picture_url"),
        }

    async def subscribe_webhooks(self, instagram_user_id: str, access_token: str, login: Optional[str] = None) -> None:
        """
        Ask Meta to send this account's comments and DMs to our webhook. Required per account:
        the app-level webhook setup alone delivers nothing for accounts that haven't subscribed.
        Unified Login and Instagram Login subscribe the Instagram account (on graph.facebook.com
        and graph.instagram.com respectively); Facebook Page tokens subscribe the Page.
        """
        if self.mock_mode:
            return
        if login == "unified":
            url = f"{self.GRAPH_URL}/{instagram_user_id}/subscribed_apps"
        elif access_token.startswith("IG"):
            url = f"{self.IG_GRAPH_URL}/{instagram_user_id}/subscribed_apps"
        else:
            url = f"{self.GRAPH_URL}/me/subscribed_apps"  # /me is the Page for a Page token
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(url, params={"subscribed_fields": WEBHOOK_FIELDS, "access_token": access_token})
        body = resp.json() if resp.headers.get("content-type", "").startswith("application/json") else {}
        if not resp.is_success or not body.get("success"):
            detail = (body.get("error") or {}).get("message") or f"HTTP {resp.status_code}"
            raise WebhookSubscriptionError(
                f"Instagram didn't allow ReelFlow to receive this account's comments and messages ({detail}). "
                "Reconnect and approve all requested permissions."
            )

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

        # Instagram pages its results; follow `paging.next` so older Reels can be automated too.
        items: List[Dict[str, Any]] = []
        url: Optional[str] = f"{self.host_for(access_token)}/{instagram_user_id}/media"
        params: Optional[Dict[str, Any]] = {
            "access_token": access_token,
            # thumbnail_url only exists for videos/Reels; photos use media_url; carousels have
            # their images on the children (see cover_url)
            "fields": "id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,"
                      "comments_count,children{media_type,media_url,thumbnail_url}",
            "limit": 100,
        }
        async with httpx.AsyncClient(timeout=20.0) as client:
            while url and len(items) < MAX_SYNCED_MEDIA:
                resp = await client.get(url, params=params)
                resp.raise_for_status()
                body = resp.json()
                items.extend(body.get("data", []))
                url, params = (body.get("paging") or {}).get("next"), None  # `next` already carries the query
        return items[:MAX_SYNCED_MEDIA]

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
