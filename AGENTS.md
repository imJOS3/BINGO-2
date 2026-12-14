# AGENTS.md

Guidance for coding agents (and humans) working in this repository.

## Project

Bingonline is a real-time multiplayer bingo game (no real money). Players join a table
(room), get a 5×5 card, balls are drawn by the server every 5 s, and the server validates
every bingo claim. If nobody wins before the round clock ends, a consolation raffle picks
a winner. The Spanish `docs/README.es.md` / `README.md` is the source of truth for game rules.

```
bingo-backend/    Node.js (ESM) + Express 4 + Socket.IO 4 + Sequelize 6 + MySQL — deployed on Render
  controller/     REST handlers (thin: parse request, call services/models, respond)
  routes/         Express router (all routes under /api)
  services/       Stateful game logic: ballCaller, roundTimer, presence, playerRoster, authServices
  model/          Sequelize models
  utils/          Pure helpers (win patterns, card generator, room codes, public game shape)
  database/       Connection, schema.sql, seeds, one-off migration scripts
  docs/openapi.js Swagger spec served at /api/docs
bingo-frontend/   Preact 10 + Vite 5 + Tailwind 3 + Zustand + socket.io-client — deployed on Vercel
  src/routes/     Pages (home, lobby, search, waiting room, playing)
  src/components/ UI components
  src/utils/      Pure helpers (bingoWin, socket client)
  store/          Zustand stores (auth, game, called numbers, players, chat, presence)
```

## Commands

Use Node 22 (`.nvmrc`). Run each command inside the app folder.

| Task    | Backend (`bingo-backend`) | Frontend (`bingo-frontend`) |
| ------- | ------------------------- | --------------------------- |
| Install | `npm ci`                  | `npm ci`                    |
| Dev     | `npm run dev` (port 3000) | `npm run dev` (port 5173)   |
| Build   | —                         | `npm run build`             |

Copy `.env.example` to `.env` in each app before running locally.

## Code conventions

- ES modules everywhere (`import`/`export`, explicit `.js` extensions in backend imports).
- Backend layering: `routes` → `controller` → `services` / `model`. Put pure, testable logic
  in `utils/`; anything that holds timers, sockets or in-memory state goes in `services/`.
- Emit socket events from controllers/services through `getIO()` (`socket.js`).
- Code, comments, commit messages and technical docs in **English**. User-facing game text
  (UI strings, API error messages shown to players) stays in **Spanish**.
- Keep functions small; prefer early returns; no new dependencies without a reason.

## Domain rules that must not break

- **Bingo is validated on the server** against the balls actually called
  (`utils/bingoCard/winPattern.js`), never against what the client says. The client check
  (`src/utils/bingoWin.js`) is only for UI hints.
- **The server owns the clock**: round end = `started_at + game_time` minutes
  (`services/roundTimer.js`). The last 60 s are "Bingo o nada": a false claim eliminates.
- Consolation raffle tickets = 1 + valid marks (marks on called numbers); eliminated = 0.
- One `user_games` row per user and table; one `bingo_cards` row per user and table.
- Called balls are unique per table (`game_id` + `number_called`), range 1–75.
- Card columns: B 1–15, I 16–30, N 31–45 (center FREE), G 46–60, O 61–75.
- Win modes 1–9 (full card, two diagonals, columns B–O, custom 5×5 pattern).
- Timers and presence live in memory and are resumed on boot; do not assume a single request
  owns them.

## Security rules

- Never read, print, modify or commit `.env` files or secrets. New variables go into
  `.env.example` with a placeholder value.
- Never run migrations, `sync({ alter: true })` or scripts in `database/` against the
  production database. Do not change the DB schema without explicit approval.
- Never send `join_key` (except to the table host) or password hashes to clients — REST or
  sockets. Serialize games with `toClientGame()` (`utils/gamePublic.js`).

## Git workflow

- Branch from `main` (`feat/…`, `fix/…`, `chore/…`); never push directly to `main`.
- Small, atomic commits using Conventional Commits (`feat:`, `fix:`, `chore:`, `test:`,
  `docs:`, `ci:`, `refactor:`, `style:`).
- Open a PR using `.github/pull_request_template.md` and fill in its checklist.

## Definition of done

Install, lint, tests and build pass in **both** apps, the backend boots (`npm run dev`), and
docs/`.env.example` are updated when behavior or configuration changes.
