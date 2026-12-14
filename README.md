# Bingonline

[![CI](https://github.com/imJOS3/BINGO-2/actions/workflows/ci.yml/badge.svg)](https://github.com/imJOS3/BINGO-2/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
![Node 22](https://img.shields.io/badge/node-22-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/backend-TypeScript-3178C6?logo=typescript&logoColor=white)
![Preact](https://img.shields.io/badge/frontend-Preact-673AB8?logo=preact&logoColor=white)
![Socket.IO](https://img.shields.io/badge/realtime-Socket.IO-010101?logo=socket.io&logoColor=white)

**Real-time multiplayer bingo in the browser.** Create or join a table, get a 5×5 card, and race
other players while the server draws a ball every 5 seconds. The server owns the clock and checks
every bingo claim, so nobody can cheat from the client. No real money involved.

**[Play the live demo](https://bingo-2-ten.vercel.app)** ·
[API docs (Swagger)](https://bingo-backend-shwj.onrender.com/api/docs) ·
[Live stats](https://bingo-backend-shwj.onrender.com/api/stats) ·
[Documentación en español](docs/README.es.md)

> The backend runs on Render's free plan and sleeps when idle. The first visit can take up to
> ~1 minute; the app shows a wake-up screen and retries on its own.

![A round in progress: balls drop on the right and the player marks the card](docs/media/gameplay.gif)

## Features

- **Live tables** for many players: public or private (join key), searchable by name or 6-character room code.
- **Server-authoritative game**: balls are drawn on the server, bingo claims are validated against
  the balls actually called, and the round clock lives on the server.
- **9 win patterns**: full card, both diagonals, any column B–O, or a custom 5×5 pattern drawn by the host.
- **"Bingo or nothing"**: in the last 60 seconds a false claim eliminates you.
- **Consolation raffle** when time runs out: one ticket plus one per valid mark, shown as a roulette.
- **Queue for late joiners**: players who arrive mid-round wait as spectators and play the next round.
- **Presence and chat** per table (online / away / gone), plus toast notifications.
- **Guest, email or Google sign-in** with JWT on every write and on the socket handshake.
- **Sound effects** (Web Audio, no assets) with a persistent mute toggle.
- **Mobile-first UI** with a cold-start "waking up the server" screen.

## Screenshots

| Home                                        | Table list                                   | Game                                                 |
| ------------------------------------------- | -------------------------------------------- | ---------------------------------------------------- |
| ![Home: guest sign-in](docs/media/home.png) | ![Live tables to join](docs/media/lobby.png) | ![Card, clock and called balls](docs/media/game.png) |

| Bingo validated by the server           | Consolation raffle when time runs out                        |
| --------------------------------------- | ------------------------------------------------------------ |
| ![Winner screen](docs/media/winner.png) | ![Roulette weighted by valid marks](docs/media/roulette.png) |

**On mobile**

<p>
  <img src="docs/media/mobile-waiting-room.png" alt="Waiting room on mobile" width="190">
  <img src="docs/media/mobile-game.png" alt="Game on mobile" width="190">
  <img src="docs/media/mobile-roulette.png" alt="Consolation roulette on mobile" width="190">
  <img src="docs/media/mobile-winner.png" alt="Winner on mobile" width="190">
</p>

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["Preact + Zustand<br/>(Vercel)"]
  end
  subgraph Render["Node.js server (Render)"]
    REST["Express REST API<br/>/api/*"]
    WS["Socket.IO<br/>rooms per table"]
    SVC["Game services<br/>ballCaller · roundTimer<br/>presence · playerRoster"]
  end
  DB[("MySQL-compatible<br/>(TiDB Cloud, TLS)")]

  UI -- "HTTPS + JWT" --> REST
  UI <-- "WebSocket + JWT" --> WS
  REST --> SVC
  SVC -- "numberCalled, gameWon,<br/>roundRaffle…" --> WS
  REST --> DB
  SVC --> DB
```

- **One process** serves REST and WebSockets. It boots even if the database is down, retries the
  connection in the background, and resumes ball callers and round timers of tables in progress.
- **Timers and presence are in memory**; the database stores users, tables, cards, marks and
  called balls (unique per table).
- The client mirrors the server's win check only to show hints; a parity test keeps both in sync.

## Tech stack

| Layer    | Tools                                                                         |
| -------- | ----------------------------------------------------------------------------- |
| Frontend | Preact 10, Vite 5, Tailwind CSS 3, Zustand, framer-motion, socket.io-client   |
| Backend  | Node.js 22, Express 4, Socket.IO 4, Sequelize 6, TypeScript (incremental)     |
| Data     | MySQL-compatible TiDB Cloud, SQLite in-memory for tests                       |
| Security | JWT, bcrypt, Google Identity Services, helmet, express-rate-limit, zod        |
| Quality  | Vitest, Supertest, ESLint 9 (flat), Prettier, GitHub Actions                  |
| Hosting  | Vercel (web + Web Analytics), Render (API), cron-job.org (optional keep-warm) |

## Run it locally

You need **Node.js 22** and a **MySQL-compatible** database: a local MySQL or a free
[TiDB Cloud](https://tidbcloud.com) cluster.

```bash
git clone https://github.com/imJOS3/BINGO-2.git && cd BINGO-2
# Terminal 1, from the repo root: the API (edit .env: DB_* and JWT_SECRET)
cd bingo-backend && cp .env.example .env && npm ci && npm run dev
# Terminal 2, from the repo root: the web app
cd bingo-frontend && cp .env.example .env && npm ci && npm run dev
```

Open <http://localhost:5173>. The API runs on <http://localhost:3000> and Swagger on
<http://localhost:3000/api/docs>. Production build: `npm run build` in each app, then
`npm start` in the backend.

## Tests and quality

| Command                 | Backend (`bingo-backend`)                 | Frontend (`bingo-frontend`) |
| ----------------------- | ----------------------------------------- | --------------------------- |
| `npm test`              | 148 tests: unit + Supertest + Socket.IO   | 67 tests                    |
| `npm run test:coverage` | game logic (`utils/`) ~98 % lines         | `src/utils` ~99 % lines     |
| `npm run lint`          | ESLint + typescript-eslint                | ESLint (Preact/hooks rules) |
| `npm run typecheck`     | `tsc` (strict, `checkJs` for the JS left) | —                           |

Backend tests run on an in-memory SQLite database, so they never touch MySQL. They cover win
patterns, card generation, room codes, raffle tickets, auth, authorization (no impersonation via
`user_id` in the body), rate limits, validation, the full round lifecycle and socket identity.
CI runs lint, format check, typecheck, tests with coverage and build for both apps on every PR.

## API at a glance

All routes live under `/api`. Writes require `Authorization: Bearer <token>`; the acting user
always comes from the token. Full reference in [Swagger](https://bingo-backend-shwj.onrender.com/api/docs).

| Endpoint                        | Purpose                                     |
| ------------------------------- | ------------------------------------------- |
| `POST /auth/guest`, `/login`, … | Get a JWT                                   |
| `GET /game`, `POST /game`       | List and create tables                      |
| `POST /games/:id/start`         | Start a round (ball caller + clock)         |
| `POST /games/:id/claim-win`     | Claim bingo (validated on the server)       |
| `GET /health`                   | Liveness, no database query                 |
| `GET /stats`                    | Anonymous aggregate counts, cached for 60 s |

## Deployment

| Piece    | Where                             | Settings                                                                                                      |
| -------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Web      | Vercel, root `bingo-frontend`     | Node 24, env `VITE_API_URL`, `VITE_GOOGLE_CLIENT_ID`                                                          |
| API      | Render, root `bingo-backend`      | Build `npm ci --include=dev && npm run build`, start `npm start`, env `DB_*`, `JWT_SECRET`, `ALLOWED_ORIGINS` |
| Database | TiDB Cloud, same region as Render | Port 4000, TLS (`DB_SSL=true`), only Render's outbound IPs allowed                                            |

Step-by-step notes (Spanish) are in [docs/README.es.md](docs/README.es.md#despliegue).

## Roadmap

- [x] Server-side auth on every write and socket, rate limits and input validation
- [x] Automated tests, CI and incremental TypeScript in the backend
- [x] Sounds, public stats and cookieless analytics
- [x] Database moved from Aiven (free MySQL retired) to TiDB Cloud, data included
- [ ] Play against bots (2–4 server-side players) to try the game alone
- [ ] Player profiles and ranking
- [ ] Per-round history table for exact public stats
- [ ] Custom domain
- [ ] Upgrade to Vite 6+ (clears dev-only audit warnings)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Coding agents should read [AGENTS.md](AGENTS.md).

## License

[MIT](LICENSE) © Jose Benjumea
