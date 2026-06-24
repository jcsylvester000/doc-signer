import { MemoryRepo } from "./db/memory-repo";
import { DrizzleRepo } from "./db/drizzle-repo";
import type { Repo } from "./db/repo";

/**
 * Data access. Backed by Neon Postgres (Drizzle) when DATABASE_URL is set,
 * otherwise an in-memory store persisted to ./.data/db.json for local dev.
 * Every call is async; only this file decides which backend is used.
 */
const g = globalThis as unknown as { __docsigner_repo?: Repo };

function pick(): Repo {
  return process.env.DATABASE_URL ? new DrizzleRepo() : new MemoryRepo();
}

export const store: Repo = g.__docsigner_repo ?? (g.__docsigner_repo = pick());

// Idempotent demo seed (no-op once a user exists).
store.ensureSeed().catch((e) => console.warn("[store] seed skipped:", e?.message ?? e));

export const usingPostgres = !!process.env.DATABASE_URL;
