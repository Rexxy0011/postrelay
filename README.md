# PostRelay

Social media scheduling, multi-channel publishing, and AI drafting workspace built with React, TypeScript, Vite, and Express.

## Features

- **Audience Pre-Flight Focus Group:** Evaluates a draft against four reader personas (Skeptical Founder, Busy Scroller, Target Buyer, Industry Peer), scores hook strength, scroll-stop, clarity, and reply potential, flags weak lines, and applies a rewrite with live before/after re-scoring.
- **Multi-Channel Publishing & Queue:** Draft, schedule, and publish to X/Twitter, LinkedIn, Instagram, and Facebook via Zernio OAuth or direct channel tokens, backed by BullMQ + Upstash Redis with automatic retry fallback.
- **1-to-Many Platform Remix:** Turns one rough note into separate platform-native drafts tailored to each channel.
- **Calendar Gap Autopilot & Evergreen Relay:** Detects open days in the upcoming calendar, drafts fill-in posts from your saved Brand Voice DNA and Topic Bank, and optionally refreshes and re-queues evergreen posts on an interval.
- **Auto-Engage Rules:** Keyword-based reply rules for comments, mentions, and DMs with live reply previews.
- **Ideas Board & Analytics:** Kanban board for capturing and moving ideas into Compose, plus Recharts publishing velocity, channel breakdown, and delivery reliability metrics.
- **Authentication & Billing:** Firebase Authentication (Email/Password and Google sign-in), plus Stripe card and Cryptomus crypto (USDT, BTC, ETH, SOL) plan upgrades with invoice history.

## Stack

- **Client (`client/`):** React 19, TypeScript, Vite 8, React Router 7, Tailwind CSS v4, Recharts, Firebase Auth
- **Server (`server/`):** Node.js 22, Express 5, TypeScript, SQLite (`better-sqlite3`), BullMQ + ioredis, `@google/genai`, Stripe, `@vercel/blob` / Cloudflare R2
- **Deployment:** Configured for a single Vercel project via `vercel.json` (Vercel Services)

## Project Layout

```text
postrelay/
├── vercel.json            # Multi-service Vercel routing (client + server)
├── package.json           # Root dev, build, lint, and typecheck scripts
├── client/
│   ├── public/            # Static logos, avatars, and sample images
│   └── src/
│       ├── components/    # ui/, home/, and dashboard/ components
│       ├── config/        # Firebase, Web3Forms, and platform definitions
│       ├── context/       # Auth state provider
│       ├── layouts/       # Dashboard shell and sticky sidebar
│       ├── pages/         # home/ and dashboard/ route views
│       ├── services/api/  # Fetch wrapper and typed API endpoints
│       ├── styles/        # Tailwind theme tokens and keyframes
│       └── types/         # Shared frontend interfaces
└── server/
    └── src/
        ├── app.ts         # Express app factory
        ├── index.ts       # Runtime entrypoint (Vercel export + local server)
        ├── config/        # Environment and runtime path helpers
        ├── db/            # SQLite schema, migrations, and demo seeder
        ├── middleware/    # JWT auth guard and error handler
        ├── routes/        # Route registry and domain routers
        └── services/      # Gemini AI, Zernio OAuth, BullMQ queue, billing, storage
```

## Local Setup

Requires Node.js 22+.

```bash
# Install dependencies for root, client, and server
npm run install:all

# Copy example env files and add your keys
cp client/.env.example client/.env
cp server/.env.example server/.env

# Start client (http://localhost:5177) and server (http://localhost:4000)
npm run dev
```

### Scripts

```bash
npm run dev          # Run Vite client and Express API together
npm run lint         # Run ESLint across client
npm run typecheck    # Run TypeScript checks across client and server
npm run build        # Production build for client and server
```

## Environment Variables

### Client (`client/.env`)

| Variable | Description |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | Firebase Web SDK API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Auth domain (`<project>.firebaseapp.com`) |
| `VITE_FIREBASE_PROJECT_ID` | Firebase project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase messaging sender ID |
| `VITE_FIREBASE_APP_ID` | Firebase web app ID |
| `VITE_WEB3FORMS_KEY` | Web3Forms access key for the newsletter form |

### Server (`server/.env`)

| Variable | Description |
| --- | --- |
| `PORT` | Local API port (default `4000`) |
| `JWT_SECRET` | Secret used to sign workspace session tokens |
| `PUBLIC_APP_URL` | Frontend origin URL (used for OAuth and billing redirects) |
| `FIREBASE_PROJECT_ID` | Firebase project ID for verifying ID tokens |
| `GEMINI_API_KEY` | Google AI Studio key for drafting, remixing, and Focus Group scoring |
| `GEMINI_MODEL` | Primary text model (default `gemini-4-neon`, auto-falls back on free tier) |
| `GEMINI_IMAGE_MODEL` | Image model for AI Studio visuals |
| `ZERNIO_API_KEY` | Zernio API key for live social OAuth and publishing |
| `PUBLISHER_MODE` | `zernio`, `direct`, or `simulator` |
| `REDIS_URL` | Upstash Redis TLS URL for BullMQ job scheduling |
| `BLOB_READ_WRITE_TOKEN` | Optional Vercel Blob token for persistent media storage |
| `CRON_SECRET` | Optional bearer token protecting `POST /api/cron/publish` |

## Deploying on Vercel

1. Import the repository in Vercel and keep **Root Directory** at the repository root so `vercel.json` is detected.
2. Add the client (`VITE_*`) and server environment variables in **Project Settings > Environment Variables**, setting `PUBLIC_APP_URL` to your deployed domain.
3. Add your Vercel domain under **Firebase Console > Authentication > Settings > Authorized domains** so Google sign-in works in production.
4. Deploy on push to `main`.

> On Vercel serverless functions, local SQLite writes to `/tmp` (ephemeral across cold starts). For durable multi-instance production storage, attach **Vercel Blob** (`BLOB_READ_WRITE_TOKEN`) for uploads and swap SQLite for a managed database such as Neon Postgres or Turso.

## License

MIT. See [LICENSE](LICENSE).
