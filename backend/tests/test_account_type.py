"""Only Instagram Business/Creator accounts can connect; never a personal IG or Facebook profile."""
from urllib.parse import urlsplit, parse_qs

import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import app as fastapi_app
from app.services import meta_client as mc
from app.services.meta_client import MetaApiClient, NotProfessionalAccount
from tests.conftest import auth_headers


def fake_graph(monkeypatch, routes: dict):
    """Serve canned Graph API responses by path; record every path requested."""
    seen = []

    def handler(request: httpx.Request):
        seen.append(request.url.path)
        for suffix, body in routes.items():
            if request.url.path.endswith(suffix):
                return httpx.Response(200, json=body)
        return httpx.Response(400, json={"error": {"message": "not faked"}})

    real = httpx.AsyncClient
    monkeypatch.setattr(mc.httpx, "AsyncClient", lambda **kw: real(transport=httpx.MockTransport(handler), **kw))
    return seen


@pytest.mark.asyncio
async def test_personal_instagram_account_is_rejected(monkeypatch):
    fake_graph(monkeypatch, {"/me": {"user_id": "1", "username": "maya", "account_type": "PERSONAL"}})
    with pytest.raises(NotProfessionalAccount, match="@maya is a personal Instagram account"):
        await MetaApiClient(mock_mode=False).resolve_account_from_token("IGtoken")


@pytest.mark.asyncio
async def test_business_instagram_account_connects_with_its_professional_id(monkeypatch):
    fake_graph(monkeypatch, {"/me": {"id": "app-scoped", "user_id": "178414", "username": "shop", "account_type": "BUSINESS"}})
    data = await MetaApiClient(mock_mode=False).resolve_account_from_token("IGtoken")
    assert data["instagram_user_id"] == "178414" and data["username"] == "shop"


@pytest.mark.asyncio
async def test_facebook_token_never_falls_back_to_the_personal_profile(monkeypatch):
    # A Facebook token whose Pages have no linked Instagram account
    seen = fake_graph(monkeypatch, {"/me/accounts": {"data": [{"id": "p1", "name": "My Page"}]}})
    with pytest.raises(NotProfessionalAccount, match="No Instagram Business or Creator account"):
        await MetaApiClient(mock_mode=False).resolve_account_from_token("EAAtoken")
    assert not any(path.endswith("/me") for path in seen), "must not read the personal Facebook profile"


@pytest.mark.asyncio
async def test_facebook_token_uses_the_instagram_account_linked_to_a_page(monkeypatch):
    fake_graph(monkeypatch, {"/me/accounts": {"data": [
        {"id": "p1", "name": "Other Page"},
        {"id": "p2", "name": "Brand", "access_token": "page-token",
         "instagram_business_account": {"id": "178999", "username": "brand"}},
    ]}})
    data = await MetaApiClient(mock_mode=False).resolve_account_from_token("EAAtoken")
    assert (data["instagram_user_id"], data["username"], data["access_token"]) == ("178999", "brand", "page-token")


@pytest.mark.asyncio
async def test_unknown_instagram_id_is_not_trusted(monkeypatch):
    fake_graph(monkeypatch, {"/me/accounts": {"data": [
        {"id": "p2", "instagram_business_account": {"id": "178999", "username": "brand"}}]}})
    with pytest.raises(NotProfessionalAccount):
        await MetaApiClient(mock_mode=False).resolve_account_from_token("EAAtoken", custom_ig_id="someone-else")


def test_connect_routes_explain_personal_accounts(monkeypatch):
    async def personal(*args, **kwargs):
        raise NotProfessionalAccount("@maya is a personal Instagram account. Switch it ...")

    monkeypatch.setattr(mc.meta_client, "resolve_account_from_token", personal)
    monkeypatch.setattr(mc.meta_client, "exchange_instagram_code", personal)
    client = TestClient(fastapi_app, headers=auth_headers(), follow_redirects=False)

    res = client.post("/api/auth/connect", json={"access_token": "IGtoken"})
    assert res.status_code == 400 and res.json()["detail"].startswith("@maya is a personal Instagram account")

    callback = urlsplit(client.get("/api/auth/oauth-url").json()["oauth_url"])
    res = client.get(callback.path, params={k: v[0] for k, v in parse_qs(callback.query).items()})
    assert res.headers["location"].endswith("oauth_error=personal_account")


