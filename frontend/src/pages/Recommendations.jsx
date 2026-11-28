import { useMemo, useState } from "react";
import {
  Lightbulb,
  MapPin,
  Sprout,
  CloudSun,
  ShieldAlert,
  Info,
  ArrowRight,
  RotateCcw,
} from "lucide-react";
import "./Recommendations.css";

// Entirely synthetic records for demonstrating the scoring workflow.
// Replace these with source-verified seed records before making real recommendations.
const demoCandidates = [
  {
    id: "demo-rice-a",
    name: "Synthetic rice candidate A",
    crop: "Rice",
    regions: ["Telangana", "Odisha"],
    stresses: ["Drought"],
    soils: ["Red Soil", "Loamy Soil"],
    confidence: 35,
  },
  {
    id: "demo-rice-b",
    name: "Synthetic rice candidate B",
    crop: "Rice",
    regions: ["Kerala", "Tamil Nadu"],
    stresses: ["Flood"],
    soils: ["Alluvial Soil", "Clay Soil"],
    confidence: 30,
  },
  {
    id: "demo-rice-c",
    name: "Synthetic rice candidate C",
    crop: "Rice",
    regions: ["Rajasthan", "Telangana"],
    stresses: ["Heat"],
    soils: ["Sandy Soil", "Red Soil"],
    confidence: 25,
  },
  {
    id: "demo-millet-a",
    name: "Synthetic millet candidate A",
    crop: "Millet",
    regions: ["Rajasthan", "Telangana"],
    stresses: ["Drought", "Heat"],
    soils: ["Sandy Soil", "Red Soil"],
    confidence: 35,
  },
  {
    id: "demo-millet-b",
    name: "Synthetic millet candidate B",
    crop: "Millet",
    regions: ["Odisha", "Kerala"],
    stresses: ["Flood"],
    soils: ["Alluvial Soil", "Clay Soil"],
    confidence: 25,
  },
  {
    id: "demo-pulse-a",
    name: "Synthetic pulse candidate A",
    crop: "Pulses",
    regions: ["Telangana", "Rajasthan"],
    stresses: ["Drought", "Heat"],
    soils: ["Red Soil", "Sandy Soil"],
    confidence: 30,
  },
];

const initialForm = {
  state: "Telangana",
  district: "Mahabubnagar",
  crop: "Rice",
  stress: "Drought",
  soil: "Red Soil",
};

function calculateDemoScore(candidate, form) {
  const climateMatch = candidate.stresses.includes(form.stress) ? 40 : 15;
  const soilMatch = candidate.soils.includes(form.soil) ? 25 : 10;
  const regionMatch = candidate.regions.includes(form.state) ? 20 : 8;

  // The remaining 15 points represent a placeholder trait component.
  // No verified trait evidence is available in this prototype.
  const traitComponent = 0;

  return {
    score: climateMatch + soilMatch + regionMatch + traitComponent,
    climateMatch,
    soilMatch,
    regionMatch,
    traitComponent,
  };
}

