import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  CloudSun,
  Lightbulb,
  MapPin,
  RotateCcw,
  Sprout,
  TriangleAlert,
} from "lucide-react";

import PageHeader from "../components/ui/PageHeader";
import Panel from "../components/ui/Panel";
import Badge from "../components/ui/Badge";
import Meter from "../components/ui/Meter";
import Note from "../components/ui/Note";
import ScoreDial from "../components/ui/ScoreDial";
import TiltCard from "../components/ui/TiltCard";
import TraitGrid from "../components/ui/TraitGrid";
import EvidenceBlock from "../components/ui/EvidenceBlock";
import { ErrorState, LoadingRows } from "../components/ui/PageState";
import { SelectField } from "../components/ui/Field";
import useApi from "../hooks/useApi";
import { api } from "../api/client";
import "./Recommendations.css";

const STRESS_OPTIONS = ["Drought", "Flood", "Salinity", "Heat"];

const BAND_TONE = {
  "Strong match": "brand",
  "Good match": "lime",
  "Partial match": "warn",
  "Weak match": "warn",
};

export default function Recommendations() {
  const [searchParams] = useSearchParams();

  const regions = useApi((signal) => api.regions({}, signal), []);
  const filters = useApi((signal) => api.filters(signal), []);

  const [state, setState] = useState(searchParams.get("state") || "");
  const [district, setDistrict] = useState(searchParams.get("district") || "");
  const [crop, setCrop] = useState("All");
  const [stress, setStress] = useState("");
  const [soil, setSoil] = useState("");

  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const states = useMemo(
    () => [...new Set((regions.data || []).map((region) => region.state))],
    [regions.data]
  );

  const districts = useMemo(
    () =>
      (regions.data || [])
        .filter((region) => !state || region.state === state)
        .map((region) => region.district),
    [regions.data, state]
  );

  const selectedRegion = useMemo(
    () =>
      (regions.data || []).find(
        (region) => region.state === state && region.district === district
      ) || (regions.data || []).find((region) => region.state === state),
    [regions.data, state, district]
  );

  useEffect(() => {
    if (!state && states.length) setState(states[0]);
  }, [state, states]);

  useEffect(() => {
    if (district && districts.includes(district)) return;
    if (districts.length) setDistrict(districts[0]);
    else setDistrict("");
  }, [districts, district]);

  const runScoring = async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await api.recommend({
        state,
        district,
        crop,
        stress: stress || null,
        soil_type: soil || null,
        limit: 5,
      });
      setResult(payload);
    } catch (cause) {
      setError(cause.message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setState(states[0] || "");
    setDistrict("");
    setCrop("All");
    setStress("");
    setSoil("");
    setResult(null);
    setError(null);
  };

  return (
    <div className="page recommendations-page">
      <PageHeader
        eyebrow="Climate-responsive seed intelligence"
        title="Variety recommendations"
        description="Describe a district and the conditions you are planning for. The engine compares documented traits with the district's climate and soil profile, then reports its reasoning, the evidence and the uncertainties."
        actions={
          <Badge tone="lime" dot>
            Transparent scoring · 100 points
          </Badge>
        }
      />

      <Panel className="rec-form-panel">
        <div className="rec-form-head">
          <span className="panel-icon">
            <MapPin size={19} />
          </span>
          <div>
            <h2>Describe the growing situation</h2>
            <p>
              District selection sets rainfall, temperature, stress and soil defaults.
              You can override the stress and soil below.
            </p>
          </div>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            runScoring();
          }}
          className="rec-form"
        >
          <div className="rec-fields">
            <SelectField
              label="State"
              value={state}
              onChange={setState}
              options={states}
              placeholder="Select a state"
            />
            <SelectField
              label="District"
              value={district}
              onChange={setDistrict}
              options={districts}
              placeholder="Select a district"
            />
            <SelectField
              label="Crop group"
              value={crop}
              onChange={setCrop}
              options={["All", ...(filters.data?.crops || [])]}
            />
            <SelectField
              label="Climate stress"
              value={stress}
              onChange={setStress}
              options={[
                { value: "", label: "Use district's primary stress" },
                ...STRESS_OPTIONS,
              ]}
            />
            <SelectField
              label="Soil type"
              value={soil}
              onChange={setSoil}
              options={[
                { value: "", label: "Use district's soil" },
                ...(filters.data?.soils || []),
              ]}
            />
          </div>

          {selectedRegion && (
            <div className="rec-context">
              <span>
                <CloudSun size={14} />
                {selectedRegion.district}: {selectedRegion.annual_rainfall_mm} mm
                rainfall, {selectedRegion.avg_temp_c} °C average,{" "}
                {selectedRegion.soil_type}
              </span>
              <Badge stress={selectedRegion.primary_stress}>
                Primary stress: {selectedRegion.primary_stress}
              </Badge>
            </div>
          )}

          <div className="rec-actions">
            <button type="button" className="btn btn-quiet" onClick={resetForm}>
              <RotateCcw size={15} /> Reset
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading || !state}>
              {loading ? "Scoring…" : "Score varieties"}
              {!loading && <ArrowRight size={16} />}
            </button>
          </div>
        </form>
      </Panel>

      {error && <ErrorState message={error} onRetry={runScoring} />}

      {loading && (
        <Panel>
          <LoadingRows rows={3} height={110} />
        </Panel>
      )}

      {!result && !loading && !error && (
        <Panel variant="sunken" className="rec-empty">
          <span className="empty-icon">
            <Lightbulb size={24} />
          </span>
          <h2>Ready when you are</h2>
          <p>
            Choose a district and submit. Each result shows the score components, the
            traits that earned credit, and the data gaps that remain.
          </p>
        </Panel>
      )}

      {result && !loading && (
        <section className="rec-results">
          <div className="rec-results-head">
            <div>
              <p className="eyebrow">Scored against the district profile</p>
              <h2>
                {result.results.length} variet
                {result.results.length === 1 ? "y" : "ies"} for{" "}
                {result.region?.district}, {result.region?.state}
              </h2>
              <p className="muted">
                {result.request.crop === "All" ? "All crop groups" : result.request.crop}{" "}
                · stress:{" "}
                {(result.request.stress || result.region?.primary_stress)?.toLowerCase()}{" "}
                · soil:{" "}
                {(result.request.soil_type || result.region?.soil_type)?.toLowerCase()}
              </p>
            </div>
            <Badge tone="neutral">{result.results.length} results</Badge>
          </div>

          {result.results.length === 0 && (
            <Panel variant="sunken">
              <p className="tiny">
                No variety record matched this district and crop. That is a coverage
                gap in the dataset, not evidence that no suitable variety exists.
              </p>
            </Panel>
          )}

          <div className="result-list scene">
            {result.results.map((item, index) => (
              <TiltCard
                key={item.seed.id}
                className="result-card"
                intensity={3}
              >
                <div className="result-card__head">
                  <span className="result-card__rank">{index + 1}</span>
                  <div className="result-card__title">
                    <h3>{item.seed.name}</h3>
                    <p>
                      {item.seed.crop} · {item.seed.district}, {item.seed.state}
                    </p>
                  </div>
                  <Badge tone={BAND_TONE[item.band] || "neutral"}>{item.band}</Badge>
                  <ScoreDial score={item.score} max={item.breakdown.max_total} />
                </div>

                <div className="result-card__body">
                  <div className="result-card__left">
                    <div className="score-breakdown">
                      <Meter
                        label="Climate tolerance"
                        value={item.breakdown.stress}
                        max={40}
                        display={`${item.breakdown.stress}/40`}
                      />
                      <Meter
                        label="Soil compatibility"
                        value={item.breakdown.soil}
                        max={20}
                        display={`${item.breakdown.soil}/20`}
                      />
                      <Meter
                        label="Agro-climatic zone"
                        value={item.breakdown.zone}
                        max={15}
                        display={`${item.breakdown.zone}/15`}
                      />
                      <Meter
                        label="Rainfall regime"
                        value={item.breakdown.rainfall}
                        max={10}
                        display={`${item.breakdown.rainfall}/10`}
                      />
                      <Meter
                        label="Evidence strength"
                        value={item.breakdown.evidence}
                        max={15}
                        display={`${item.breakdown.evidence}/15`}
                      />
                    </div>
                  </div>

                  <div className="result-card__right">
                    <h4>
                      <CheckCircle2 size={14} /> Why this score
                    </h4>
                    <ul className="reason-list">
                      {item.reasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>

                    <h4>
                      <TriangleAlert size={14} /> Data gaps
                    </h4>
                    {item.gaps.length ? (
                      <ul className="reason-list reason-list--warn">
                        {item.gaps.map((gap) => (
                          <li key={gap}>{gap}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="tiny">No gaps recorded for this stress trait.</p>
                    )}
                  </div>
                </div>

                <div className="result-card__footer">
                  <TraitGrid traits={item.seed.traits} />
                  <EvidenceBlock evidence={item.evidence} compact />
                </div>
              </TiltCard>
            ))}
          </div>

          <Note title="How the score is built">
            Climate tolerance 40 · soil compatibility 20 · agro-climatic zone 15 ·
            rainfall regime 10 · evidence strength 15. Missing traits score zero and
            appear under data gaps. District climate values are 1991–2020 normals, so
            the score screens candidates — it does not replace a field trial or local
            expert review.
          </Note>

          {result.notes.length > 0 && (
            <Panel variant="sunken" className="rec-notes">
              <h3>
                <Sprout size={15} /> Method notes for this query
              </h3>
              <ul>
                {result.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </Panel>
          )}
        </section>
      )}
    </div>
  );
}
