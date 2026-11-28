import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  CircleDashed,
  Factory,
  Leaf,
  MapPin,
  Package,
  Recycle,
  RotateCcw,
  Sprout,
  TriangleAlert,
  Wheat,
} from "lucide-react";

import PageHeader from "../components/ui/PageHeader";
import Panel from "../components/ui/Panel";
import Badge from "../components/ui/Badge";
import Meter from "../components/ui/Meter";
import Note from "../components/ui/Note";
import ScoreDial from "../components/ui/ScoreDial";
import TiltCard from "../components/ui/TiltCard";
import { ErrorState, LoadingRows } from "../components/ui/PageState";
import { SelectField, TextField } from "../components/ui/Field";
import useApi from "../hooks/useApi";
import { api } from "../api/client";
import "./AgriCycle.css";

const STEPS = [
  { title: "Farm profile", detail: "Location, soil, water and season" },
  { title: "Crop combination", detail: "Main crop plus a compatible intercrop" },
  { title: "Residues & reuse", detail: "Quantities and processing methods" },
  { title: "Circular impact", detail: "What returns to the farm" },
];

const SCORE_PARTS = [
  ["pairing", "Pairing mechanism"],
  ["water", "Water fit"],
  ["season", "Season fit"],
  ["soil", "Soil fit"],
  ["residue_synergy", "Residue synergy"],
  ["climate", "Climate fit"],
];

const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

const emptyFarm = {
  name: "Sample farm",
  state: "",
  district: "",
  land_area_ha: "2.5",
  soil_type: "",
  water_availability: "Medium",
  season: "Kharif",
};

