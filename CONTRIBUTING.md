# Contributing

Thanks for your interest in Bingonline. Issues and pull requests are welcome.

## Setup

1. Use Node.js 22 (`nvm use` reads `.nvmrc`).
2. In `bingo-backend/` and `bingo-frontend/`: `cp .env.example .env`, then `npm ci`.
3. Run `npm run dev` in both folders. See the [README](README.md#run-it-locally).

Never commit `.env` files or secrets. New configuration goes into `.env.example` with a
placeholder value.

## Workflow

- Branch from `main`: `feat/…`, `fix/…`, `chore/…`, `docs/…`.
- Keep commits small and use [Conventional Commits](https://www.conventionalcommits.org/)
  (`feat:`, `fix:`, `test:`, `docs:`, `refactor:`, `chore:`, `ci:`, `style:`).
- Before opening a PR, run in **both** apps:

  ```bash
  npm run lint && npm run format:check && npm test && npm run build
  ```

  and `npm run typecheck` in the backend.

- Fill in the pull request template. CI must be green.

## Ground rules

- Game rules are described in [docs/README.es.md](docs/README.es.md); don't change them in a
  refactor. Bingo claims are always validated on the server.
- Write code, comments and commits in English; text shown to players stays in Spanish.
- New backend files are TypeScript. Tests never touch a real database (SQLite in memory).
- Don't change the database schema without discussing it in an issue first.

More detail for humans and coding agents: [AGENTS.md](AGENTS.md).
