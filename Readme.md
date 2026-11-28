# AI-SeedIndia

**Mapping India's traditional seed varieties to climate-stressed regions.**

AI-SeedIndia is a data-driven prototype that connects indigenous landraces and farmers' varieties with
districts facing drought, flood, salinity and heat stress. Every recommendation shows its score
breakdown, the evidence behind the matched trait, and a plain list of what is missing.

> **Prototype data: verify before use.** Trait, evidence and region climate records in this
> repository are placeholders or rounded estimates. Do not make planting decisions from them.
> See [`data/sources.md`](data/sources.md) for where to attach real records.

---

## What is included

| Area | Feature |
| --- | --- |
| Climate Match Finder | Click a district on the Leaflet map, choose a stress and crop, get ranked varieties with a 4-part score breakdown |
| Evidence & Gaps Meter | "How sure are we?" badge and meter on every record, plus a plain gap list |
| AI Seed Advisor | Groq-powered, streamed, context-limited chat. English/Hindi toggle and browser voice input |
| Variety Explorer | Live search + filters by crop, state, stress trait and evidence strength; full records with sources |
| Breeding Parent Finder | The original 8×8 stored cross matrix, extended with stress-tolerance combinations |
| What-if sliders | Temperature, rainfall and soil salinity re-rank results live, labelled **Estimate** |
| Compare mode | Up to 3 varieties side by side, from any page |
| Dashboard | Live Recharts bar and pie charts from the JSON dataset |
| Contribution form | Seed banks/FPOs submit records marked **Community submitted, unverified** |
| Export | CSV recommendation report including evidence and gaps |
| Access | Farmer view (simple, large targets) / Researcher view (full tables and scores) |

## Stack

- **Frontend:** React 19 + Vite, `lucide-react`, plain CSS, Recharts, Leaflet / react-leaflet
- **Backend:** Node + Express (`backend/server.js`)
- **Data:** JSON in the repo-level [`data/`](data) folder, shaped so a database can replace it
- **AI:** Groq OpenAI-compatible API through the backend only

```
data/
  varieties.json     30 traditional varieties, traits + evidence records
  regions.json       34 climate-stressed district profiles (estimates)
  sources.md         where to get real NBPGR / PPV&FRA / ICAR / IMD / soil data
backend/
  server.js          /api/groq (streaming), /api/varieties, /api/regions, /api/contributions
frontend/
  src/data/          dataset loader and lookups
  src/services/      scoring, gap rules, AI context, CSV export, API client
  src/components/    layout and shared evidence/gap/compare UI
  src/pages/         Dashboard, ClimateMatch, Explorer, Recommendations, Breeding, Advisor, Contribute
docs/
  pitch.md           5-slide pitch summary
```

## Run locally

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env
# edit .env and set GROQ_API_KEY and GROQ_MODEL
node --env-file=.env server.js
```

The API runs at `http://localhost:8787`. Check it with
`http://localhost:8787/api/health`.

Environment variables:

| Variable | Required | Purpose |
| --- | --- | --- |
| `GROQ_API_KEY` | yes for the advisor | Groq key, read only on the server |
| `GROQ_MODEL` | yes for the advisor | Model name from https://console.groq.com/docs/models |
| `PORT` | no | API port, default `8787` |

`.env` is gitignored. Never put the key in frontend code or commit it.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. Vite proxies `/api` to `http://localhost:8787`, so the key never
reaches the browser.

Production build: `npm run build` (output in `frontend/dist`).

## Scoring, in the open

A recommendation score is out of 100:

| Component | Max | Rule |
| --- | --- | --- |
| Stress trait match | 40 | High 40, Medium 24, Low 8, Unknown 0 |
| Origin climate similarity | 25 | Rainfall, temperature range, hazard and soil similarity between origin and target |
| Soil match | 15 | Same soil family scores highest |
| Evidence strength | 20 | Field-trial > Documented > Farmer-reported > Unverified |

A missing trait scores **zero evidence**, not zero tolerance. The UI labels every result
**Estimate** because the climate profiles are rounded regional estimates. Gap flags fire when:
a stress trait is Unknown, no field trial is attached, values are estimated, only one substantive
source exists, or the trait evidence is weak.

## How to add real data

1. Open `data/varieties.json`. Replace a placeholder `evidence` entry with a real source:
   accession number, institute report, DOI or named farmer record, with year and strength.
2. Point the relevant trait at that evidence id. If a trial did not measure a stress, leave the
   level as `Unknown`.
3. Open `data/regions.json`. Replace estimated rainfall, temperature, soil and risk values with
   IMD/NBSS&LUP/CWC values and change `source_type` from `Estimate` to the real source type.
4. Restart the dev server. The dashboard, gaps and recommendations update automatically.

See [`data/sources.md`](data/sources.md) for the source directory and a worked example.

## API

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/api/groq` | Streamed advisor. Body: `{ messages, context, language, stream }`. The original cross-matrix shape (`parentA`, `parentB`, `outcome`, `question`) still works |
| `GET` | `/api/health` | Server and Groq configuration check |
| `GET` | `/api/varieties` | Full variety dataset |
| `GET` | `/api/regions` | Full region dataset |
| `GET` | `/api/contributions` | Submitted community records |
| `POST` | `/api/contributions` | Save a record marked unverified |

## Accessibility and mobile

- Keyboard-navigable controls, visible focus rings, labelled inputs, semantic tables.
- Evidence badge in the header on every screen.
- Farmer/Researcher toggle changes density, language and target sizes.
- Works down to 320 px; the map and wide tables scroll inside their own containers.
- `prefers-reduced-motion` disables animations.

## Limitations

- No record is field-trial verified yet; the UI says so.
- Region climate values are estimates, not IMD station data.
- The 8×8 cross matrix is a trait-combination aid, not an inheritance model.
- AI answers are only as good as the attached records and can still be wrong; the advisor is
  prompted to say "not in the data", but review is required.
- Contributions are stored as unverified text. There is no authentication or moderation queue yet.

See [`docs/pitch.md`](docs/pitch.md) for the five-slide summary.
