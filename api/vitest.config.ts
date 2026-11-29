import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globalSetup: ["tests/globalSetup.ts"],
    fileParallelism: false, // tests share one DB + Redis
    testTimeout: 20_000,
    hookTimeout: 20_000,
    env: {
      NODE_ENV: "test",
      AUTH_SECRET: "test-secret-test-secret-test-secret-32",
      TEST_DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgres://worksphere:worksphere_dev@localhost:5433/worksphere_test",
      REDIS_URL: process.env.TEST_REDIS_URL ?? "redis://localhost:6379/1",
    },
  },
});

