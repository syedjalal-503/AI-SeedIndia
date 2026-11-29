# AI-SeedIndia

**Seed · Climate · Evidence**

Mapping India's traditional seed varieties to climate-stressed regions — with the evidence and the
gaps attached to every recommendation.

> **Prototype data: verify before use.** Trait records and all district climate values are
> placeholders or rounded estimates. Do not make planting decisions from them. See
> [`data/sources.md`](data/sources.md) for where to attach real NBPGR, PPV&FRA, ICAR, IMD and
> NBSS&LUP records.

---

## The problem

India conserves more than 100,000 landraces and traditional varieties in the National Gene Bank and
has registered 5,346 farmers' varieties. Nearly 300 superior traditional varieties are identified for
scale-up. Their drought, flood and salinity tolerance is mostly not recorded in a searchable form, so
a few high-yield hybrids take over while climate-resilient traditional seeds sit unused.

The gap is not only data. It is **trust**: lists rarely say where a claim came from, how strong it is,
or what is missing.

## The main feature: Seed Combiner

A guided tool with two modes, both scored out of 100 and both required to show evidence and gaps.

### Mode A · Cross two varieties

Inputs: crop, target region, main stress, and the traits wanted in the offspring. Pick Parent A and
Parent B, or ask the combiner to **Suggest the best pair**.

It searches every same-crop pair in the register and ranks them by:

| Component | Points | Rule |
| --- | --- | --- |
| Wanted trait coverage | 35 | How much of each requested tolerance the better parent records |
| Complementarity | 20 | Whether the parents contribute different traits rather than duplicate one |
| Origin-climate match | 25 | Similarity between the parents' origins and the target district |
| Soil match | 10 | Soil-family similarity |
| Evidence strength | 10 | Source strength behind the matched traits |

Each result shows the combined traits and which parent contributes each, expected benefit, risks
(flowering-time mismatch, distant origins, one-sided or unknown traits), a suggested next step, a
confidence meter, an evidence table and a gap list. The original **8×8 stored cross lookup** is kept
below the tool so all 64 rice outcomes still load instantly.

### Mode B · Pair two crops

Inputs: region, season, soil, main stress and primary crop. The app suggests a companion crop and the
traditional varieties of each crop that suit the region and stress, with the reason and source.

Only pairings in [`data/pairings.json`](data/pairings.json) with a public source are shown. If none
match, it says **“No evidence in dataset”** instead of inventing one. Three sourced pairings ship
with the prototype: pearl millet + moth bean, finger millet + horse gram, and rice fallow + horse
gram.

### Both modes

- Evidence panel: source name, type, year and strength (Field-trial verified / Documented /
  Farmer-reported / Unverified).
- Gaps panel: what is unknown or missing, treated as a first-class result.
- **How sure are we?** High / Medium / Low meter.
- Groq explanation, streamed from the backend, with English and Hindi modes and follow-up questions.
- Save to shortlist, compare, and export a printable **PDF** or **CSV** report.

## Beej Saathi voice assistant

A global **Beej Saathi** button sits on every page. It opens a hands-free assistant for farmers who
cannot easily read or type long forms.

- Speak in English, Hindi, Telugu, Tamil, Kannada, Malayalam, Marathi, Bengali, Odia, Punjabi or
  Gujarati using the browser Web Speech API. If the browser lacks speech recognition, the panel
  says so and falls back to a typed question.
- Live transcript, then the backend extracts `{ crop, region_id, stress, season, intent }` through
  `/api/extract`. The user sees and can edit every extracted input before anything runs.
- **Run Climate Map** or **Run Seed Combiner** opens the relevant tool with those inputs selected.
- The answer is streamed under 120 spoken words and always states the evidence strength, e.g.
  “Documented, but not field-trial verified”.
- Say **evidence** or **gaps** (tap the mic first) to hear the sources or what is unknown. **Stop**
  and **Repeat** are always available, and the conversation can be copied.
- The assistant only receives app records; it is prompted to say “Not in the data.” rather than
  invent a trait, yield or source. No audio is uploaded; only the transcript goes to the backend.

Speech recognition needs Chrome or Edge on localhost/HTTPS. Spoken output uses voices installed on
that device, so some languages may show text without a matching voice.

## Other features

| Area | Feature |
| --- | --- |
| Dashboard | Problem numbers, data-completeness bars, data-gap leaderboard, big “Start combining seeds” CTA |
| Climate Map | Click a district, set stress/crop, use what-if sliders; merged with the old Match Finder flow |
| Variety Explorer | Search and filter 30 records by crop, state, stress and evidence strength; flags the four unrated varieties |
| Seed Advisor | Grounded Groq chat with voice input and Hindi; answers “Not in the data” when unsure |
| Beej Saathi voice assistant | Global mic on every page, 11 Indian languages, spoken evidence/gaps, app navigation from speech, and a copyable transcript |
| Demo mode | A scripted Alappuzha salinity scenario that walks through the Seed Combiner in under 60 seconds |
| Data gap leaderboard | Weakest crops, traits and states by documented-source and stress-rating coverage |
| Printable report | One-page Seed Recommendation Report with pair/pairing, scores, evidence and gaps |
| Contribute Data | Seed banks/FPOs submit records and see the unverified review queue |
| Compare | Up to 3 varieties side by side from any page |
| Access | Farmer view (simple language, large targets) / Researcher view (full tables, scores, citations) |
| Onboarding | Four-step first-visit tour |

