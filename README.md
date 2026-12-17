# PulseWatch - uptime and incident monitor (MERN)

PulseWatch checks your websites and APIs on a schedule, records every response, and opens an **incident** when a service stays down. It shows live status, response-time charts and uptime percentages in one dashboard.

**Problem it solves:** small teams often find out a service is down from their users. PulseWatch gives them a lightweight way to detect outages, see how long they lasted, and check response-time trends.

## Screenshots

![Dashboard](docs/dashboard.png)
![Monitor detail](docs/detail.png)
![CSV export](docs/csv.png)
![Failed download alert](docs/alert.png)

## Features

- Register / log in (JWT, bcrypt-hashed passwords)
- Add, edit, pause/resume and delete monitors (URL, GET/HEAD, frequency 30 s - 10 min, optional expected status code)
- Background scheduler runs checks automatically; **Check now** button for on-demand checks
- A monitor goes **down only after 2 consecutive failures** (avoids false alarms from one dropped request)
- Incidents are opened when a monitor goes down and closed (with duration) when it recovers
- Dashboard: live headline status, 24 h uptime, average response time, search, status filters, pagination
- Per-monitor page: heartbeat strip (bar colour = up/down, bar height = response time), response-time chart, incident history
- Export a monitor's last 100 checks as a CSV file
- Check history auto-expires after 7 days (MongoDB TTL index)

## Tech stack

MongoDB + Mongoose, Express.js, React 18 (Vite), Node.js 18+. Also: JWT, bcryptjs, zod (validation), helmet, express-rate-limit, axios, react-router, recharts, Jest + Supertest.

## Architecture

```
React (Vite)  --axios /api-->  Express REST API  --Mongoose-->  MongoDB
                                  |   ^
                                  v   |
                    Scheduler (every 5 s) -> Checker (fetch) -> Check / Incident / Monitor
```

```
pulsewatch/
  client/src/   components/ pages/ context/ services/ utils/
  server/src/   config/ controllers/ middleware/ models/ routes/ services/ utils/ validators/
  server/tests/ auth, monitors (CRUD, CSV export, ownership, SSRF), checker (outage -> incident -> recovery, scheduler)
```

Collections: `users`, `monitors` (config + live state), `checks` (history, TTL 7 days), `incidents`.

Design decisions worth knowing:
- **Scheduler "claims" a monitor atomically** (`updateOne` guarded by the old `nextCheckAt`) before checking it, so overlapping ticks never check the same monitor twice.
- **SSRF protection:** monitors that resolve to private/internal IPs (e.g. `127.0.0.1`, `169.254.169.254`) are rejected, re-checked on every probe, and redirects are never followed. Set `ALLOW_PRIVATE_TARGETS=true` only for local demos.
- All validation happens in one place (zod schemas + `validate` middleware); all errors leave through one error handler as `{ message, details? }`.
- Every monitor query is scoped by `owner`, so one user can never read or change another user's data.

## Setup

Requirements: Node.js 18+, and MongoDB (local install **or** a free MongoDB Atlas connection string).

```bash
# 1. Backend
cd server
npm install
cp .env.example .env        # then edit MONGO_URI and JWT_SECRET
npm run dev                 # API on http://localhost:5000

# 2. Frontend (new terminal)
cd client
npm install
npm run dev                 # app on http://localhost:5173
```

On Windows PowerShell use `copy .env.example .env` instead of `cp`.

Optional demo data: `cd server && npm run seed` -> login `demo@pulsewatch.dev` / `Demo@1234`.

To demo an outage locally, set `ALLOW_PRIVATE_TARGETS=true` in `server/.env`, run any small local server (for example `npx http-server -p 8080`), add it as a monitor, then stop it.

## Tests

```bash
cd server
npm test                                  # uses an in-memory MongoDB (downloads a binary on first run)
MONGO_URI_TEST=mongodb://127.0.0.1:27017/pw_test npm test   # or use your own MongoDB
```

22 tests cover: registration/login/validation, route protection, monitor CRUD, CSV export (row limit, ordering, ownership), search/filter/pagination, ownership isolation, malformed ids, SSRF guard, healthy/failing/timeout checks, the 2-failure rule, incident open/close, and scheduler claiming.

## API

All `/monitors` and `/dashboard` routes need `Authorization: Bearer <token>`.

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | Create account / log in -> `{ token, user }` |
| GET | `/api/auth/me` | Current user |
| GET | `/api/monitors?q=&status=&page=&limit=` | List (search, filter, paginate) with recent checks |
| POST | `/api/monitors` | Create |
| GET | `/api/monitors/:id` | Detail + 24 h stats + checks + incidents |
| PUT | `/api/monitors/:id` | Partial update |
| PATCH | `/api/monitors/:id/pause` | `{ "isPaused": true|false }` |
| POST | `/api/monitors/:id/check` | Run a check now |
| GET | `/api/monitors/:id/export` | Download the last 100 checks as CSV (owner only) |
| DELETE | `/api/monitors/:id` | Delete monitor, its checks and incidents |
| GET | `/api/dashboard/summary` | Counts by status, 24 h uptime (MongoDB aggregation), recent incidents |

## Deployment (optional)

API on Render/Railway (set the env vars from `.env.example`, `CLIENT_URL` = your frontend URL), database on MongoDB Atlas, frontend on Vercel/Netlify with `VITE_API_URL=https://<your-api>/api`.

## Known limitations

- The scheduler runs inside the API process, so run **one** API instance (a queue such as BullMQ would be needed to scale out).
- HTTP(S) checks only (no TCP/ping/keyword checks); no email/Slack alerts yet.
- Response time is measured from the server's location, not from several regions.
- Tokens are kept in `localStorage` (simple, but an httpOnly cookie would be safer in production).
- The dashboard polls every 15 s instead of using WebSockets.

---

## AI development experience (Code0)

The initial codebase was AI-assisted. I reviewed, tested and extended it using Code0, as documented below. This table lists only what I actually did.

| # | Task | What I asked Code0 | How it helped | What I verified myself | Outcome |
|---|---|---|---|---|---|
| 1 | Application understanding | Explain the architecture, how the scheduler claims due monitors, how a failed check becomes "down", and how incidents open and close | Read the code and explained the flow with file references | Read `scheduler.js` and `checker.js` and checked each point against the code | Understood the claim logic, the 2-failure rule and the incident lifecycle |
| 2 | API creation | Add `GET /api/monitors/:id/export` (CSV, last 100 checks, owner-only) with a Jest test | Added the route, controller and test using the existing auth, ownership and `asyncHandler` patterns | Read the ownership check, ran `npm test` (22 passed), tried the endpoint without a token and as another user | Endpoint works and is tested |
| 3 | Component development | Add a "Download CSV" button to the monitor page | Added the button, the blob download and an error alert | Downloaded the file in the browser and checked its columns and rows | Download works |
| 4 | Debugging | Why did a stopped service stay "up" after one failed check, and why did my CSV have 53 rows, not 100? | Traced the first to `FAILURE_THRESHOLD=2` in `checker.js`, and checked the export query, TTL index and record counts for the second | Reproduced the outage with a stopped local server and matched the 28m 43s incident to the http-server log; re-downloaded the CSV later (53, then 87 rows) | Both were expected behaviour, not bugs |
| 5 | Refactoring | A failed CSV export only shows "Something went wrong". Explain why and fix it | Explained that the blob response body hides the server's JSON message, and changed the export error handling to read it | Read the diff; `npm run build` and `npm test` pass | Export errors now surface the server's message |