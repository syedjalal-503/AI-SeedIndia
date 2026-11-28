# AI-SeedIndia

**Mapping India's traditional seed varieties to climate-stressed regions.**

More than 100,000 landraces and traditional varieties are conserved in the
National Gene Bank, and thousands of farmers' varieties are registered — yet for
most of them, drought, flood, salinity or heat tolerance is not recorded in a form
anyone can search. This platform organises those records, maps their documented
traits against district climate and soil profiles, and returns a ranked,
evidence-backed shortlist with the data gaps stated plainly.

Built for plant genetic resource institutes, agricultural universities and
breeding programmes, and community seed banks / farmer producer organisations.

## What the platform does

- **Seed explorer** — filter 34 curated landraces and farmers' varieties by crop,
  state, stress and tolerance level; open a record for traits, soils and provenance.
- **Climate map** — 16 district profiles from IMD climate normals and NBSS soil
  surveys, filterable by drought / flood / salinity / heat layer.
- **Recommendations** — a transparent 100-point score (climate tolerance 40, soil 20,
  agro-climatic zone 15, rainfall regime 10, evidence 15) with reasons and gaps.
- **Evidence assistant** — retrieval-based answers over the same records, with
  sources cited and no invented varieties.
- **AgriCycle** — rank compatible intercrops for a farm's district, season and
  water budget, record the residues the pair generates, and convert them into
  compost, mulch, biochar, biogas feedstock or fodder. One connected workflow
  from crop plan to residue to reuse, with a recycling impact dashboard.

## Repository layout

```
backend/    FastAPI + SQLAlchemy + SQLite, CSV-seeded dataset
docs/       API contract, architecture, data sources and evidence levels
frontend/   React 19 + Vite, shared 3D design system
```

## Run it

```bash
# backend
cd backend
python -m venv .venv
.venv/Scripts/pip install -r requirements.txt   # POSIX: .venv/bin/pip
.venv/Scripts/python -m uvicorn app.main:app --port 8000

# frontend (new terminal)
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The API seeds its database on first start; delete
`backend/ai_seedindia.db` to reload the CSVs. Set `VITE_API_URL` if the API is not
on `http://127.0.0.1:8000`.

## Honest limits

Scores are a screening aid, not a field trial result. District climate values are
1991–2020 normals, soil attributes are regional summaries, and several variety
records are community-level and low confidence. Every recommendation names its
source and its uncertainties — confirm both before any sowing decision.