## Stack

- **Frontend:** React 19 + Vite, `lucide-react`, plain CSS, Leaflet / react-leaflet
- **Backend:** Node + Express
- **Data:** JSON in the repo-level [`data/`](data) folder
- **AI:** Groq OpenAI-compatible API through `/api/groq` only

```
data/
  varieties.json     30 traditional varieties, trait claims + evidence records
  regions.json       34 climate-stressed district profiles (all estimates)
  pairings.json      3 sourced companion-crop / rotation pairings
  sources.md         where to get real NBPGR / PPV&FRA / ICAR / IMD / soil data
backend/
  server.js          /api/groq (streaming), /api/varieties, /api/regions, /api/contributions
frontend/
  src/data/          dataset loader and lookups
  src/services/      scoring, combiner engine, cross matrix, AI context, CSV/PDF export, API client
  src/components/    layout and shared evidence/gap/compare/onboarding UI
  src/pages/         Dashboard, SeedCombiner, ClimateMatch, Explorer, AIAssistant, Contribute
docs/
  pitch.md           5-slide pitch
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

## How to add real data

### Variety and trait records

1. Open `data/varieties.json`.
2. Replace a placeholder `evidence` entry with a real source: accession number, institute report,
   DOI or named farmer record, with year, URL where available, and strength.
3. Point the relevant trait at that evidence id. If a trial did not measure a stress, leave the
   level as `Unknown`.
4. If a record genuinely has no usable stress rating, set
   `"stress_data_status": "No usable stress rating"` and a short `data_note`. The app will flag it
   and it will not masquerade as tolerant.

### Region climate

Open `data/regions.json`. Replace estimated rainfall, temperature, soil and hazard values with
IMD/NBSS&LUP/CWC values and change `source_type` from `Estimate` to the real source type. The
**Estimate** label and gap flag disappear automatically.

### Companion pairings

Add an entry to `data/pairings.json` only when a public source supports the crop pairing. Include
`primary_crop`, `companion_crop`, `seasons`, `states`, `stress`, `soils`, a plain `reason`, a `risk`
note and a full `source` object. Do not add a pairing to fill an empty screen. The app is designed to
say **“No evidence in dataset”**.

### Sources

See [`data/sources.md`](data/sources.md) for the source directory and a worked replacement example.

## Scoring and honesty rules

- Missing is `Unknown`, not zero tolerance. Unknown contributes zero **evidence**, not proof of
  sensitivity.
- No suitability guarantee. Every climate-dependent result is labelled **Estimate**.
- No invented traits, yields, years, citations or statistics.
- Evidence and gaps always appear together. A pair with a high score and weak evidence is still a
  research lead, not a recommendation to plant.
- The AI is restricted to the supplied context, must mention evidence and a gap, and must say
  “Not in the data.” when a trait or yield is absent.
- The prototype banner appears once, globally, until real records replace the placeholders.

## API

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/api/groq` | Streamed advisor. Body: `{ messages, context, language, stream }`. The legacy cross-matrix shape (`parentA`, `parentB`, `outcome`, `question`) still works |
| `POST` | `/api/extract` | Voice transcript to structured inputs. Body: `{ transcript, language }`; returns `{ extracted: { crop, region_id, district, state, stress, season, intent } }` |
| `GET` | `/api/health` | Server and Groq configuration check |
| `GET` | `/api/varieties` | Full variety dataset |
| `GET` | `/api/regions` | Full region dataset |
| `GET` | `/api/contributions` | Submitted community records |
| `POST` | `/api/contributions` | Save a record marked unverified |

## Accessibility and mobile

- Keyboard-navigable controls, visible focus rings, labelled inputs, semantic tables.
- Large tap targets in the combiner and farmer view; works down to 320 px.
- Wide tables and the map scroll inside their own containers.
- `prefers-reduced-motion` disables animations.
- Skeleton loaders, clear empty states and actionable error messages.

## Limitations

- No variety record is field-trial verified yet.
- All 34 region climate profiles are estimates, not IMD station data.
- Four records (v06, v07, v12, v16) have no usable stress rating and are flagged.
- Only three companion pairings have a public source; other combinations correctly show
  “No evidence in dataset”.
- The cross outputs are trait-combination aids, not inheritance, combining-ability or yield
  predictions.
- The AI can still be wrong; answers are context-limited and must be reviewed.
- Voice input depends on browser support and microphone permission; installed voices vary by device.
- Contributions are stored as unverified text; there is no authentication or moderation workflow.

See [`docs/pitch.md`](docs/pitch.md) for the five-slide pitch.
