import { defineConfig } from "vitest/config";

// The database tests share one database and set role passwords in their setup, which
// Postgres refuses to do from two connections at once, so the files run one at a time.
export default defineConfig({ test: { fileParallelism: false } });