export default function AgriCycle() {
  const options = useApi((signal) => api.agricycleOptions(signal), []);
  const regions = useApi((signal) => api.regions({}, signal), []);
  const farms = useApi((signal) => api.farms(signal), []);

  const [farm, setFarm] = useState(null);
  const [farmForm, setFarmForm] = useState(emptyFarm);
  const [showFarmForm, setShowFarmForm] = useState(true);
  const [mainCrop, setMainCrop] = useState("Maize");
  const [preferred, setPreferred] = useState("");
  const [combinations, setCombinations] = useState([]);
  const [showAllCombos, setShowAllCombos] = useState(false);
  const [plan, setPlan] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [quantities, setQuantities] = useState({});
  const [impact, setImpact] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState(null);

  const states = useMemo(
    () => [...new Set((regions.data || []).map((region) => region.state))],
    [regions.data]
  );

  const districts = useMemo(
    () =>
      (regions.data || [])
        .filter((region) => !farmForm.state || region.state === farmForm.state)
        .map((region) => region.district),
    [regions.data, farmForm.state]
  );

  const selectedRegion = useMemo(
    () =>
      (regions.data || []).find(
        (region) =>
          region.state === farmForm.state && region.district === farmForm.district
      ),
    [regions.data, farmForm.state, farmForm.district]
  );

  const crops = options.data?.crops || [];

  useEffect(() => {
    if (!farmForm.state && states.length) {
      setFarmForm((previous) => ({
        ...previous,
        state: states.includes("Telangana") ? "Telangana" : states[0],
      }));
    }
  }, [states, farmForm.state]);

  useEffect(() => {
    if (farmForm.district && districts.includes(farmForm.district)) return;
    setFarmForm((previous) => ({ ...previous, district: districts[0] || "" }));
  }, [districts, farmForm.district]);

  const pickDistrict = (district) => {
    const region = (regions.data || []).find(
      (entry) => entry.state === farmForm.state && entry.district === district
    );
    setFarmForm((previous) => ({
      ...previous,
      district,
      soil_type: region?.soil_type || previous.soil_type,
    }));
  };

  const loadImpact = async (farmId) => {
    try {
      setImpact(await api.farmImpact(farmId));
    } catch {
      setImpact(null);
    }
  };

  const resetPlanState = () => {
    setPlan(null);
    setAnalysis(null);
    setCombinations([]);
    setQuantities({});
  };

  const submitFarm = async (event) => {
    event.preventDefault();
    setError(null);
    setBusy("farm");
    try {
      const created = await api.createFarm({
        ...farmForm,
        land_area_ha: Number(farmForm.land_area_ha),
      });
      setFarm(created);
      resetPlanState();
      setShowFarmForm(false);
      setImpact(null);
      await loadImpact(created.id);
      farms.reload();
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy("");
    }
  };

  const useSavedFarm = async (saved) => {
    setFarm(saved);
    setFarmForm({
      name: saved.name,
      state: saved.state,
      district: saved.district,
      land_area_ha: String(saved.land_area_ha),
      soil_type: saved.soil_type || "",
      water_availability: saved.water_availability,
      season: saved.season,
    });
    setShowFarmForm(false);
    resetPlanState();
    setImpact(null);
    setError(null);
    await loadImpact(saved.id);
  };

  const findCombinations = async () => {
    if (!farm) return;
    setError(null);
    setBusy("plan");
    try {
      const result = await api.cropPlan({
        farm_id: farm.id,
        main_crop: mainCrop,
        intercrop: preferred || null,
      });
      setCombinations(result.combinations);
      setPlan(result.plan);
      setAnalysis(null);
      setQuantities({});
      setShowAllCombos(false);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy("");
    }
  };

  const choosePair = async (combination) => {
    if (!farm) return;
    setError(null);
    setBusy(`pair-${combination.intercrop}`);
    try {
      const result = await api.cropPlan({
        farm_id: farm.id,
        main_crop: combination.main_crop,
        intercrop: combination.intercrop,
      });
      setPlan(result.plan);
      setCombinations(result.combinations);
      const waste = await api.wasteAnalysis(result.plan.id);
      setAnalysis(waste);
      setQuantities(
        Object.fromEntries(
          waste.residues.map((residue) => [
            `${residue.crop}|${residue.residue_type}`,
            residue.quantity_kg ?? "",
          ])
        )
      );
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy("");
    }
  };

  const saveResidues = async () => {
    if (!plan || !analysis) return;
    const records = analysis.residues
      .map((residue) => ({
        crop: residue.crop,
        residue_type: residue.residue_type,
        quantity_kg: Number(
          quantities[`${residue.crop}|${residue.residue_type}`] || 0
        ),
      }))
      .filter((record) => record.quantity_kg > 0);

    if (!records.length) {
      setError("Enter a quantity for at least one residue stream to run the waste analysis.");
      return;
    }

    setError(null);
    setBusy("waste");
    try {
      const result = await api.saveWasteRecords({ plan_id: plan.id, records });
      setAnalysis(result);
      setQuantities(
        Object.fromEntries(
          result.residues.map((residue) => [
            `${residue.crop}|${residue.residue_type}`,
            residue.quantity_kg ?? "",
          ])
        )
      );
      await loadImpact(plan.farm_id);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy("");
    }
  };

  const totalEntered = analysis
    ? analysis.residues.reduce(
        (sum, residue) =>
          sum + Number(quantities[`${residue.crop}|${residue.residue_type}`] || 0),
        0
      )
    : 0;

  const hasSavedResidues = Boolean(
    analysis?.residues.some((residue) => residue.quantity_kg)
  );

  const activeStep = !farm ? 0 : !plan ? 1 : !hasSavedResidues ? 2 : 3;
  const visibleCombinations = showAllCombos ? combinations : combinations.slice(0, 4);

  if (options.loading && !options.data) {
    return (
      <div className="page">
        <PageHeader
          eyebrow="Circular agriculture"
          title="AgriCycle"
          description="Loading intercropping and residue-management options…"
        />
        <Panel>
          <LoadingRows rows={3} height={96} />
        </Panel>
      </div>
    );
  }

  if (options.error) {
    return (
      <div className="page">
        <PageHeader eyebrow="Circular agriculture" title="AgriCycle" />
        <ErrorState message={options.error} onRetry={options.reload} />
      </div>
    );
  }

  return (
    <div className="page agricycle-page">
      <PageHeader
        eyebrow="Circular agriculture"
        title="AgriCycle — grow two crops, reuse every residue"
        description="Plan a compatible intercrop for your district, record the residues the pair generates, and turn them into compost, mulch, biochar, biogas feedstock or fodder. Every number is either what you entered or a clearly labelled estimate."
        actions={
          <Badge tone="lime" dot>
            Rule-based · evidence stated
          </Badge>
        }
      />

      <ol className="step-rail">
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            className={`step-chip ${index === activeStep ? "is-active" : ""} ${
              index < activeStep ? "is-done" : ""
            }`}
          >
            <span className="step-chip__index">
              {index < activeStep ? <CheckCircle2 size={15} /> : index + 1}
            </span>
            <span>
              <strong>{step.title}</strong>
              <em>{step.detail}</em>
            </span>
          </li>
        ))}
      </ol>

      {error && <ErrorState message={error} onRetry={() => setError(null)} />}

      {/* ---------------- 1. farm ---------------- */}
      <Panel
        title="1 · Farm profile"
        description="District selection loads the climate and soil profile used for scoring. Nothing is assumed about your farm's yield or income."
        icon={MapPin}
        action={
          farm && !showFarmForm ? (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setShowFarmForm(true)}
            >
              <RotateCcw size={15} /> Change farm
            </button>
          ) : null
        }
      >
        {farm && !showFarmForm ? (
          <div className="farm-summary">
            <div>
              <strong>{farm.name}</strong>
              <span>
                {farm.district}, {farm.state} · {farm.land_area_ha} ha ·{" "}
                {farm.soil_type || "soil not set"} · {farm.water_availability.toLowerCase()} water ·{" "}
                {farm.season}
              </span>
            </div>
            <Badge tone="brand" dot>
              Farm #{farm.id}
            </Badge>
          </div>
        ) : (
          <form className="farm-form" onSubmit={submitFarm}>
            <div className="farm-fields">
              <TextField
                label="Farm name"
                value={farmForm.name}
                onChange={(value) => setFarmForm({ ...farmForm, name: value })}
                placeholder="e.g. Kowdi FPO plot 3"
                required
              />
              <SelectField
                label="State"
                value={farmForm.state}
                onChange={(value) =>
                  setFarmForm({ ...farmForm, state: value, district: "" })
                }
                options={states}
                placeholder="Select a state"
              />
              <SelectField
                label="District"
                value={farmForm.district}
                onChange={pickDistrict}
                options={districts}
                placeholder="Select a district"
              />
              <label className="field">
                <span>Land area (hectares)</span>
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={farmForm.land_area_ha}
                  onChange={(event) =>
                    setFarmForm({ ...farmForm, land_area_ha: event.target.value })
                  }
                  required
                />
              </label>
              <SelectField
                label="Soil type"
                value={farmForm.soil_type}
                onChange={(value) => setFarmForm({ ...farmForm, soil_type: value })}
                options={options.data?.soils || []}
                placeholder="Select a soil"
              />
              <SelectField
                label="Water availability"
                value={farmForm.water_availability}
                onChange={(value) =>
                  setFarmForm({ ...farmForm, water_availability: value })
                }
                options={options.data?.water_levels || []}
              />
              <SelectField
                label="Growing season"
                value={farmForm.season}
                onChange={(value) => setFarmForm({ ...farmForm, season: value })}
                options={options.data?.seasons || []}
              />
            </div>

            {selectedRegion && (
              <div className="farm-context">
                <span>
                  <Wheat size={14} />
                  {selectedRegion.district}: {selectedRegion.annual_rainfall_mm} mm rainfall,{" "}
                  {selectedRegion.avg_temp_c} °C average, {selectedRegion.soil_type}
                </span>
                <Badge stress={selectedRegion.primary_stress}>
                  Primary stress: {selectedRegion.primary_stress}
                </Badge>
                <Badge tone="neutral">{selectedRegion.agro_climatic_zone}</Badge>
              </div>
            )}

            <div className="farm-actions">
              {farms.data?.length > 0 && (
                <span className="tiny">
                  Or resume an existing farm:{" "}
                  {farms.data.slice(0, 3).map((saved) => (
                    <button
                      key={saved.id}
                      type="button"
                      className="link-button"
                      onClick={() => useSavedFarm(saved)}
                    >
                      {saved.name}
                    </button>
                  ))}
                </span>
              )}
              <button
                type="submit"
                className="btn btn-primary"
                disabled={busy === "farm" || !farmForm.state || !farmForm.district}
              >
                {busy === "farm" ? "Creating farm…" : "Create farm profile"}
                {busy !== "farm" && <ArrowRight size={16} />}
              </button>
            </div>
          </form>
        )}
      </Panel>

      {/* ---------------- 2. crop combination ---------------- */}
      {farm && (
        <Panel
          title="2 · Smart crop combination planner"
          description="Pick the main crop. The engine ranks intercrops that fit this district's stress, soil, water and season — and states the risks where the fit is weak."
          icon={Sprout}
        >
          <div className="planner-controls">
            <SelectField
              label="Main crop"
              value={mainCrop}
              onChange={setMainCrop}
              options={crops.map((crop) => crop.name)}
            />
            <SelectField
              label="Preferred intercrop (optional)"
              value={preferred}
              onChange={setPreferred}
              options={[
                { value: "", label: "Let the engine rank all options" },
                ...crops
                  .filter((crop) => crop.name !== mainCrop)
                  .map((crop) => crop.name),
              ]}
            />
            <button
              type="button"
              className="btn btn-primary"
              onClick={findCombinations}
              disabled={busy === "plan"}
            >
              {busy === "plan" ? "Scoring…" : "Find combinations"}
              {busy !== "plan" && <ArrowRight size={16} />}
            </button>
          </div>

          {plan && (
            <div className="chosen-plan">
              <Badge tone="lime">Current plan</Badge>
              <strong>
                {plan.main_crop} + {plan.intercrop}
              </strong>
              <span>
                {plan.area_ha} ha total · {plan.main_area_ha} ha main ·{" "}
                {plan.intercrop_area_ha} ha intercrop · scored {plan.score}/100
              </span>
            </div>
          )}

          {combinations.length > 0 && (
            <>
              <div className="combo-grid scene">
                {visibleCombinations.map((combination) => (
                  <TiltCard
                    key={combination.intercrop}
                    className={`combo-card ${
                      plan?.intercrop === combination.intercrop ? "is-chosen" : ""
                    }`}
                    intensity={4}
                  >
                    <div className="combo-card__head">
                      <div>
                        <h3>
                          {combination.main_crop} + {combination.intercrop}
                        </h3>
                        <p>{combination.arrangement || "No row ratio recorded"}</p>
                      </div>
                      <ScoreDial score={combination.score} label="Combination fit" />
                    </div>

                    <div className="combo-card__meta">
                      <Badge
                        tone={
                          combination.band === "Strong fit"
                            ? "brand"
                            : combination.band === "Good fit"
                            ? "lime"
                            : "warn"
                        }
                      >
                        {combination.band}
                      </Badge>
                      <span className="tiny">30 + 15 + 10 + 15 + 15 + 15 points</span>
                    </div>

                    <ul className="combo-reasons">
                      {combination.reasons.slice(0, 3).map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>

                    {combination.risks.length > 0 && (
                      <div className="combo-risks">
                        <h4>
                          <TriangleAlert size={13} /> Risks to manage
                        </h4>
                        <ul>
                          {combination.risks.map((risk) => (
                            <li key={risk}>{risk}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {combination.gaps.length > 0 && (
                      <p className="combo-gap">
                        <CircleDashed size={13} /> {combination.gaps[0]}
                      </p>
                    )}

                    <button
                      type="button"
                      className={`btn ${
                        plan?.intercrop === combination.intercrop
                          ? "btn-ghost"
                          : "btn-primary"
                      } combo-card__cta`}
                      onClick={() => choosePair(combination)}
                      disabled={busy === `pair-${combination.intercrop}`}
                    >
                      {busy === `pair-${combination.intercrop}`
                        ? "Loading residues…"
                        : plan?.intercrop === combination.intercrop
                        ? "Reload residues"
                        : "Use this combination"}
                      <ArrowRight size={15} />
                    </button>
                  </TiltCard>
                ))}
              </div>

              {combinations.length > 4 && (
                <button
                  type="button"
                  className="btn btn-quiet combo-more"
                  onClick={() => setShowAllCombos((value) => !value)}
                >
                  {showAllCombos
                    ? "Show top 4"
                    : `Show all ${combinations.length} combinations`}
                </button>
              )}
            </>
          )}

          {!combinations.length && (
            <p className="tiny planner-hint">
              Choose a main crop and search. The engine compares every catalogue crop with
              the farm's district profile, then explains the score.
            </p>
          )}
        </Panel>
      )}

      {/* ---------------- 3. residues ---------------- */}
      {plan && analysis && (
        <Panel
          title="3 · Residue streams and quantities"
          description="These are the residue types this pair typically leaves in the field. Enter your own estimated quantities in kilograms — they are stored as entered, not estimated."
          icon={Package}
        >
          <div className="residue-list">
            {analysis.residues.map((residue) => {
              const key = `${residue.crop}|${residue.residue_type}`;
              const value = quantities[key] ?? "";
              const recommended = residue.methods[0];
              const output =
                recommended?.estimated_output_kg && Number(value) > 0
                  ? recommended.estimated_output_kg
                  : null;
              return (
                <div className="residue-row" key={key}>
                  <div className="residue-row__name">
                    <strong>{residue.residue_type}</strong>
                    <span>
                      {residue.crop} · about {residue.share_pct}% of this crop's residue mass
                    </span>
                    <em>{residue.note}</em>
                  </div>
                  <div className="residue-row__flags">
                    {residue.direct_reuse ? (
                      <Badge tone="lime">Direct reuse possible</Badge>
                    ) : (
                      <Badge tone="warn">Process first</Badge>
                    )}
                  </div>
                  <label className="residue-row__qty">
                    <span>Quantity (kg)</span>
                    <input
                      type="number"
                      min="0"
                      step="10"
                      value={value}
                      placeholder="0"
                      onChange={(event) =>
                        setQuantities((previous) => ({
                          ...previous,
                          [key]: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <div className="residue-row__method">
                    {recommended ? (
                      <>
                        <span className="tiny">Recommended reuse</span>
                        <strong>{recommended.label}</strong>
                        <em>
                          {output
                            ? `≈ ${number.format(output)} kg ${recommended.output_label.toLowerCase()}`
                            : "Enter a quantity to estimate output"}
                        </em>
                      </>
                    ) : (
                      <span className="tiny">No method recorded</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="residue-actions">
            <span className="tiny">
              Total entered: <strong>{number.format(totalEntered)} kg</strong>
              {totalEntered > 0 && " (your estimate, not a measurement)"}
            </span>
            <button
              type="button"
              className="btn btn-primary"
              onClick={saveResidues}
              disabled={busy === "waste"}
            >
              {busy === "waste" ? "Saving and analysing…" : "Save residues & analyse"}
              {busy !== "waste" && <Recycle size={16} />}
            </button>
          </div>
        </Panel>
      )}

      {/* ---------------- 4. waste to wealth ---------------- */}
      {analysis && (
        <Panel
          title="4 · Waste-to-wealth recommendations"
          description="Each residue is matched only with methods the catalogue records for it. Requirements, duration and safety limits are shown before you commit."
          icon={Factory}
        >
          <div className="method-grid">
            {analysis.residues.map((residue) => {
              const recommended = residue.methods[0];
              if (!recommended) return null;
              const others = residue.methods.slice(1);
              return (
                <article className="method-card" key={`${residue.crop}-${residue.residue_type}`}>
                  <div className="method-card__head">
                    <div>
                      <h3>{residue.residue_type}</h3>
                      <p>
                        {residue.crop} · {residue.quantity_kg
                          ? `${number.format(residue.quantity_kg)} kg entered`
                          : "quantity not entered"}
                      </p>
                    </div>
                    <Badge tone="brand">{recommended.label}</Badge>
                  </div>

                  <p className="method-card__why">{recommended.rationale}</p>

                  <dl className="method-meta">
                    <div>
                      <dt>Output</dt>
                      <dd>
                        {recommended.estimated_output_kg
                          ? `≈ ${number.format(
                              recommended.estimated_output_kg
                            )} kg ${recommended.output_label.toLowerCase()}`
                          : "Estimate needs a quantity"}
                      </dd>
                    </div>
                    <div>
                      <dt>Duration</dt>
                      <dd>{recommended.duration}</dd>
                    </div>
                  </dl>

                  <details className="method-details">
                    <summary>Requirements, benefits and safety</summary>
                    <h4>Requirements</h4>
                    <ul>
                      {recommended.requirements.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                    <h4>Benefits</h4>
                    <ul>
                      {recommended.benefits.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                    <h4>Safety and limits</h4>
                    <ul className="method-warn">
                      {recommended.safety.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                    <p className="tiny">{recommended.evidence}</p>
                  </details>

                  {others.length > 0 && (
                    <p className="method-card__others">
                      <span>Other suitable methods:</span>{" "}
                      {others.map((method) => method.label).join(" · ")}
                    </p>
                  )}
                </article>
              );
            })}
          </div>

          <Note tone="warn" title="What this engine will not claim">
            It does not predict yield, income or fertiliser savings. Conversion masses are
            estimates from assumed ratios, and safety limits apply — never burn residue in the
            field, never feed mouldy material to livestock, and do not apply pesticide-treated
            residue to a food crop.
          </Note>
        </Panel>
      )}

      {/* ---------------- 5. circular flow ---------------- */}
      {analysis && (
        <Panel
          title="5 · Circular agriculture flow"
          description="How material moves from cultivation back into the farm. Residues that can be used directly are separated from those that need processing."
          icon={Recycle}
        >
          <div className="cycle-flow">
            {analysis.circular_flow.map((node, index) => (
              <div className="cycle-step" key={node.key}>
                <div className="cycle-node">
                  <span className="cycle-node__stage">{node.stage}</span>
                  <h3>{node.title}</h3>
                  <strong>{node.value}</strong>
                  <p>{node.detail}</p>
                </div>
                {index < analysis.circular_flow.length - 1 && (
                  <span className="cycle-arrow" aria-hidden="true">
                    <ArrowRight size={16} />
                  </span>
                )}
              </div>
            ))}
          </div>
        </Panel>
      )}

      {/* ---------------- 6. impact ---------------- */}
      {farm && (
        <Panel
          title="6 · Farm impact dashboard"
          description="All-time totals for this farm profile. Entered quantities are separate from estimated outputs."
          icon={Leaf}
          action={
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => loadImpact(farm.id)}
            >
              <RotateCcw size={15} /> Refresh
            </button>
          }
        >
          {impact ? (
            <div className="impact">
              <div className="impact-stats">
                {[
                  {
                    label: "Residue generated",
                    value: `${number.format(impact.total_residue_kg)} kg`,
                    detail: "Entered by you",
                  },
                  {
                    label: "Residue reused",
                    value: `${number.format(impact.processed_residue_kg)} kg`,
                    detail: "Has a processing method",
                  },
                  {
                    label: "Remaining unused",
                    value: `${number.format(impact.unused_residue_kg)} kg`,
                    detail: "No method attached",
                  },
                  {
                    label: "Organic material returned",
                    value: `${number.format(impact.organic_returned_kg)} kg`,
                    detail: "Estimated output",
                  },
                ].map((stat) => (
                  <div className="impact-stat" key={stat.label}>
                    <span>{stat.label}</span>
                    <strong>{stat.value}</strong>
                    <em>{stat.detail}</em>
                  </div>
                ))}
              </div>

              <div className="impact-body">
                <div className="impact-meter">
                  <Meter
                    label="Farm resource recycling"
                    value={impact.recycled_share_pct}
                    display={`${impact.recycled_share_pct}%`}
                  />
                  <p className="tiny">
                    Share of entered residue mass with a reuse method attached. This is a
                    planning indicator, not a measured recycling rate.
                  </p>
                  <div className="impact-badges">
                    <Badge tone="neutral">{impact.residue_records} residue records</Badge>
                    <Badge tone="neutral">{impact.plans} crop plan(s)</Badge>
                    <Badge tone="warn">Estimates, not measurements</Badge>
                  </div>
                </div>

                <div className="impact-outputs">
                  <h3>Recovered resources</h3>
                  {impact.outputs.length ? (
                    impact.outputs.map((output) => (
                      <div className="data-row" key={output.method}>
                        <div className="data-row__body">
                          <strong>{output.output_label}</strong>
                          <span>{output.label}</span>
                        </div>
                        <span className="data-row__value">
                          {number.format(output.kg)} kg
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="tiny">
                      No residue quantity has been saved yet, so no output is claimed.
                    </p>
                  )}

                  <div className="impact-note">
                    <strong>Indicative nitrogen: {impact.indicative_nitrogen_kg} kg</strong>
                    <p>
                      An order-of-magnitude indicator from a 0.6% nitrogen assumption for
                      compost. It is not a fertiliser recommendation — test your compost
                      before substituting any purchased fertiliser.
                    </p>
                  </div>
                </div>
              </div>

              <p className="tiny impact-disclaimer">{impact.measured_values.note}</p>
            </div>
          ) : (
            <p className="tiny">
              Save residue quantities to populate the impact dashboard.
            </p>
          )}
        </Panel>
      )}

      <Note title="Connected workflow">
        The crop plan chosen above determines which residues appear, the quantities you enter
        determine the recommended methods, and those records feed the impact dashboard. Change
        any step and the later steps update from the backend — the planner and the waste module
        are one workflow, not two pages.
      </Note>
    </div>
  );
}
