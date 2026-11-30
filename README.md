# Work: The Assembly

[![CI](https://github.com/Micares/web-cardgame/actions/workflows/ci.yml/badge.svg)](https://github.com/Micares/web-cardgame/actions/workflows/ci.yml)

**Work: The Assembly** is an online trading card game (TCG) played directly in
the browser, with nothing to install. Inspired by games like *Hearthstone* and
*Magic: The Gathering Arena*, it lets 2 to 4 players build their own decks and
face each other in real time, through ranked matchmaking or private rooms
joined with a code.

What the project focuses on:

- **Real time** — every action is pushed to all players over WebSocket, and
  each match runs in its own server-side loop so simultaneous actions can't
  corrupt the game.
- **No cheating** — the server is the only authority on the rules: it checks
  every move and never sends a player their opponents' hands or deck order.
- **Content without code** — cards and their effects are stored as data, so
  new cards can be added from the admin panel without touching the engine.
- **A 3D board** — matches are rendered with Three.js, in a regular browser tab.

Under the hood, a Go backend serves a REST API and the WebSocket game engine,
and a React/Three.js frontend renders the board.

## Try it

The game is live at **[worktheassembly.com](https://worktheassembly.com/)**:
create an account and start a match right in your browser, nothing to install.

## Stack

- **Backend** — Go, `net/http` (stdlib router), WebSocket via
  [gorilla/websocket](https://github.com/gorilla/websocket), PostgreSQL via
  [sqlc](https://sqlc.dev/), S3-compatible object storage (MinIO locally,
  Cloudflare R2 in production) for card art/avatars, JWT auth, transactional
  email via [Resend](https://resend.com).
- **Frontend** — React + Vite, [react-three-fiber](https://docs.pmnd.rs/react-three-fiber)
  / Three.js for the 3D board, Tailwind CSS.

## Project layout

```
backend/           Go module
  cmd/server/       entrypoint
  internal/         handlers, game engine, websocket hub, repository, services, middleware
  database/         migrations, sqlc queries, generated code
  tests/            game engine + service unit tests

frontend/           Vite/React app
  src/pages/         top-level screens (auth/, lobby/, game/, legal/)
  src/components/    grouped by where they're used: auth/, lobby/, game/ (2D overlays + game3d/
                     board), drawer/, shared/; card rendering + layout/targeting (blueprint/)
  src/assets/        images (cards/, parallax/) and audio/
  src/api/           REST client

docs/               TFE report and diagrams
docker-compose.yaml Local Postgres + MinIO
```

## Getting started

### Prerequisites

- Go 1.25+
- Node 20+
- Docker (for local Postgres + MinIO)
- [golang-migrate](https://github.com/golang-migrate/migrate) and
  [sqlc](https://sqlc.dev/) CLIs, if you're changing the database schema

### 1. Local infrastructure

```bash
docker compose up -d
```

Starts Postgres and a MinIO instance (S3-compatible, stands in for
Cloudflare R2 in production) using the credentials in the root `.env`.

### 2. Backend

Create `backend/.env` (see [Environment variables](#environment-variables)
below), then:

```bash
cd backend
migrate -database "postgres://<user>:<password>@localhost:5432/<db>?sslmode=disable" \
  -path database/migrations up
go run ./cmd/server
```

The server listens on `APP_PORT` (default `8080`).

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

Vite's dev server proxies API/WebSocket calls to `http://localhost:8080`
(see `frontend/vite.config.js`).

## Environment variables

`backend/.env` (never committed):

| Variable | Purpose |
| --- | --- |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Postgres connection (or set `DATABASE_URL` instead) |
| `APP_PORT` | HTTP port (default `8080`) |
| `JWT_SECRET` | Signs auth tokens |
| `FRONTEND_ORIGIN` | Allowed CORS/WS origin(s), comma-separated; also used to build email links |
| `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET`, `S3_USE_SSL`, `S3_PUBLIC_URL` | Card art / avatar storage (MinIO locally, R2 in prod) |
| `RESEND_API_KEY`, `EMAIL_FROM` | Verification/password-reset emails (falls back to Resend's sandbox sender if unset) |
| `ADMIN_USER_IDS` | Comma-separated user IDs with admin rights, in addition to the `role` column |

## Database

Schema changes go through [golang-migrate](https://github.com/golang-migrate/migrate)
migrations in `backend/database/migrations/`, and queries are written in
`backend/database/queries/*.sql` then compiled to Go with:

```bash
cd backend
sqlc generate
```

Never hand-edit `backend/database/generated/`.

## Testing

```bash
# Backend — unit tests for the game engine and services (no DB needed)
cd backend && go test ./...

# Frontend — lint
cd frontend && npm run lint
```

## CI

GitHub Actions (`.github/workflows/ci.yml`) runs on every push and pull
request:

- **Backend** — `gofmt` check, `go vet`, `go build`, `go test -race -cover`
- **Frontend** — `eslint`, `vite build`
