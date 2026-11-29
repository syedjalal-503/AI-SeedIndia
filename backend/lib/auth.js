// Password hashing and bearer-token sessions.
// This is a prototype deployment: tokens live in the runtime JSON store and
// expire after 7 days. It is real credential checking, not a frontend mock.
import crypto from "node:crypto";
import { readDb, updateDb, publicUser } from "./store.js";

const SESSION_DAYS = 7;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.includes(":")) return false;
  const [salt, hash] = stored.split(":");
  const candidate = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(hash, "hex");
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

export function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizeEmail(email));
}

export const ROLES = ["Farmer", "Agricultural Student", "Researcher", "Agricultural Expert", "Other"];

export async function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const now = Date.now();
  const session = {
    token,
    userId,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + SESSION_DAYS * 86400000).toISOString(),
  };
  await updateDb((db) => {
    // Drop expired sessions while we are here.
    db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now);
    db.sessions.push(session);
  });
  return session;
}

export async function userForToken(token) {
  if (!token) return null;
  const db = await readDb();
  const session = db.sessions.find((s) => s.token === token);
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() < Date.now()) return null;
  return db.users.find((u) => u.id === session.userId) || null;
}

/** Attach req.user when a valid token is present. Never blocks the request. */
export async function attachUser(req, _res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  req.token = token;
  req.user = await userForToken(token);
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: "Sign in to continue." });
  }
  next();
}

export async function ensureDemoUser() {
  const email = "demo@aiseedindia.in";
  const db = await readDb();
  if (db.users.some((u) => u.email === email)) return;
  await updateDb((store) => {
    if (store.users.some((u) => u.email === email)) return;
    const now = new Date().toISOString();
    store.users.push({
      id: `u-${Date.now()}`,
      fullName: "Demo Farmer",
      email,
      phone: "",
      role: "Farmer",
      passwordHash: hashPassword("demo1234"),
      createdAt: now,
      isDemo: true,
    });
    store.notifications.push({
      id: `n-${Date.now()}`,
      userId: null,
      title: "Welcome to AI-SeedIndia",
      body: "The demo account is ready. Explore the Seed Combiner, AgriCycle and Seed Bank Locator.",
      read: false,
      createdAt: now,
    });
  });
}

export { publicUser };
