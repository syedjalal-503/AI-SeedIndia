# AI-SeedIndia — 5-slide pitch

**Seed · Climate · Evidence**

## Slide 1 · Problem

India conserves more than **100,000 landraces and traditional varieties** in the National Gene Bank
and has registered **5,346 farmers' varieties**. Nearly **300 superior traditional varieties** are
identified for scale-up. Their drought, flood, salinity and heat tolerance is mostly not recorded in
a searchable form, so a few high-yield hybrids take over while resilient traditional seeds sit
unused.

The gap is not only data. It is **trust**. Existing lists rarely say where a claim came from, how
strong it is, or what is missing. A planner cannot act on an unsourced “drought tolerant” label, and
a breeder cannot see which trait combinations are untested.

## Slide 2 · Solution

**AI-SeedIndia** is a searchable evidence layer between gene-bank records and a stressed field. Its
hero tool is the **Seed Combiner**: a guided way to combine two seeds and see exactly what the
combination is based on.

- **Mode A · Cross two varieties.** Choose crop, district, stress and the traits wanted in the
  offspring. Pick two parents or ask for the best pair. The engine ranks every same-crop pair by
  wanted-trait coverage (35), complementarity (20), origin-climate match (25), soil (10) and evidence
  strength (10).
- **Mode B · Pair two crops.** Choose region, season, soil, stress and primary crop. Get a companion
  crop and traditional variety options, only where a public source supports the pairing.
- Every result carries a **score breakdown**, **evidence panel**, **gaps panel**, **“How sure are
  we?” meter**, risks and a suggested next step.
- Save a shortlist, compare, export a printable one-page report or CSV, and ask the Groq advisor to
  explain the result.
- **Beej Saathi** adds a hands-free voice layer: speak in 11 Indian languages, confirm the extracted
  crop/district/stress, hear the answer and the evidence strength, then say “evidence” or “gaps”.

## Slide 3 · Seed Combiner demo flow (under 60 seconds)

1. **Dashboard** — the scale of the problem, a data-completeness view, and the weakest crops, traits
   and states in the **Data gap leaderboard**. Tap **Start combining seeds**.
2. **Demo mode** loads a salinity-affected coastal scenario: Alappuzha, Kerala; Rice; salinity
   stress; salinity + drought wanted.
3. **Cross view** — Pokkali × Kattuyanam. Pokkali brings high salinity and flood records;
   Kattuyanam brings high drought and a pest record. The score breakdown shows coverage and
   complementarity, and the risks name the different origins.
4. **Evidence and gaps** — both parent sources are visible, but neither has a field trial. The gap
   list says so, the confidence meter stays low/medium, and the suggested next step is a trial plot
   at an ICAR institute or state agricultural university.
5. **Mode B** — switch to “Pair two crops”, choose Jodhpur, Kharif, sandy soil and drought. Pearl
   millet + moth bean appears with its ICAR field-experiment source; an unsourced combination returns
   **“No evidence in dataset”**.
6. **Export PDF** produces the printable one-page Seed Recommendation Report; **CSV** carries the
   scores, evidence and gaps into a review file.
7. **Beej Saathi** — tap the global mic, ask the salinity question in Hindi or Telugu, confirm the
   district and crop it heard, then listen to the answer, its evidence strength and the gaps.

## Slide 4 · Data and evidence approach

- **Schema:** Variety → Traits (type, level, `evidence_id`) → Evidence (source name, type, citation,
  year, strength); Region (zone, rainfall, temperature, soil, salinity, flood/drought risk); Pairing
  (crops, seasons, states, soils, reason, risk, source).
- **Honesty rules:** missing is `Unknown`, never zero tolerance; no invented citations, yields,
  statistics or pairings; every climate claim is labelled **Estimate**; every recommendation shows
  evidence and gaps together; the prototype notice appears once.
- **Register:** 30 well-known varieties across rice, millets, wheat and pulses; 34 estimated district
  profiles; four records with no usable stress rating are explicitly flagged; three companion
  pairings have public sources (ICAR *Annals of Arid Zone* for pearl millet + moth bean; Frontiers
  2024 for finger millet + horse gram; ICRISAT 2012 for rice fallow + horse gram).
- **Path to real data:** JSON now, database later. `data/sources.md` lists NBPGR / National Gene Bank,
  PPV&FRA, ICAR crop institutes, IMD, CWC and NBSS&LUP, with a worked replacement example.
- **AI guardrails:** the Groq key stays on the backend; the prompt restricts the model to supplied
  context, forbids invented traits/yields/sources, limits answers to 150 words, and requires
  “Not in the data.” when a record is absent.

## Slide 5 · Impact

- **Farmers and FPOs:** a shortlist for their own stress, with plain-language reasons, large tap
  targets and a clear “verify locally” message.
- **Plant genetic resource institutes:** an evidence register and gap leaderboard that show exactly
  which crops, traits and states need evaluation first.
- **Breeders:** a stress-aware pair finder that preserves local trait knowledge instead of replacing
  it with an opaque ranking; the stored 8×8 cross lookup keeps familiar outcomes instant.
- **Planners:** district-level screening that can be re-run under rainfall, temperature and salinity
  scenarios, with uncertainty visible.
- **Biodiversity:** turns conserved but unused varieties into searchable, climate-relevant options —
  the stated goal of mapping India's traditional seed diversity to stressed regions.

**Next steps:** attach real accession and trial records, replace estimated climate with IMD/NBSS&LUP
data, add more sourced companion pairings, build a moderation queue for community entries, and
validate shortlists with partner agricultural universities.
