# AI-SeedIndia API contract

Base URL: `http://127.0.0.1:8000` (override in the frontend with `VITE_API_URL`).
Interactive documentation: `/docs`.

## Meta

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Liveness probe |
| GET | `/` | Endpoint index |

## Seed varieties

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/seeds` | List varieties. Query: `q`, `crop`, `state`, `stress` (drought/flood/salinity/heat), `min_tolerance` (low/moderate/high), `min_confidence`, `limit` |
| GET | `/api/seeds/filters` | Available crops, states, zones, soils and trait coverage counts |
| GET | `/api/seeds/{id}` | One variety with trait profile, soils and evidence |
| GET | `/api/seeds/{id}/similar` | Same-crop varieties ranked by shared trait profile |

Every variety response carries a `traits` object (`drought`, `flood`, `salinity`,
`heat` → `high | moderate | low | unknown`) and an `evidence` object (`source`,
`type`, `year`, `confidence`, `level`).

## Regions

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/regions` | District climate + soil profiles, filterable by `state` and `stress` |
| GET | `/api/regions/{id}` | One district profile |
| GET | `/api/regions/{id}/recommendations` | Ranked varieties for the district's primary stress |

## Recommendations

`POST /api/recommendations`

```json
{
  "state": "Kerala",
  "district": "Alappuzha",
  "crop": "Rice",
  "stress": "Flood",
  "soil_type": "Clay Soil",
  "limit": 5
}
```

Response contains the resolved `region`, a `results` list and method `notes`.

Each result includes `score`, `band`, `breakdown`, `reasons`, `gaps` and `evidence`.

Score weights:

| Component | Max |
| --- | --- |
| Climate tolerance for the requested stress | 40 |
| Soil compatibility | 20 |
| Agro-climatic zone match | 15 |
| Rainfall regime vs crop water band | 10 |
| Evidence strength (`confidence / 100 × 15`) | 15 |

`unknown` traits score zero and are reported under `gaps`.

## Analysis

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/stats` | Dashboard counters and per-stress trait coverage |
| GET | `/api/analysis/gaps` | Unknown-trait share, low-evidence share, and coverage buckets by crop, state and stress |

## Assistant

`POST /api/assistant` with `{ "question": "..." }` returns a retrieval-based
answer, the source documents used, matched varieties and suggested follow-ups.
The assistant does not generate varieties or numbers that are absent from the
dataset; it reports the gap instead.

## AgriCycle — intercropping and waste management

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/agricycle/options` | Crops (family, seasons, water demand, residues), seasons, water levels, soils and conversion methods |
| POST | `/api/agricycle/farms` | Create a farm profile: `name`, `state`, `district`, `land_area_ha`, `soil_type`, `water_availability`, `season` |
| GET | `/api/agricycle/farms` | List saved farm profiles |
| GET | `/api/agricycle/farms/{farm_id}` | One farm profile |
| POST | `/api/agricycle/crop-plan` | Rank intercrops for a farm. Send `farm_id` + `main_crop` to rank; add `intercrop` to save the chosen plan |
| POST | `/api/agricycle/waste-analysis` | `{ "plan_id": 1 }` — residue streams for the planned crops with ranked reuse methods |
| POST | `/api/agricycle/waste-records` | `{ "plan_id": 1, "records": [{ "crop": "Maize", "residue_type": "Stalks", "quantity_kg": 1800 }] }` — save quantities, attach the recommended method and a reuse record |
| GET | `/api/agricycle/recommendations/{farm_id}` | Stored residue records, reuse records and the recommended method per residue |
| GET | `/api/agricycle/impact/{farm_id}` | All-time residue, reuse, output and recycling totals for the farm |

Combination scores use a 100-point rule set:

| Component | Max |
| --- | --- |
| Pairing mechanism (legume nitrogen, canopy contrast, duration, documented pattern) | 30 |
| Water fit vs the farm's availability | 15 |
| Season fit | 10 |
| Soil fit (district soil vs both crops) | 15 |
| Residue synergy (shared reuse routes, cereal + legume compost balance) | 15 |
| Climate fit (district primary stress vs both crops) | 15 |

Every combination returns `reasons`, `risks`, `gaps`, an `arrangement` (only when a
documented row ratio exists) and a `residue_preview`.

Impact values distinguish **entered** residue quantities from **estimated**
conversion outputs. `measured_values` states that no field measurement is stored,
and fertiliser savings are not claimed — `indicative_nitrogen_kg` is an
order-of-magnitude indicator, not a fertiliser recommendation.
