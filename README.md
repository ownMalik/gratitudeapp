# ✨ Gratitude Universe

A complete, production-style gratitude app: a **live collective gratitude wall**, a **private gratitude journal with streaks**, **accounts & profiles**, and **real-time insights**.

![stack](https://img.shields.io/badge/stack-React%20%C2%B7%20Vite%20%C2%B7%20Express%20%C2%B7%20MongoDB-8b5cf6)

## Features

### 🧱 Gratitude Wall
- Post gratitudes with a name (or anonymously as a guest — no account required)
- Choose an emotional **aura** (Joy · Love · Peace · Wonder) that tints every card
- 💖 **Reactions** and 💬 **threaded comments**, stored for real
- ✏️ **Edit / 🗑️ delete your own messages** (ownership enforced server-side)
- 🔍 Live **search**, aura **filters**, and **sort** (Latest · Most loved · Oldest)
- 📄 **Pagination** with "load more", auto-refresh while you're at the top
- 🔗 Shareable links, char counter, rotating gratitude **prompts**, sparkle celebration

### 📔 Private Journal (accounts)
- One entry per day with a **mood** (😞 → 😄)
- 🔥 **Streaks** — current streak, longest streak, 12-week activity heatmap
- Month browsing, inline edit/delete, and **export to Markdown or JSON**
- Visible only to you — enforced by JWT auth

### 📊 Insights
- Total messages, reactions, replies, and registered souls
- Aura **donut chart**, 7-day **trend bars**, and a **most-loved** leaderboard

### 👤 Accounts & profiles
- Register / log in (bcrypt-hashed passwords, 30-day JWT sessions)
- Profile page with avatar, bio, stats, and all of your messages
- Demo account: `demo@gratitude.app` / `gratitude123`

### 🎨 Product polish
- **Dark / light theme** (persisted), responsive from mobile to desktop
- Toast notifications, modals with confirmations, skeleton loaders, empty states
- Rate limiting, input validation, health endpoint with DB status
- Graceful **file-store fallback**: runs with zero configuration, switches to
  MongoDB automatically when `MONGO_URI` is set

## Quick start

```bash
npm install
npm install --prefix frontend
npm run dev        # API on :5000 + web app on :5173
```

Open **http://localhost:5173**.

| Script | What it does |
| --- | --- |
| `npm run dev` | Run API + frontend together (recommended) |
| `npm run server` | API only |
| `npm run client` | Frontend only |
| `npm test` | Render smoke test over every route |
| `npm run build` | Production build of the frontend |
| `npm start` | Run the API in production mode |

## Configuration

Copy `.env.example` to `.env` — everything has a working default:

```bash
PORT=5000                     # API port
MONGO_URI=...                 # optional; falls back to server/data/db.json
JWT_SECRET=...                # optional in dev; set it in production
```

Data without MongoDB is stored in `server/data/db.json` (git-ignored) and the
wall is seeded with friendly demo content on first run.

## API

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | – | Server + database status |
| GET | `/api/stats` | – | Global stats, 7-day trend, top messages |
| GET | `/api/prompts/daily` | – | Daily gratitude prompt |
| POST | `/api/auth/register` | – | Create account → `{ token, user }` |
| POST | `/api/auth/login` | – | Log in → `{ token, user }` |
| GET/PUT | `/api/auth/me` | ✔ | Profile + stats / update bio & avatar |
| GET | `/api/messages?search=&aura=&sort=&page=` | – | Wall feed (paginated) |
| POST | `/api/messages` | identity | Post a message |
| PUT/DELETE | `/api/messages/:id` | owner | Edit / delete |
| POST | `/api/messages/:id/like` | identity | Toggle reaction |
| GET/POST | `/api/messages/:id/comments` | – / identity | Read / add comments |
| DELETE | `/api/comments/:id` | owner | Delete comment |
| GET/POST | `/api/journal` | ✔ | List / upsert entry |
| PUT/DELETE | `/api/journal/:id` | owner | Edit / delete entry |
| GET | `/api/journal/stats` | ✔ | Streaks, mood average, 84-day calendar |
| GET | `/api/journal/export?format=md\|json` | ✔ | Download journal |
| GET | `/api/users/:username` | – | Public profile + messages |

**Identity:** requests may carry `Authorization: Bearer <token>` (members) and/or
`x-guest-id: <uuid>` (stable anonymous id) — either one grants ownership of what
it creates.

## Project structure

```
server.js                 # bootstrap: store selection, seeding, listen
server/
  app.js                  # Express app & all routes
  auth.js                 # JWT, bcrypt, identity, rate limiting
  store.js                # data layer: MongoStore ⇄ FileStore
frontend/src/
  components/             # navbar, cards, composer, charts, modals…
  pages/                  # wall, insights, journal, profile, auth, 404
  context/                # auth, theme, toast providers
  lib/                    # axios client, constants, helpers
```
