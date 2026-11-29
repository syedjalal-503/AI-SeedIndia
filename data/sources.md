# Where to get real data for AI-SeedIndia

This prototype ships with 30 placeholder-labelled variety records, 34 estimated region profiles
and 3 sourced companion pairings. Nothing here is a substitute for an accession record or a
published trial. Four variety records (v06, v07, v12, v16) are explicitly flagged as having no
usable stress rating. Use the links below to replace the placeholders in `data/varieties.json`,
`data/regions.json` and `data/pairings.json`.

## 1. Variety and landrace records

| Source | What it gives you | Where |
| --- | --- | --- |
| ICAR-NBPGR / National Gene Bank | Accession records, passport data, characterisation and evaluation data for conserved landraces | https://www.nbpgr.ernet.in/ · https://www.icar.org.in/ |
| PPV&FRA (Protection of Plant Varieties and Farmers' Rights Authority) | Registered farmers' varieties, essentially derived varieties and their published characteristics | https://plantauthority.gov.in/ |
| ICAR institutes (rice, millets, wheat, pulses) | Crop-specific evaluation trials, stress screening and released traditional types | https://www.icar.org.in/ |
| ICAR-IIRR (Indian Institute of Rice Research) | Rice germplasm evaluation, salinity and submergence screening | https://www.icar-iirr.org/ |
| ICAR-IIMR (Indian Institute of Millets Research) | Millet landrace evaluation and nutrition data | https://www.millets.res.in/ |
| ICAR-IIWBR (Wheat and Barley Research) | Wheat landrace and emmer evaluation | https://iiwbr.org/ |
| ICAR-IIPR (Pulses Research) | Pulse landrace screening for drought and heat | https://www.iipr.res.in/ |
| State agricultural universities | District-level trials, local names and farmer knowledge | e.g. KAU (Kerala), TNAU (Tamil Nadu), ANGRAU (Andhra Pradesh), CCS HAU (Haryana), BAU (Bihar), MPKV (Maharashtra) |
| Bioversity / GENESYS | Global accession-level passport and characterisation data | https://www.genesys-pgr.org/ |
| Community seed banks and FPOs | Farmer-reported traits, local names and use history | Contact state-level seed networks; record as Farmer-reported until verified |

## 2. Registered GI products

The GI Registry publishes the variety description and applicant for products such as
Kalanamak, Gobindobhog, Chak-Hao, Bhalia wheat and Pokkali.
Use the GI application number and year in the `evidence` record:

- https://ipindia.gov.in/ (Geographical Indications Registry)

## 3. Climate data

| Source | What it gives you | Where |
| --- | --- | --- |
| India Meteorological Department (IMD) | District rainfall, temperature normals, extreme events | https://mausam.imd.gov.in/ |
| IMD Pune / Climate Research | Long-period station normals and gridded datasets | https://www.imdpune.gov.in/ |
| ICAR-CRIDA | Drought assessment, district-level drought indicators | https://www.crida.in/ |
| Central Water Commission | Flood forecasts and river basin data | https://cwc.gov.in/ |
| State disaster management authorities | District flood and cyclone history | State portals |

## 4. Soil data

| Source | What it gives you | Where |
| --- | --- | --- |
| NBSS&LUP (ICAR) | Soil series, texture, salinity and sodicity maps | https://www.nbsslup.in/ |
| Soil Health Card portal | District and farm-level soil test summaries | https://soilhealth.dac.gov.in/ |
| ISRIC SoilGrids | Global gridded soil properties at 250 m | https://soilgrids.org/ |
| State soil testing laboratories | Local salinity and pH measurements | State agriculture departments |

## 5. Companion-crop and rotation pairings

Mode B of the Seed Combiner only shows a pairing when a public source is attached. The three
shipped examples are:

| Pairing | Source | What it supports |
| --- | --- | --- |
| Pearl millet + moth bean (Kharif, arid Rajasthan/Gujarat/Haryana) | Singh (2016), *Pearl millet based intercropping in arid zone of Rajasthan*, Annals of Arid Zone, ICAR ePubs — https://epubs.icar.org.in/index.php/AAZ/article/download/65113/27440/163682 | A published field experiment at Mandor comparing pearl millet with moth bean, mung bean and cluster bean |
| Finger millet + horse gram (Kharif, eastern plateau/hill states) | *An evaluation of energy and carbon budgets in diverse cropping systems for sustainable diversification of rainfed uplands in India's eastern hill and plateau region*, Frontiers in Sustainable Food Systems (2024), DOI 10.3389/fsufs.2024.1340638 | A three-year cropping-system comparison recommending millet-based diversification, including finger millet + horse gram |
| Rice fallow + horse gram (Rabi, eastern India) | *Role of Pulses in Sustaining Agricultural Productivity in the Rainfed Rice Fallow Lands* (2012), ICRISAT — https://oar.icrisat.org/6150/1/Role_of_pulses_spande_et.al.2012.pdf | A review listing horse gram as suitable for rice fallows in Odisha, West Bengal, Bihar, Chhattisgarh, Jharkhand and other states |

To add a pairing, copy the object shape in `data/pairings.json`. The source must be public and
attributable. A pairing without a source should not be added to fill an empty result; the app is
designed to show **“No evidence in dataset”**.

## 6. How to replace a placeholder record

1. Open `data/varieties.json`.
2. Find the variety and its `evidence` array.
3. Replace the evidence entry with a real source:

```json
{
  "id": "ev-v01-1",
  "source_name": "ICAR-NBPGR accession IC 123456 evaluation note",
  "source_type": "Government record",
  "citation": "Accession IC 123456, salinity score 7/9 in the 2024 evaluation.",
  "url": "https://example.org/record",
  "year": 2024,
  "strength": "Field-trial verified"
}
```

4. Point the trait at that evidence id and set the level honestly. If the trial only
   screened 20 accessions, say so in `citation`. If you cannot find a source, leave the
   level as `Unknown` and keep the gap visible.
5. Add a region record in `data/regions.json` with real IMD/NBSS&LUP values and change
   `source_type` from `Estimate` to the real source type.
6. Add a companion pairing in `data/pairings.json` only if a public source supports it, with the
   source name, citation, URL and year.
7. Run the app: the gap flags update automatically (no source, single source, no field
   trial, missing trait data, estimated climate, unsourced pairing).

## 7. What we deliberately do not do

- No invented citations, yields, trial years or accession numbers.
- No climate suitability claim without a source or the `Estimate` label.
- No hidden scoring: every recommendation shows its four components and its gaps.