export default function Recommendations() {
  const [form, setForm] = useState(initialForm);
  const [hasSubmitted, setHasSubmitted] = useState(false);

  const updateField = (field, value) => {
    setForm((previous) => ({ ...previous, [field]: value }));
  };

  const results = useMemo(() => {
    return demoCandidates
      .filter((candidate) => candidate.crop === form.crop)
      .map((candidate) => ({
        ...candidate,
        breakdown: calculateDemoScore(candidate, form),
      }))
      .sort((a, b) => b.breakdown.score - a.breakdown.score);
  }, [form]);

  const handleSubmit = (event) => {
    event.preventDefault();
    setHasSubmitted(true);
  };

  const resetForm = () => {
    setForm(initialForm);
    setHasSubmitted(false);
  };

  return (
    <div className="recommendations-page">
      <div className="recommendations-heading">
        <div>
          <p className="eyebrow">CLIMATE-RESPONSIVE SEED INTELLIGENCE</p>
          <h1>
            AI Seed Recommendations <Lightbulb size={27} />
          </h1>
          <p>
            Explore how regional conditions can be compared with candidate
            traditional seed records.
          </p>
        </div>
        <span className="demo-chip">Demo scoring · Synthetic data</span>
      </div>

      <div className="recommendation-warning">
        <ShieldAlert size={21} />
        <div>
          <strong>Prototype results — not agricultural advice</strong>
          <p>
            All candidate profiles and scores on this page are synthetic. They
            demonstrate the recommendation workflow and must not be used to
            select seeds for cultivation.
          </p>
        </div>
      </div>

      <section className="recommendation-form-panel">
        <div className="recommendation-section-title">
          <div className="form-title-icon">
            <MapPin size={20} />
          </div>
          <div>
            <h2>Describe your region</h2>
            <p>Enter the conditions you want to evaluate.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="recommendation-fields">
            <label>
              State
              <select
                value={form.state}
                onChange={(e) => updateField("state", e.target.value)}
              >
                <option>Telangana</option>
                <option>Andhra Pradesh</option>
                <option>Kerala</option>
                <option>Tamil Nadu</option>
                <option>Odisha</option>
                <option>Rajasthan</option>
              </select>
            </label>

            <label>
              District
              <input
                value={form.district}
                onChange={(e) => updateField("district", e.target.value)}
                placeholder="Enter district"
                required
              />
            </label>

            <label>
              Crop
              <select
                value={form.crop}
                onChange={(e) => updateField("crop", e.target.value)}
              >
                <option>Rice</option>
                <option>Millet</option>
                <option>Pulses</option>
              </select>
            </label>

            <label>
              Climate stress
              <select
                value={form.stress}
                onChange={(e) => updateField("stress", e.target.value)}
              >
                <option>Drought</option>
                <option>Heat</option>
                <option>Flood</option>
              </select>
            </label>

            <label>
              Soil type
              <select
                value={form.soil}
                onChange={(e) => updateField("soil", e.target.value)}
              >
                <option>Red Soil</option>
                <option>Black Soil</option>
                <option>Alluvial Soil</option>
                <option>Clay Soil</option>
                <option>Sandy Soil</option>
                <option>Loamy Soil</option>
              </select>
            </label>
          </div>

          <div className="recommendation-form-actions">
            <button type="button" className="reset-button" onClick={resetForm}>
              <RotateCcw size={16} /> Reset
            </button>
            <button type="submit" className="generate-button">
              Generate demo results <ArrowRight size={17} />
            </button>
          </div>
        </form>
      </section>

      {hasSubmitted && (
        <section className="recommendation-results">
          <div className="results-heading">
            <div>
              <p className="eyebrow">DEMO ANALYSIS</p>
              <h2>Candidate comparison</h2>
              <p>
                {form.crop} · {form.district}, {form.state} · {form.stress}
              </p>
            </div>
            <span className="results-count">
              {results.length} synthetic candidates
            </span>
          </div>

          {results.length > 0 ? (
            <div className="candidate-list">
              {results.map((candidate, index) => (
                <article className="candidate-card" key={candidate.id}>
                  <div className="candidate-top">
                    <div className="candidate-number">{index + 1}</div>
                    <div className="candidate-name">
                      <h3>{candidate.name}</h3>
                      <span>{candidate.crop} · Synthetic record</span>
                    </div>
                    <div className="candidate-score">
                      <strong>{candidate.breakdown.score}/85</strong>
                      <span>Demo score</span>
                    </div>
                  </div>

                  <div className="score-track">
                    <div
                      className="score-fill"
                      style={{
                        width: `${(candidate.breakdown.score / 100) * 100}%`,
                      }}
                    />
                  </div>

                  <div className="candidate-metrics">
                    <div>
                      <span>Climate component</span>
                      <strong>{candidate.breakdown.climateMatch}/40</strong>
                    </div>
                    <div>
                      <span>Soil component</span>
                      <strong>{candidate.breakdown.soilMatch}/25</strong>
                    </div>
                    <div>
                      <span>Region component</span>
                      <strong>{candidate.breakdown.regionMatch}/20</strong>
                    </div>
                    <div>
                      <span>Verified traits</span>
                      <strong>0/15</strong>
                    </div>
                  </div>

                  <div className="confidence-row">
                    <ShieldAlert size={16} />
                    <span>Demo evidence confidence</span>
                    <strong>{candidate.confidence}%</strong>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="no-candidates">
              <Sprout size={28} />
              <h3>No demo candidates for this crop</h3>
              <p>Choose another crop to explore the sample records.</p>
            </div>
          )}

          <div className="methodology-note">
            <Info size={19} />
            <div>
              <strong>How this demo score is calculated</strong>
              <p>
                Climate component: up to 40 points. Soil component: up to 25.
                Region component: up to 20. Verified trait component: up to 15.
                The current prototype has no verified trait data, so that
                component remains zero. The displayed score is out of 85
                available demo points, not a validated suitability percentage.
              </p>
            </div>
          </div>
        </section>
      )}

      {!hasSubmitted && (
        <div className="recommendation-empty">
          <div className="empty-icon">
            <CloudSun size={28} />
          </div>
          <h2>Ready to explore seed candidates?</h2>
          <p>
            Select your region and conditions, then generate a demo comparison.
          </p>
        </div>
      )}
    </div>
  );
}
