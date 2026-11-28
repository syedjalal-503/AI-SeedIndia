# Data sources and provenance

The platform ships a curated seed set: 34 traditional varieties across 8 crop
groups, 13 states and 16 district climate/soil profiles. Each variety carries an
explicit evidence record so the claim can be traced and challenged.

## Reference institutions

| Layer | Basis |
| --- | --- |
| Variety records | Landrace evaluations and collections by ICAR institutes, state agricultural universities (TNAU, ANGRAU, UAS, OUAT, AAU, MPKV, SKNAU), CAZRI, and community seed-bank records |
| Gene-bank context | NBPGR / National Gene Bank accessions and registered farmers' varieties |
| Climate | India Meteorological Department district climatology, 1991–2020 normals |
| Soil | NBSS regional soil survey summaries (order, texture, pH, organic carbon, drainage) |

## Evidence types used

`Gene bank record` · `Field study` · `Institutional report` · `Community record`

Each record stores a year and a confidence score (0–100) that reflects how
directly the trait is evidenced:

| Confidence | Level | Meaning |
| --- | --- | --- |
| 75–100 | strong | Replicated evaluation or institutional screening |
| 50–74 | moderate | Field study or institutional report with partial coverage |
| 30–49 | limited | Community or farmer record, not systematically evaluated |
| 0–29 | none | Asserted without a traceable source |

## Known gaps

- Trait evidence is uneven across stresses; heat and salinity are documented for
  fewer varieties than drought and flood.
- Several varieties (for example Kalanamak) are recorded for cultural or quality
  reasons rather than stress performance.
- District climate normals are long-period averages. They cannot represent a
  single anomalous season, and variability is exposed separately for that reason.
- Soil attributes are regional summaries, not parcel-level tests.

## Replacing the dataset

The CSVs in `backend/app/data/` are the single ingestion point. Keep the column
headers, add rows, delete `backend/ai_seedindia.db`, and restart the API. For a
production deployment, replace the curated values with NBPGR accession dossiers,
ICAR evaluation reports and district soil health card aggregates, keeping the same
schema so scores remain comparable.
