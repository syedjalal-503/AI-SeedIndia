import express from "express";
import { readDb, updateDb } from "../lib/store.js";
import { analyseWaste, impactFor, loadAgriCycle, planCrops, residueOptions } from "../lib/agricycle.js";

const router = express.Router();
const requireAuth = (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: "Sign in to use AgriCycle." });
  next();
};

router.use(requireAuth);

const clean = (v, max = 120) => String(v || "").trim().slice(0, max);

function ownedFarm(db, farmId, userId) {
  return db.farms.find((f) => f.id === farmId && f.userId === userId) || null;
}

router.get("/options", async (_req, res) => {
  try {
    const data = await loadAgriCycle();
    res.json({
      crops: data.crops.map((c) => ({ id: c.id, name: c.name, category: c.category, season: c.season, residues: c.residues })),
      methods: data.methods.map((m) => ({ id: m.id, name: m.name, accepts: m.accepts })),
      note: data.meta.note,
    });
  } catch (err) {
    res.status(500).json({ error: `Could not load AgriCycle options: ${err.message}` });
  }
});

router.post("/farms", async (req, res) => {
  const body = req.body || {};
  const name = clean(body.name, 80);
  const areaAcres = Number(body.areaAcres);
  if (!name) return res.status(400).json({ error: "Give the farm a name." });
  if (!clean(body.state)) return res.status(400).json({ error: "State is required." });
  if (!clean(body.district)) return res.status(400).json({ error: "District is required." });
  if (!Number.isFinite(areaAcres) || areaAcres <= 0) return res.status(400).json({ error: "Enter a land area greater than zero." });

  const farm = {
    id: `f-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId: req.user.id,
    name,
    state: clean(body.state),
    district: clean(body.district),
    areaAcres,
    soil: clean(body.soil, 60),
    water: clean(body.water, 60),
    season: clean(body.season, 40),
    mainCrop: clean(body.mainCrop, 60),
    createdAt: new Date().toISOString(),
  };
  await updateDb((db) => db.farms.push(farm));
  res.status(201).json({ farm });
});

router.get("/farms", async (req, res) => {
  const db = await readDb();
  res.json({ farms: db.farms.filter((f) => f.userId === req.user.id) });
});

router.post("/crop-plan", async (req, res) => {
  const body = req.body || {};
  const db = await readDb();
  const farm = body.farmId ? ownedFarm(db, body.farmId, req.user.id) : null;
  if (body.farmId && !farm) return res.status(404).json({ error: "Farm not found for this account." });

  const mainCrop = clean(body.mainCrop || farm?.mainCrop, 60);
  if (!mainCrop) return res.status(400).json({ error: "Choose a main crop." });

  const result = await planCrops({
    mainCrop,
    companion: clean(body.companion, 60) || null,
    season: clean(body.season || farm?.season, 40) || null,
    soil: clean(body.soil || farm?.soil, 60) || null,
    water: clean(body.water || farm?.water, 60) || null,
    areaAcres: Number(body.areaAcres || farm?.areaAcres) || null,
  });

  if (result.error) return res.status(400).json(result);

  const plan = {
    id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId: req.user.id,
    farmId: farm?.id || null,
    mainCrop: result.mainCrop,
    companion: clean(body.companion, 60) || null,
    season: clean(body.season || farm?.season, 40) || null,
    soil: clean(body.soil || farm?.soil, 60) || null,
    water: clean(body.water || farm?.water, 60) || null,
    areaAcres: Number(body.areaAcres || farm?.areaAcres) || null,
    results: result.results,
    createdAt: new Date().toISOString(),
  };
  await updateDb((store) => store.cropPlans.push(plan));

  const cropIds = [result.mainCrop.id, ...result.results.map((r) => r.companionCrop.id)];
  res.status(201).json({ plan, residues: await residueOptions(cropIds), note: result.note, gaps: result.gaps || [] });
});

router.post("/waste-analysis", async (req, res) => {
  const body = req.body || {};
  const lines = Array.isArray(body.lines) ? body.lines : [];
  if (!lines.length) return res.status(400).json({ error: "Add at least one residue line." });

  const db = await readDb();
  const farm = body.farmId ? ownedFarm(db, body.farmId, req.user.id) : null;
  if (body.farmId && !farm) return res.status(404).json({ error: "Farm not found for this account." });

  const analysis = await analyseWaste(lines);
  const record = {
    id: `wa-${Date.now()}`,
    userId: req.user.id,
    farmId: farm?.id || null,
    planId: body.planId || null,
    lines,
    items: analysis.items,
    gaps: analysis.gaps,
    createdAt: new Date().toISOString(),
  };
  await updateDb((store) => store.wasteAnalyses.push(record));
  res.status(201).json({ analysis, analysisId: record.id });
});

router.post("/waste-records", async (req, res) => {
  const body = req.body || {};
  const quantityKg = Number(body.quantityKg);
  if (!body.farmId) return res.status(400).json({ error: "farmId is required." });
  if (!clean(body.cropId)) return res.status(400).json({ error: "cropId is required." });
  if (!clean(body.residueType)) return res.status(400).json({ error: "residueType is required." });
  if (!Number.isFinite(quantityKg) || quantityKg <= 0) return res.status(400).json({ error: "Enter a quantity above zero." });

  const db = await readDb();
  const farm = ownedFarm(db, body.farmId, req.user.id);
  if (!farm) return res.status(404).json({ error: "Farm not found for this account." });

  if (body.methodId) {
    const data = await loadAgriCycle();
    if (!data.methods.some((m) => m.id === body.methodId)) {
      return res.status(400).json({ error: `Unknown method "${body.methodId}".` });
    }
  }

  const record = {
    id: `wr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    userId: req.user.id,
    farmId: farm.id,
    planId: body.planId || null,
    cropId: clean(body.cropId),
    residueType: clean(body.residueType),
    quantityKg,
    methodId: clean(body.methodId) || null,
    createdAt: new Date().toISOString(),
  };
  await updateDb((store) => store.wasteRecords.push(record));
  res.status(201).json({ record });
});

router.get("/recommendations/:farmId", async (req, res) => {
  const db = await readDb();
  const farm = ownedFarm(db, req.params.farmId, req.user.id);
  if (!farm) return res.status(404).json({ error: "Farm not found for this account." });

  const plans = db.cropPlans.filter((p) => p.farmId === farm.id);
  const analyses = db.wasteAnalyses.filter((a) => a.farmId === farm.id);
  const records = db.wasteRecords.filter((r) => r.farmId === farm.id);
  res.json({
    farm,
    plan: plans.at(-1) || null,
    analysis: analyses.at(-1) || null,
    wasteRecords: records,
    impact: await impactFor(farm, records, analyses),
  });
});

router.get("/impact/:farmId", async (req, res) => {
  const db = await readDb();
  const farm = ownedFarm(db, req.params.farmId, req.user.id);
  if (!farm) return res.status(404).json({ error: "Farm not found for this account." });
  const records = db.wasteRecords.filter((r) => r.farmId === farm.id);
  const analyses = db.wasteAnalyses.filter((a) => a.farmId === farm.id);
  res.json({ impact: await impactFor(farm, records, analyses) });
});

export default router;
