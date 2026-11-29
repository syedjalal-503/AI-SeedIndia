import express from "express";
import {
  ROLES,
  createSession,
  hashPassword,
  normalizeEmail,
  publicUser,
  requireAuth,
  validEmail,
  verifyPassword,
} from "../lib/auth.js";
import { readDb, updateDb } from "../lib/store.js";

const router = express.Router();

const clean = (value, max = 160) => String(value || "").trim().slice(0, max);

router.post("/register", async (req, res) => {
  const fullName = clean(req.body?.fullName, 80);
  const email = normalizeEmail(req.body?.email);
  const phone = clean(req.body?.phone, 20);
  const password = String(req.body?.password || "");
  const role = clean(req.body?.role, 40);

  if (fullName.length < 2) return res.status(400).json({ error: "Enter your full name." });
  if (!validEmail(email)) return res.status(400).json({ error: "Enter a valid email address." });
  if (password.length < 8) return res.status(400).json({ error: "Password must be at least 8 characters." });
  if (!ROLES.includes(role)) return res.status(400).json({ error: "Choose a valid user role." });
  if (phone && !/^[0-9+\s-]{7,20}$/.test(phone)) return res.status(400).json({ error: "Phone number format looks incorrect." });

  const db = await readDb();
  if (db.users.some((u) => u.email === email)) {
    return res.status(409).json({ error: "An account with this email already exists. Sign in instead." });
  }

  const now = new Date().toISOString();
  const user = {
    id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    fullName,
    email,
    phone,
    role,
    passwordHash: hashPassword(password),
    createdAt: now,
  };

  await updateDb((store) => {
    store.users.push(user);
    store.notifications.push({
      id: `n-${Date.now()}`,
      userId: user.id,
      title: "Welcome to AI-SeedIndia",
      body: "Start with the Seed Combiner, then plan intercrops and residue reuse in AgriCycle.",
      read: false,
      createdAt: now,
    });
  });

  const session = await createSession(user.id);
  res.status(201).json({ user: publicUser(user), token: session.token, expiresAt: session.expiresAt });
});

router.post("/login", async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = String(req.body?.password || "");
  if (!validEmail(email)) return res.status(400).json({ error: "Enter a valid email address." });
  if (!password) return res.status(400).json({ error: "Enter your password." });

  const db = await readDb();
  const user = db.users.find((u) => u.email === email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ error: "Email or password is incorrect. New here? Create an account." });
  }
  const session = await createSession(user.id);
  res.json({ user: publicUser(user), token: session.token, expiresAt: session.expiresAt });
});

/** One-click demo access. Credentials are created on the server, never faked client-side. */
router.post("/demo", async (_req, res) => {
  const email = "demo@aiseedindia.in";
  const db = await readDb();
  const user = db.users.find((u) => u.email === email);
  if (!user) return res.status(503).json({ error: "Demo account is not ready. Restart the API and try again." });
  const session = await createSession(user.id);
  res.json({ user: publicUser(user), token: session.token, expiresAt: session.expiresAt, demo: true });
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.post("/logout", async (req, res) => {
  if (req.token) {
    await updateDb((db) => {
      db.sessions = db.sessions.filter((s) => s.token !== req.token);
    });
  }
  res.json({ ok: true });
});

router.post("/forgot", async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!validEmail(email)) return res.status(400).json({ error: "Enter a valid email address." });
  await updateDb((db) => {
    db.passwordRequests.push({ email, requestedAt: new Date().toISOString() });
  });
  // No email provider is configured in this prototype, so do not pretend an
  // email was sent. The request is recorded for the organiser to action.
  res.json({
    message:
      "Reset request recorded. This prototype has no email provider configured, so no email was sent. Use the demo account or register a new account.",
  });
});

export default router;