@pytest.mark.asyncio
async def test_webhook_subscription_hits_the_right_endpoint(monkeypatch):
    calls = []

    def handler(request: httpx.Request):
        calls.append((request.method, request.url.host, request.url.path, request.url.params.get("subscribed_fields")))
        return httpx.Response(200, json={"success": True})

    real = httpx.AsyncClient
    monkeypatch.setattr(mc.httpx, "AsyncClient", lambda **kw: real(transport=httpx.MockTransport(handler), **kw))
    client = MetaApiClient(mock_mode=False)
    await client.subscribe_webhooks("178414", "IGtoken")                 # Instagram login: the account itself
    await client.subscribe_webhooks("178999", "EAApage")                 # Facebook login: the Page behind the token
    await client.subscribe_webhooks("178555", "EAAsuat", login="unified")  # Unified login: the account, on graph.facebook.com
    assert calls[0][:3] == ("POST", "graph.instagram.com", "/v27.0/178414/subscribed_apps")
    assert calls[1][:3] == ("POST", "graph.facebook.com", "/v27.0/me/subscribed_apps")
    assert calls[2][:3] == ("POST", "graph.facebook.com", "/v27.0/178555/subscribed_apps")
    assert all(c[3] == "comments,messages,messaging_postbacks" for c in calls)


@pytest.mark.asyncio
async def test_webhook_subscription_refusal_is_reported(monkeypatch):
    real = httpx.AsyncClient
    refuse = lambda request: httpx.Response(400, json={"error": {"message": "Missing permission"}})
    monkeypatch.setattr(mc.httpx, "AsyncClient", lambda **kw: real(transport=httpx.MockTransport(refuse), **kw))
    with pytest.raises(mc.WebhookSubscriptionError, match="Missing permission"):
        await MetaApiClient(mock_mode=False).subscribe_webhooks("178414", "IGtoken")


def test_account_is_saved_with_a_warning_when_meta_refuses_the_subscription(monkeypatch):
    # Meta often refuses before App Review; the user should still be connected, and told why
    async def refuse(*args, **kwargs):
        raise mc.WebhookSubscriptionError("Instagram didn't allow ReelFlow to receive ... (Missing permission)")

    monkeypatch.setattr(mc.meta_client, "subscribe_webhooks", refuse)
    client = TestClient(fastapi_app, headers=auth_headers(), follow_redirects=False)

    res = client.post("/api/auth/connect", json={"access_token": "IGtoken"})
    assert res.status_code == 200 and "Missing permission" in res.json()["webhook_warning"]

    other = TestClient(fastapi_app, headers=auth_headers(), follow_redirects=False)
    callback = urlsplit(other.get("/api/auth/oauth-url").json()["oauth_url"])
    res = other.get(callback.path, params={k: v[0] for k, v in parse_qs(callback.query).items()})
    assert res.headers["location"].endswith("/?connected=true&warning=webhooks")

    monkeypatch.setattr(mc.settings, "MOCK_META_API", False)  # no auto-connected demo account
    assert other.get("/api/auth/status").status_code == 200


def test_errors_never_contain_request_urls():
    import httpx as _httpx
    req = _httpx.Request("GET", "https://graph.facebook.com/v27.0/oauth/access_token?client_secret=SECRET&access_token=TOKEN")
    err = _httpx.HTTPStatusError(f"Client error for url {req.url}", request=req,
                                 response=_httpx.Response(400, json={"error": {"message": "Invalid code"}}, request=req))
    text = mc.describe_error(err)
    assert text == "Instagram returned HTTP 400: Invalid code" and "SECRET" not in text and "TOKEN" not in text


@pytest.mark.asyncio
async def test_media_sync_follows_every_page(monkeypatch):
    pages = {
        None: {"data": [{"id": f"m{i}"} for i in range(100)], "paging": {"next": "https://graph.instagram.com/v21.0/1/media?after=p2"}},
        "p2": {"data": [{"id": f"m{i}"} for i in range(100, 130)], "paging": {}},
    }

    def handler(request: httpx.Request):
        return httpx.Response(200, json=pages[request.url.params.get("after")])

    real = httpx.AsyncClient
    monkeypatch.setattr(mc.httpx, "AsyncClient", lambda **kw: real(transport=httpx.MockTransport(handler), **kw))
    items = await MetaApiClient(mock_mode=False).fetch_media("1", "IGtoken")
    assert len(items) == 130 and items[-1]["id"] == "m129"


