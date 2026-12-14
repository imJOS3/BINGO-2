# Backend notes for agents

See the root `AGENTS.md` first.

## Boot sequence (`index.js`)

The HTTP server (REST + Socket.IO) starts listening **before** MySQL connects, so the
frontend never sees connection-refused errors. `initDatabase()` then runs: cleanup of soft
duplicates → `sync()` → additive `ALTER TABLE … ADD COLUMN` guards → seed game modes →
resume ball callers and round timers for `in_progress` tables → close abandoned tables →
presence sweep. If MySQL is down it retries in the background with backoff.

## Services (in-memory state, one process)

| Service           | Responsibility                                                                |
| ----------------- | ----------------------------------------------------------------------------- |
| `ballCaller.js`   | First ball ~2 s after start, then one every 5 s; emits `numberCalled`.        |
| `roundTimer.js`   | Schedules round end; last 60 s = "Bingo o nada"; runs the consolation raffle. |
| `presence.js`     | Online / away / gone per socket; drops waiting-room seats after 20 s offline. |
| `playerRoster.js` | Leave table, promote the spectator queue, close empty tables.                 |
| `authServices.js` | JWT signing, bcrypt, Google ID tokens, guest accounts.                        |

Timers are keyed by game id in `Map`s; always cancel before rescheduling.

## Socket.IO

- Identity: clients send their JWT in the handshake (`auth.token`); `realtime.js` stores it in
  `socket.data.user`. Anonymous sockets only receive broadcasts. Never trust ids, nicknames or
  host flags from event payloads.

- Rooms: `game:{id}` (chat and presence). Most game events are broadcast with `io.emit`
  and filtered by `gameId` on the client — so **every payload is public**: serialize games
  with `toClientGame()` and users with `{ id, nickname }` only.
- Client → server: `joinGameChat`, `presenceJoin`, `presenceAway`, `presenceBack`,
  `chatMessage`.
- Server → client: `numberCalled`, `gameCreated`, `gameUpdated`, `gameStarted`,
  `gameRestarted`, `gameWon`, `gameClosed`, `roundRaffle`, `playerEliminated`,
  `playerJoined`, `playerLeft`, `spectatorsPromoted`, `playerPresence`, `chatMessage`,
  `chatHistory`.

## Security middleware

`middleware/security.js` (helmet + per-IP rate limits, created per app),
`middleware/authMiddleware.js` (`requireAuth`, `requireSelf`, `optionalAuth`),
`middleware/validate.js` + `validation/schemas.js` (zod, consistent 400 shape).

## Database

`database/schema.sql` is the canonical schema. Writes that must be consistent (claim win,
raffle, join) use `db.transaction` with row locks — keep it that way.
