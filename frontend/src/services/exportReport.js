/** CSV export for a recommendation report. Evidence and gaps travel with each row. */

function cell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function evidenceText(variety) {
  return (variety.evidence || [])
    .map(
      (e) =>
        `${e.source_name} | ${e.source_type} | ${e.strength} | ${e.year || "year not recorded"} | ${e.citation || "no citation"}`,
    )
    .join(" || ");
}

function download(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/**
 * @param {object} options
 * @param {Array} options.results scored results from services/scoring
 * @param {object} options.region target region
 * @param {string} options.stress requested stress
 * @param {string} options.crop requested crop
 * @param {boolean} options.estimate whether the region values are adjusted/estimated
 */
export function exportRecommendationCsv({ results, region, stress, crop, estimate = true }) {
  const header = [
    "Rank",
    "Variety",
    "Crop",
    "Status",
    "Region",
    "Stress requested",
    "Crop filter",
    "Total score /100",
    "Stress trait points /40",
    "Origin climate points /25",
    "Soil points /15",
    "Evidence points /20",
    "Matched trait level",
    "Evidence confidence",
    "Matched evidence strength",
    "Evidence records",
    "Data gaps",
    "Estimate flag",
    "Dataset note",
  ];

  const rows = results.map((result, index) => [
    index + 1,
    result.variety.name,
    result.variety.crop,
    result.variety.status,
    `${region.district}, ${region.state}`,
    stress,
    crop,
    result.score,
    result.traitPoints,
    result.climatePoints,
    result.soilPoints,
    result.evidencePoints,
    result.trait ? result.trait.level : "Unknown",
    result.confidence.level,
    result.matchedEvidence ? result.matchedEvidence.strength : "No evidence attached",
    evidenceText(result.variety),
    result.gaps.map((g) => g.label).join(" | "),
    estimate || result.isEstimate ? "Estimate" : "Source not marked estimate",
    "Prototype data: verify before use. Region climate values are estimates.",
  ]);

  const csv = [header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
  const stamp = new Date().toISOString().slice(0, 10);
  download(
    `\uFEFF${csv}`,
    `ai-seed-india-recommendation-${region.district.replace(/\s+/g, "-").toLowerCase()}-${stamp}.csv`,
    "text/csv;charset=utf-8",
  );
}
