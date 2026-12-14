import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.{js,ts}"],
    // Isolated test environment: in-memory SQLite, never MySQL.
    env: {
      NODE_ENV: "test",
      DB_DIALECT: "sqlite",
      DB_STORAGE: ":memory:",
      JWT_SECRET: "test-secret",
      ALLOWED_ORIGINS: "http://localhost:5173",
    },
    fileParallelism: false,
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      include: ["utils/**", "services/**", "controller/**", "middleware/**"],
      thresholds: {
        // Pure game logic must stay well covered.
        "utils/**": { statements: 90, branches: 80, functions: 90, lines: 90 },
        "services/{ballCaller,roundTimer}.{js,ts}": { statements: 70, lines: 70 },
      },
    },
  },
});
