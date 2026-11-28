# AgriCycle — feature brief

> Saved from the original feature request. Implementation status is mapped at the
> end; the brief itself is kept unchanged so the scope can be checked later.

## Build a New Feature: AgriCycle – Smart Intercropping & Agricultural Waste Management

### 1. Main Objective

Build an intelligent agricultural system that helps farmers:

- Grow two or more compatible crops on the same piece of land through intercropping or other suitable multiple-cropping systems.
- Make better use of available land, water and soil nutrients.
- Identify agricultural waste generated from each crop.
- Convert suitable agricultural waste into useful resources such as compost, vermicompost, mulch, biogas feedstock and biochar.
- Reuse appropriate processed organic materials in farming.
- Reduce agricultural waste and improve resource efficiency.

The main concept is to connect **multiple-crop agriculture with agricultural waste management in one integrated system**.

### 2. Feature Modules

#### A. Smart Crop Combination Planner

Inputs: available land area, main crop, location (state and district), soil type, water availability, growing season, desired secondary crop.

For every recommendation, display:

- Main crop and intercrop.
- Why the crops may be compatible.
- Suggested planting arrangement and spacing, when supported by evidence.
- Water and nutrient competition considerations.
- Potential benefits and risks.
- Suitability for the selected location and season.

#### B. Agricultural Waste Identification

After selecting the crops, automatically display the residue types they generate. Examples: rice → straw, husk, bran; wheat → straw, chaff; maize → stalks, leaves, cobs; sugarcane → bagasse and trash; pulses → stalks and husks; vegetables → leaves, stems and rejected plant material.

Allow farmers to enter the estimated quantity of each residue.

#### C. AI Waste-to-Wealth Recommendation Engine

Recommend ways to reuse each waste type: composting, vermicomposting, mulching, biogas, biochar, livestock feed only where safe, and other locally suitable reuse. For each method show suitable materials, processing requirements, approximate duration, equipment needed, benefits, and safety precautions/limitations. Do not recommend unsafe or unsuitable conversions.

#### D. Circular Agriculture Planner

Visual workflow: crop cultivation → residue generation → waste classification → waste processing → organic resource recovery → reuse in farming. Show which residues can be reused directly and which need processing first.

#### E. Farm Impact Dashboard

Show total residue generated, quantity reused, quantity unused, estimated compost production, organic material returned, fertiliser savings where data exists, and the recycling percentage. Clearly distinguish measured values from estimates.

### 3. Interactive User Interface

Modern, responsive dashboard using React; agricultural green and earth tones; cards, charts and tables; Lucide icons; interactive forms; farmer-friendly language; a sidebar item called **AgriCycle** with a recycling or leaf icon.

### 4. AI Recommendation Intelligence

The engine considers crop compatibility, climate and location, soil, water, season, residue type, quantity, processing feasibility and reuse opportunities. Rule-based initially; an LLM can optionally explain results. Every recommendation explains why and identifies missing information. Never fabricate compatibility, yield, profit, nutrient values or conversion quantities. Label synthetic/demo data and estimates. Provide evidence sources where possible.

### 5. Backend Requirements

Use the existing FastAPI and SQLite backend. Models for farm profiles, crop combinations, crop residue records, waste processing recommendations, resource reuse records and farm impact measurements. Endpoints:

- `POST /api/agricycle/farms`
- `GET /api/agricycle/farms`
- `POST /api/agricycle/crop-plan`
- `POST /api/agricycle/waste-analysis`
- `GET /api/agricycle/recommendations/{farm_id}`
- `POST /api/agricycle/waste-records`
- `GET /api/agricycle/impact/{farm_id}`

Follow the existing architecture; do not break Seed Breeding, Climate Map, Dashboard or AI Recommendations.

### 6. Important Functional Requirement

The crop combination and waste management systems must work together as one connected workflow: analyse the combination → identify residues from both crops → enter actual quantities → recommend management methods → estimate useful resources → show reuse → show overall recycling impact.

### 7. Development Instructions

Inspect the project first; reuse existing components, styling and API configuration; do not recreate the project or remove features; include loading states, error handling and input validation; implement incrementally and explain how to test each stage.

**Final goal:** demonstrate how a farmer can cultivate compatible crops on the same land, manage the residues they generate, convert suitable waste into useful resources and create a circular farming system with measurable environmental and economic indicators.

---

## How this brief is implemented

| Brief | Implementation |
| --- | --- |
| A. Crop combination planner | `POST /api/agricycle/crop-plan`; `services/agricycle_engine.py` scores pairing (30), water (15), season (10), soil (15), residue synergy (15) and climate (15). `arrangement` is returned only for the 21 pairs in `PAIR_PATTERNS`; otherwise a data gap is reported. |
| B. Waste identification | `POST /api/agricycle/waste-analysis` returns the residue streams of both planned crops, each with its typical share and notes. Quantities are entered by the user. |
| C. Waste-to-wealth | Seven methods in `services/agricycle_catalog.py`; each residue is matched only with methods recorded for it. Requirements, duration, benefits and safety limits are returned. Fodder is recommended only for residues with a feed route. |
| D. Circular planner | `circular_flow` in the waste-analysis response (six stages), rendered as a connected flow on the page. Direct vs process classification follows the recommended method. |
| E. Impact dashboard | `GET /api/agricycle/impact/{farm_id}`; `measured_values` marks estimates, and fertiliser savings are explicitly not claimed. Recycling % is a planning indicator. |
| UI | `frontend/src/pages/AgriCycle.jsx` + `AgriCycle.css`, sidebar entry with a `Recycle` icon, existing design-system components (this project has no Tailwind; introducing it would conflict with the existing CSS token system). |
| Backend | New SQLite tables `agricycle_farms`, `agricycle_crop_plans`, `agricycle_residues`, `agricycle_waste_recommendations`, `agricycle_reuse_records`; existing seed and region tables untouched. |
| Explainable, non-fabricated output | Every combination returns `reasons`, `risks`, `gaps`; every method returns `rationale` and `evidence`; output masses are labelled estimates derived from assumed conversion ratios. |
