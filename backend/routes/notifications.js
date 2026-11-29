import express from "express";
import { readDb, updateDb } from "../lib/store.js";

const router = express.Router();

router.get("/", async (req, res) => {
  const db = await readDb();
  const userId = req.user?.id || null;
  const list = db.notifications
    .filter((n) => n.userId === userId || n.userId === null)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 50);
  res.json({ notifications: list, unread: list.filter((n) => !n.read).length, signedIn: Boolean(req.user) });
});

router.patch("/read-all", async (req, res) => {
  const userId = req.user?.id || null;
  await updateDb((db) => {
    db.notifications.forEach((n) => {
      if (n.userId === userId || n.userId === null) n.read = true;
    });
  });
  res.json({ ok: true });
});

router.patch("/:notificationId/read", async (req, res) => {
  const userId = req.user?.id || null;
  let found = false;
  await updateDb((db) => {
    const notification = db.notifications.find((n) => n.id === req.params.notificationId);
    if (notification && (notification.userId === userId || notification.userId === null)) {
      notification.read = true;
      found = true;
    }
  });
  if (!found) return res.status(404).json({ error: "Notification not found." });
  res.json({ ok: true });
});

export default router;
