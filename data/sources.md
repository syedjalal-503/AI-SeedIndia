# Where to get real data for AI-SeedIndia

This prototype ships with 30 placeholder-labelled variety records and 34 estimated region
profiles. Nothing here is a substitute for an accession record or a published trial.
Use the links below to replace the placeholders in `data/varieties.json` and
`data/regions.json`.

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

## 5. How to replace a placeholder record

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
6. Run the app: the gap flags update automatically (no source, single source, no field
   trial, missing trait data, estimated climate).

## 6. What we deliberately do not do

- No invented citations, yields, trial years or accession numbers.
- No climate suitability claim without a source or the `Estimate` label.
- No hidden scoring: every recommendation shows its four components and its gaps.
