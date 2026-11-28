# Architecture

```
frontend (React + Vite)                backend (FastAPI)
├─ api/client.js  ─────── HTTP ──────► app/main.py  (CORS, lifespan seeding)
├─ hooks/useApi.js                     ├─ routes/   seeds · climate · recommendations · analysis · assistant
├─ components/ui/  (design system)     ├─ services/ climate · soil · evidence · recommendation engine
└─ pages/          (5 screens)         ├─ serializers.py
                                       ├─ models.py  (SeedVariety, Region)
                                       └─ seed.py    (CSV → SQLite on first boot)
```

## Data flow

1. Curated CSVs in `backend/app/data/` are loaded into SQLite (`backend/ai_seedindia.db`)
   on startup when the tables are empty.
2. `SeedVariety` holds one record per landrace or farmers' variety with four trait
   tolerances, compatible soils, and provenance (`source`, `type`, `year`, `confidence`).
3. `Region` merges a district climate row with its soil row, giving rainfall,
   temperature, variability, drought months and the primary/secondary stress.
4. The recommendation engine scores a variety against a region on five weighted
   components and emits human-readable reasons plus explicit data gaps.
5. The frontend never invents content: every screen renders either API data or a
   clear empty/error state.

## Design decisions

- **Missing data is not a pass.** Unknown traits score zero and surface in `gaps`.
- **Two separate measures.** Suitability (the score) and evidence confidence are
  reported independently so a good trait match with weak sourcing is visible.
- **District-level mapping.** Climate and soil are joined at district granularity,
  the level at which the source summaries are published.
- **CSS-only 3D.** Depth comes from perspective transforms, layered shadows and a
  pointer-tilt card primitive; no WebGL dependency, and motion respects
  `prefers-reduced-motion`.

## Running locally

```bash
cd backend
python -m venv .venv && .venv/Scripts/pip install -r requirements.txt   # or venv/bin on POSIX
.venv/Scripts/python -m uvicorn app.main:app --port 8000

cd frontend
npm install
npm run dev
```

Set `VITE_API_URL` if the API is not on `http://127.0.0.1:8000`.