@pytest.mark.asyncio
async def test_unified_login_exchange_uses_meta_app_and_shared_account(monkeypatch):
    seen = []

    def handler(request: httpx.Request):
        seen.append((request.url.path, dict(request.url.params)))
        if request.url.path.endswith("/oauth/access_token"):
            return httpx.Response(200, json={"access_token": "EAAsuat", "token_type": "bearer"})  # no expiry
        if request.url.path.endswith("/me/assigned_instagram_accounts"):
            return httpx.Response(200, json={"data": [{"id": "17841", "username": "shop"}]})
        return httpx.Response(404)

    real = httpx.AsyncClient
    monkeypatch.setattr(mc.httpx, "AsyncClient", lambda **kw: real(transport=httpx.MockTransport(handler), **kw))
    monkeypatch.setattr(mc.settings, "META_APP_ID", "1792")
    monkeypatch.setattr(mc.settings, "META_APP_SECRET", "s3cret")
    data = await MetaApiClient(mock_mode=False).exchange_unified_code("CODE")

    assert seen[0][0] == "/v27.0/oauth/access_token" and seen[0][1]["client_id"] == "1792" and seen[0][1]["code"] == "CODE"
    assert (data["instagram_user_id"], data["username"], data["login"], data["expires_in"]) == ("17841", "shop", "unified", None)


@pytest.mark.asyncio
async def test_unified_login_with_no_shared_instagram_account_is_explained(monkeypatch):
    def handler(request: httpx.Request):
        if request.url.path.endswith("/oauth/access_token"):
            return httpx.Response(200, json={"access_token": "EAAsuat"})
        return httpx.Response(200, json={"data": []})

    real = httpx.AsyncClient
    monkeypatch.setattr(mc.httpx, "AsyncClient", lambda **kw: real(transport=httpx.MockTransport(handler), **kw))
    with pytest.raises(NotProfessionalAccount, match="No Instagram professional account was shared"):
        await MetaApiClient(mock_mode=False).exchange_unified_code("CODE")


def test_connect_uses_unified_login_when_configured(monkeypatch):
    monkeypatch.setattr(mc.settings, "MOCK_META_API", False)
    monkeypatch.setattr(mc.settings, "META_APP_ID", "1792149885234813")
    monkeypatch.setattr(mc.settings, "META_LOGIN_CONFIG_ID", "999")
    client = TestClient(fastapi_app, headers=auth_headers())
    url = urlsplit(client.get("/api/auth/oauth-url").json()["oauth_url"])
    q = {k: v[0] for k, v in parse_qs(url.query).items()}
    assert url.netloc == "www.facebook.com" and url.path == "/v27.0/dialog/oauth"
    assert q["client_id"] == "1792149885234813" and q["config_id"] == "999" and q["response_type"] == "code" and q["state"]


def test_unified_connect_saves_a_non_expiring_token(monkeypatch):
    monkeypatch.setattr(mc.settings, "META_LOGIN_CONFIG_ID", "999")
    client = TestClient(fastapi_app, headers=auth_headers(), follow_redirects=False)
    callback = urlsplit(client.get("/api/auth/oauth-url").json()["oauth_url"])  # mock mode: straight to the callback
    res = client.get(callback.path, params={k: v[0] for k, v in parse_qs(callback.query).items()})
    assert res.headers["location"].endswith("/?connected=true")
    assert client.get("/api/auth/status").json()["token_expires_at"] is None


def test_cover_url_for_every_post_type():
    assert mc.cover_url({"media_type": "VIDEO", "thumbnail_url": "t.jpg", "media_url": "v.mp4"}) == "t.jpg"
    assert mc.cover_url({"media_type": "IMAGE", "media_url": "p.jpg"}) == "p.jpg"
    assert mc.cover_url({"media_type": "VIDEO", "media_url": "v.mp4"}) == ""  # never use a video file as an image
    assert mc.cover_url({"media_type": "CAROUSEL_ALBUM", "children": {"data": [
        {"media_type": "VIDEO", "media_url": "c.mp4"}, {"media_type": "IMAGE", "media_url": "c2.jpg"}]}}) == "c2.jpg"
    assert mc.cover_url({"media_type": "CAROUSEL_ALBUM", "media_url": "first.jpg"}) == "first.jpg"


def test_post_list_resyncs_when_stale(monkeypatch):
    from datetime import datetime, timedelta, timezone
    from app.database import SessionLocal
    from app.models.account import set_system_setting

    client = TestClient(fastapi_app, headers=auth_headers())
    account = client.get("/api/auth/status").json()
    assert len(client.get("/api/media").json()) == 4  # first visit syncs

    calls = []
    real_fetch = mc.meta_client.fetch_media

    async def counting_fetch(*args, **kwargs):
        calls.append(1)
        return await real_fetch(*args, **kwargs)

    monkeypatch.setattr(mc.meta_client, "fetch_media", counting_fetch)
    client.get("/api/media")
    assert calls == []  # fresh: no Instagram call

    db = SessionLocal()
    old = (datetime.now(timezone.utc) - timedelta(hours=7)).isoformat()
    set_system_setting(db, f"media_synced_at:{account['id']}", old)
    db.close()
    client.get("/api/media")
    assert calls == [1]  # stale: synced again
