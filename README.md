# ReelFlow ⚡
### Per-Reel Instagram Comment & DM Automation Dashboard

ReelFlow is a lightweight, zero-cost, self-hostable automation dashboard that empowers Instagram creators and businesses to configure automated interactions for each individual Reel or post without writing code.

---

## ✨ Features

- **🎯 Per-Reel Independent Configuration**: Configure triggers, replies, and resources specifically for one Reel without affecting other posts.
- **⚡ Smart Trigger Engine**:
  - `EXACT_KEYWORD`: Whitespace-normalized, punctuation-stripped, case-insensitive match (e.g., `PLAYBOOK`).
  - `CONTAINS_ANY`: Matches if any keyword in the list is present (e.g., `["guide", "link", "price"]`).
  - `CONTAINS_ALL`: Matches when multiple required keywords are present.
  - `ANY_COMMENT`: Triggers on all incoming comments.
  - `REGEX`: Regular expression pattern matching.
- **🛡️ Exclusions & Deduplication**:
  - Prevents recursive loops by ignoring the account's own comments.
  - Idempotency guarantee preventing duplicate replies or DMs for repeated webhook deliveries.
  - Optional exclusion of commenters who have already triggered the flow.
- **💬 Dual-Channel Interaction**:
  - **Public Reply**: Post customizable comment responses with variable interpolation (`{{commenter_name}}`).
  - **Private Direct Message (DM)**: Send official Instagram messaging replies with tappable quick-reply option buttons.
- **🔒 Compliant Follower Gate**:
  - Transparent adherence to Meta Graph API policies: avoids unofficial scraping or false claims.
  - Configurable policies: **User Self-Attestation** ("*Follow @account and tap 'I have followed'*"), **Skip**, or **Verified when supported**.
- **📦 Resource Delivery**: Attach Playbook PDFs, landing page URLs, discount codes, and campaign UTM tags.
- **📱 Live Visual Flow Preview**: Side-by-side interactive mockup of the user's comment and DM experience.
- **🧪 Built-in Test Simulator**: Test any rule offline by firing simulated comment events and inspecting the full execution trace.
- **🔐 Token Security**: Access tokens are encrypted at rest using Fernet symmetric cryptography.
- **📊 Real-time Analytics & Audit Logs**: Track comments received, match rate %, replies sent, DMs delivered, and expandable error traces.

---

## 🏗️ Architecture

```
┌────────────────────────────────┐         ┌────────────────────────────────┐
│      Next.js / React UI        │ ◄─────► │        FastAPI Backend         │
│ (Vite + TypeScript + Tailwind) │ REST API│  (Python 3.12+ / SQLAlchemy)   │
└────────────────────────────────┘         └──────────────┬─────────────────┘
                                                          │
                                           ┌──────────────┴─────────────────┐
                                           │                                │
                                           ▼                                ▼
                                ┌──────────────────────┐         ┌──────────────────────┐
                                │   Meta Graph API     │         │    SQLite Database   │
                                │ (Webhooks & Replies) │         │ (Encrypted at Rest)  │
                                └──────────────────────┘         └──────────────────────┘
```

---

## 🚀 Quickstart

### Prerequisites
- Python 3.12+
- Node.js 18+ (tested with Node v22)

### 1. Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv .venv

# Activate virtual environment
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Start backend server
uvicorn app.main:app --reload --port 8000
```

The API will be available at:
- **API Base**: `http://localhost:8000`
- **Swagger Documentation**: `http://localhost:8000/docs`
- **Health Check**: `http://localhost:8000/health`

### 2. Frontend Setup

In a new terminal:

```bash
cd frontend

# Install dependencies
npm install

# Start Vite development server
npm run dev
```

The dashboard will open at `http://localhost:5173`.

---

## 🧪 Testing

ReelFlow includes an automated test suite covering trigger matching, token encryption, HMAC signature verification, deduplication, and REST API endpoints:

```bash
cd backend
.venv\Scripts\pytest.exe -v
```

All 15 tests run and pass in ~1.5s.

---

## 🛠️ Configuration & Environment Variables

Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`.
Database migrations run automatically on startup (`alembic upgrade head` does the same by hand).

| Variable | Description | Default |
|---|---|---|
| `TOKEN_ENCRYPTION_KEY` | Fernet 32-byte urlsafe base64 key | **Required**, no default |
| `SECRET_KEY` | Signs the Instagram OAuth `state` | **Required**, no default |
| `NEON_AUTH_BASE_URL` | Neon Auth URL (`neon neon-auth status`); token issuer/audience come from it | Required |
| `NEON_AUTH_JWKS_URL` | Neon Auth JWKS; access tokens (EdDSA) are verified against it | Required |
| `META_LOGIN_CONFIG_ID` | Unified Login configuration ID (new Meta apps); uses `META_APP_ID` / `META_APP_SECRET` | empty |
| `INSTAGRAM_APP_ID` / `INSTAGRAM_APP_SECRET` | Instagram Business Login, older apps only | fall back to `META_APP_*` |
| `META_REDIRECT_URI` | OAuth callback: `https://<backend>/api/auth/meta/callback` | localhost |
| `FRONTEND_URL` | Where users land after connecting Instagram | `http://localhost:5173` |
| `SIGNUP_ALLOWED_EMAILS` | Invite-only beta: comma-separated emails / `@domains` allowed to sign up (empty = open) | empty |
| `RUN_WORKER_IN_PROCESS` | Process webhook jobs inside the API; set `false` and run `python -m app.worker` to scale | `true` |
| `DM_HOURLY_LIMIT` | Per-account automated DMs per hour before jobs wait | `190` |
| `PUBLIC_BASE_URL` | Public backend URL, enables click-tracked links in DMs | empty (no tracking) |
| `DATABASE_URL` | SQLAlchemy database connection string | `sqlite:///./reelflow.db` |
| `META_APP_ID` | Meta Developer App ID | Required for real API |
| `META_APP_SECRET` | Meta Developer App Secret | Required for signature check |
| `META_WEBHOOK_VERIFY_TOKEN` | Webhook verification challenge token | `reelflow_verify_token_secure_123` |
| `MOCK_META_API` | Offline simulation mode toggle | `true` (dev) / `false` (prod) |

---

## 📜 Meta App Review URLs

The frontend serves the public pages Meta asks for: `/privacy`, `/terms` and `/data-deletion`
(set `VITE_SUPPORT_EMAIL` for the contact address). In the Meta dashboard
(Instagram → API setup with Instagram business login → Business login settings), set:

- Deauthorize callback URL: `https://<backend>/api/meta/deauthorize`
- Data deletion request URL: `https://<backend>/api/meta/data-deletion`

Both verify Meta's `signed_request` with your app secret and delete the account's data.

## 🌐 Meta Webhook Integration (Production)

When deploying to production or testing with a public tunnel (`ngrok` or Cloudflare Tunnel):

1. Expose your backend endpoint: `https://your-domain.com/api/webhooks/instagram`
2. In Meta App Dashboard (`developers.facebook.com`):
   - Go to **Instagram** &gt; **Webhooks**.
   - Set **Callback URL** to `https://your-domain.com/api/webhooks/instagram`.
   - Set **Verify Token** to your configured `META_WEBHOOK_VERIFY_TOKEN`.
   - Subscribe to the `comments`, `messages` and `messaging_postbacks` fields (`messages` delivers the follower-gate button taps).
3. Switch `MOCK_META_API=false` in `backend/.env`.

---

## 🐳 Docker Deployment

To run the complete stack with Docker Compose:

```bash
docker compose up -d --build
```

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8000`

---

## 📄 License

MIT License. Free to self-host and customize.
