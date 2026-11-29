// Small persistent store for AI-SeedIndia.
// The project already keeps its canonical data as JSON in /data. This module
// adds a writable runtime database in the same style so the prototype has
// persistence without a native SQLite build step. The public API is deliberately
// small (read/write) so it can be swapped for SQLite/Postgres later.
import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(here, "..", "..", "data");
const RUNTIME_DIR = path.join(DATA_DIR, "runtime");
const DB_FILE = path.join(RUNTIME_DIR, "db.json");

const EMPTY = {
  users: [],
  sessions: [],
  farms: [],
  cropPlans: [],
  wasteAnalyses: [],
  wasteRecords: [],
  notifications: [],
  voiceHistory: [],
  passwordRequests: [],
};

let cache = null;
let writeChain = Promise.resolve();

async function ensureDir() {
  if (!existsSync(RUNTIME_DIR)) await mkdir(RUNTIME_DIR, { recursive: true });
}

export async function readDb() {
  if (cache) return cache;
  if (!existsSync(DB_FILE)) {
    cache = structuredClone(EMPTY);
    return cache;
  }
  try {
    const parsed = JSON.parse(await readFile(DB_FILE, "utf8"));
    cache = { ...structuredClone(EMPTY), ...parsed };
  } catch {
    // A corrupt runtime file must not take the API down.
    cache = structuredClone(EMPTY);
  }
  return cache;
}

/** Serialise writes so two requests cannot clobber the same file. */
export function updateDb(mutator) {
  writeChain = writeChain.then(async () => {
    const db = await readDb();
    const result = await mutator(db);
    await ensureDir();
    const tmp = `${DB_FILE}.tmp`;
    await writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
    await rename(tmp, DB_FILE);
    return result;
  });
  return writeChain;
}

export function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone || null,
    role: user.role,
    createdAt: user.createdAt,
  };
}

export { DB_FILE, DATA_DIR, RUNTIME_DIR };
