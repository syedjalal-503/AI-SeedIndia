# AI-SeedIndia — 5-slide pitch

## Slide 1 · Problem

India conserves more than 100,000 landraces and traditional varieties in the National Gene Bank and
has registered 5,346 farmers' varieties. Over 5,000 native varieties of 25 crops have been
documented across 11 states. Many carry drought, flood or salinity tolerance — but the trait is not
recorded in a form a farmer, breeder or planner can search. A few high-yield hybrids spread, while
climate-resilient traditional varieties sit unused in collections.

The gap is not only data. It is **trust**: existing lists rarely say where a claim came from, how
strong it is, or what is missing.

## Slide 2 · Solution

**AI-SeedIndia** is a searchable evidence layer between gene-bank records and a stressed field.

- Pick a district on a map, a climate stress and a crop.
- Get ranked traditional varieties with a transparent 40/25/15/20 score breakdown:
  stress trait, origin-climate similarity, soil, evidence strength.
- See a **"How sure are we?"** meter and a plain gap list on every result.
- Read the sources, compare up to three varieties, export the report.
- Ask a Groq-powered advisor that may use **only the supplied records** and must say
  "not in the data" when a trait is absent.

Every screen carries an evidence badge. Every climate claim is labelled **Estimate** until a real
source is attached.

## Slide 3 · Demo flow (90 seconds)

1. **Dashboard** — live charts: varieties by stress trait, by state, documented vs unverified.
2. **Climate Match** — click coastal Alappuzha, choose salinity + rice. Pokkali and Kaipad rise to
   the top; the card shows the recorded trait, Medium/Low evidence and the gaps (no field trial,
   estimated climate, single source). Move the rainfall slider; the ranking re-orders live.
3. **Explorer** — type "samba", filter to Tamil Nadu and drought. Open Mapillai Samba: farmer-reported
   drought tolerance, unknown salinity, sources and gaps side by side.
4. **Breeding Parents** — pick Pokkali × Kattuyanam. The 8×8 matrix opens one cell and shows salinity
   from one parent, drought from the other, and the warning that inheritance is not predicted.
5. **Advisor** — the selected variety auto-explains in English or Hindi, then takes follow-ups. Ask
   "what yield?" — it answers "not in the data".
6. **Contribute** — a seed bank submits a local variety. It is stored as
   **Community submitted, unverified** and cannot enter recommendations.

## Slide 4 · Data and evidence approach

- **Schema:** Variety → Traits (type, level, `evidence_id`) → Evidence (source name, type, citation,
  year, strength) and Region (agro-climatic zone, rainfall, temperature, soil, salinity, flood and
  drought risk). Everything carries a source and confidence.
- **Honesty rules:** missing is `Unknown`, not zero; no invented citations; no suitability claim
  without a source or the **Estimate** label; gap flags are computed, not hand-waved.
- **Seed data:** 30 well-known varieties across rice, millets, wheat and pulses (Pokkali, Kaipad,
  Kalanamak, Navara, Mapillai Samba, Chak-Hao, Gobindobhog, Kattuyanam, Kalajira and more) and 34
  district profiles. Trait claims are limited to publicly documented or clearly farmer-reported
  statements, and each record says which.
- **Path to real data:** JSON now, database later. `data/sources.md` lists NBPGR/National Gene Bank,
  PPV&FRA, ICAR institutes, IMD, CWC and NBSS&LUP, with a worked replacement example.
- **AI guardrails:** the backend holds the Groq key; the prompt restricts the model to supplied
  context, forbids invented yields/traits/sources, limits answers to 150 words and requires the
  evidence and a gap to be named.

## Slide 5 · Impact

- **Farmers and FPOs:** a shortlist for their own stress, with plain-language reasons and a clear
  "verify locally" message; works on low-end phones and large tap targets.
- **Plant genetic resource institutes:** an evidence register that makes gaps visible, so evaluation
  effort goes where it is missing (e.g. no field trial attached to a widely used landrace).
- **Breeders:** a stress-aware parent finder that preserves local trait knowledge instead of
  replacing it with opaque rankings.
- **Planners:** district-level screening that can be re-run under rainfall, temperature and salinity
  scenarios.
- **Biodiversity:** turns conserved but unused varieties into searchable, climate-relevant options —
  the stated goal of mapping India's traditional seed diversity to stressed regions.

**Next steps:** attach real accession and trial records, replace estimated climate with IMD/NBSS&LUP
data, add a moderation queue for community entries, and validate shortlists with partner
agricultural universities.
