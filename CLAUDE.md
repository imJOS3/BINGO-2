@AGENTS.md

## Claude-specific notes

- To check that the backend boots without touching the real database, start it with an
  unreachable DB host in the process environment (dotenv never overrides existing vars),
  e.g. `DB_HOST=127.0.0.1 DB_PORT=1 npm run dev`, then hit `GET /api/health`.
