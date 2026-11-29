import express from "express";
import { filterBanks, loadDistricts, loadSeedBanks, reverseGeocode } from "../lib/seedbanks.js";

const router = express.Router();

const parseFilters = (query) => ({
  lat: query.lat,
  lng: query.lng,
  radiusKm: query.radiusKm || query.radius,
  state: query.state,
  district: query.district,
  city: query.city,
  q: query.q,
  seedType: query.seedType || query.seed,
});

router.get("/", async (req, res) => {
  try {
    const { seedBanks, meta } = await loadSeedBanks();
    res.json({ seedBanks, meta });
  } catch (err) {
    res.status(500).json({ error: `Could not read seed banks: ${err.message}` });
  }
});

router.get("/nearby", async (req, res) => {
  const { lat, lng } = req.query;
  if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) {
    return res.status(400).json({ error: "lat and lng are required for a nearby search." });
  }
  try {
    const { seedBanks, meta } = await loadSeedBanks();
    const results = filterBanks(seedBanks, parseFilters(req.query));
    res.json({
      results,
      count: results.length,
      origin: { lat: Number(lat), lng: Number(lng) },
      radiusKm: Number(req.query.radiusKm || req.query.radius || 0) || null,
      meta,
      note: meta.coverage,
    });
  } catch (err) {
    res.status(500).json({ error: `Nearby search failed: ${err.message}` });
  }
});

router.get("/states", async (_req, res) => {
  try {
    const { states } = await loadDistricts();
    const { seedBanks } = await loadSeedBanks();
    const withBanks = new Set(seedBanks.map((b) => b.state));
    res.json({
      states: states.map((s) => ({
        state: s.state,
        districtCount: s.districts.length,
        seedBankCount: seedBanks.filter((b) => b.state === s.state).length,
        hasSeedBank: withBanks.has(s.state),
      })),
    });
  } catch (err) {
    res.status(500).json({ error: `Could not read states: ${err.message}` });
  }
});

router.get("/districts", async (req, res) => {
  const state = String(req.query.state || "").trim();
  if (!state) return res.status(400).json({ error: "state is required." });
  try {
    const { states } = await loadDistricts();
    const match = states.find((s) => s.state.toLowerCase() === state.toLowerCase());
    if (!match) return res.status(404).json({ error: `Unknown state "${state}".` });
    res.json({ state: match.state, districts: match.districts });
  } catch (err) {
    res.status(500).json({ error: `Could not read districts: ${err.message}` });
  }
});

router.get("/search", async (req, res) => {
  try {
    const { seedBanks, meta } = await loadSeedBanks();
    const results = filterBanks(seedBanks, parseFilters(req.query));
    res.json({ results, count: results.length, meta });
  } catch (err) {
    res.status(500).json({ error: `Search failed: ${err.message}` });
  }
});

router.get("/geo/reverse", async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({ error: "lat and lng are required." });
  }
  const location = await reverseGeocode(lat, lng);
  res.json({ location });
});

export default router;
