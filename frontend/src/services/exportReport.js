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

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function reportShell(title, body) {
  const date = new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" />
<title>${escapeHtml(title)} · AI-SeedIndia</title>
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", Arial, sans-serif; color: #1b2a21; margin: 0; font-size: 10.5pt; line-height: 1.45; }
  h1, h2, h3 { font-family: Georgia, "Times New Roman", serif; color: #0d3a25; margin: 0 0 4px; }
  h1 { font-size: 20pt; } h2 { font-size: 13pt; margin-top: 14px; } h3 { font-size: 11pt; }
  header { border-bottom: 2px solid #175c3a; padding-bottom: 8px; margin-bottom: 12px; display: flex; justify-content: space-between; gap: 16px; }
  .tag { color: #a97a20; font-size: 8.5pt; font-weight: 700; letter-spacing: 1.2px; text-transform: uppercase; }
  .meta { color: #5c6d60; font-size: 9pt; text-align: right; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .box { border: 1px solid #dcd8c6; border-radius: 6px; padding: 9px 11px; background: #fffdf6; break-inside: avoid; }
  table { width: 100%; border-collapse: collapse; font-size: 9pt; margin: 6px 0; }
  th, td { border: 1px solid #dcd8c6; padding: 4px 6px; text-align: left; vertical-align: top; }
  th { background: #efeddf; color: #0d3a25; }
  ul { margin: 4px 0; padding-left: 17px; } li { margin-bottom: 3px; }
  .notice { margin-top: 12px; border-left: 4px solid #c99a3b; background: #f7edcf; padding: 7px 10px; font-size: 8.5pt; color: #5e4409; }
  .score { font-size: 24pt; color: #175c3a; font-weight: 700; }
  .muted { color: #5c6d60; font-size: 8.5pt; }
  .badge { display: inline-block; border: 1px solid #c2bda8; border-radius: 999px; padding: 1px 7px; font-size: 8pt; font-weight: 700; }
  .foot { margin-top: 14px; border-top: 1px solid #dcd8c6; padding-top: 6px; color: #89968b; font-size: 8pt; }
  .no-print { text-align: right; margin-bottom: 8px; }
  .no-print button { border: 0; background: #175c3a; color: white; padding: 7px 14px; border-radius: 5px; font: inherit; cursor: pointer; }
  @media print { .no-print { display: none; } body { font-size: 9.5pt; } }
</style></head><body>
<div class="no-print"><button onclick="window.print()">Print / Save as PDF</button></div>
<header><div><div class="tag">Seed · Climate · Evidence</div><h1>AI-SeedIndia</h1><div>Seed recommendation report</div></div><div class="meta">${escapeHtml(title)}<br />${escapeHtml(date)}</div></header>
${body}
<div class="notice"><strong>Prototype data: verify before use.</strong> Trait and climate records are incomplete placeholders or estimates. This report is a research lead, not a planting recommendation. Check NBPGR, PPV&amp;FRA, an ICAR institute or a state agricultural university before acting.</div>
<div class="foot">AI-SeedIndia · generated locally · every recommendation must show evidence and gaps together.</div>
</body></html>`;
}

function openPrintable(html, filename) {
  // No `noopener` here: the print window handle is needed to write and print.
  // The document contains only locally generated, escaped report HTML.
  const win = window.open("", "_blank");
  if (!win) {
    download(html, filename, "text/html;charset=utf-8");
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  setTimeout(() => win.print(), 500);
}

/** Printable one-page report for a Seed Combiner result. */
export function openCombinerReport({ pair, region, wanted, stress, companion }) {
  if (companion) {
    const result = companion;
    const options = (rows) => rows.map((row) =>
      `<li>${escapeHtml(row.variety.name)} — ${escapeHtml(row.trait ? `${row.trait.type}: ${row.trait.level}` : "stress trait unknown")} · score ${row.score}/100 (estimate)</li>`,
    ).join("");
    const body = `
      <h2>${escapeHtml(result.pairing.title)}</h2>
      <p>${escapeHtml(result.pairing.type)} · ${escapeHtml(result.season)} · ${escapeHtml(result.region.district)}, ${escapeHtml(result.region.state)} · ${escapeHtml(result.region.soil_type)} soil</p>
      <div class="grid">
        <div class="box"><h3>Why this pairing</h3><p>${escapeHtml(result.pairing.reason)}</p></div>
        <div class="box"><h3>How sure are we?</h3><p><strong>${escapeHtml(result.confidence.level)}</strong> — ${escapeHtml(result.confidence.reason)}</p></div>
      </div>
      <h2>Traditional variety options</h2>
      <div class="grid">
        <div class="box"><h3>${escapeHtml(result.primaryCrop)}</h3><ul>${options(result.primaryVarieties) || "<li>None in dataset</li>"}</ul></div>
        <div class="box"><h3>${escapeHtml(result.pairing.companion_crop)}</h3><ul>${options(result.companionVarieties) || "<li>None in dataset</li>"}</ul></div>
      </div>
      <h2>Evidence</h2>
      ${result.evidence.map((e) => `<div class="box"><strong>${escapeHtml(e.source_name)}</strong><br /><span class="muted">${escapeHtml(e.source_type)} · ${escapeHtml(e.year || "year not recorded")} · ${escapeHtml(e.strength)}</span><p>${escapeHtml(e.citation)}</p></div>`).join("") || "<p>No source attached.</p>"}
      <h2>Gaps and risks</h2>
      <ul>${result.gaps.map((gap) => `<li>${escapeHtml(gap.label)}</li>`).join("")}${result.risks.map((risk) => `<li>${escapeHtml(risk)}</li>`).join("")}</ul>
      <h2>Suggested next step</h2><p>${escapeHtml(result.nextStep)}</p>`;
    openPrintable(
      reportShell(result.pairing.title, body),
      `ai-seed-india-pairing-${result.pairing.id}.html`,
    );
    return;
  }

  if (!pair) return;
  const rows = pair.rows.map((row) => `
    <tr><td>${escapeHtml(row.label)}</td><td>${escapeHtml(row.aLevel)}</td><td>${escapeHtml(row.bLevel)}</td><td>${escapeHtml(row.bestLevel)} — ${escapeHtml(row.contributors.join(" + ") || "neither")}</td></tr>`).join("");
  const body = `
    <h2>${escapeHtml(pair.a.name)} × ${escapeHtml(pair.b.name)}</h2>
    <p>${escapeHtml(pair.crop)} · ${escapeHtml(region.district)}, ${escapeHtml(region.state)} · stress: ${escapeHtml(stress)} · wanted: ${escapeHtml((wanted || []).join(", ") || "none")}</p>
    <div class="grid">
      <div class="box"><h3>Research-lead score</h3><div class="score">${pair.score}<span style="font-size:11pt;color:#5c6d60">/100 (estimate)</span></div><p class="muted">Wanted traits ${pair.points.coverage}/35 · complementarity ${pair.points.complement}/20 · climate ${pair.points.climate}/25 · soil ${pair.points.soil}/10 · evidence ${pair.points.evidence}/10</p></div>
      <div class="box"><h3>How sure are we?</h3><p><strong>${escapeHtml(pair.confidence.level)}</strong> — ${escapeHtml(pair.confidence.reason)}</p></div>
    </div>
    <h2>Combined traits</h2>
    <table><thead><tr><th>Wanted trait</th><th>${escapeHtml(pair.a.name)}</th><th>${escapeHtml(pair.b.name)}</th><th>Combined outlook</th></tr></thead><tbody>${rows || '<tr><td colspan="4">No traits selected</td></tr>'}</tbody></table>
    <div class="grid">
      <div class="box"><h3>Expected benefit</h3><ul>${pair.expectedBenefit.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></div>
      <div class="box"><h3>Risks</h3><ul>${pair.risks.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></div>
    </div>
    <h2>Evidence</h2>
    ${pair.evidence.map((e) => `<div class="box"><strong>${escapeHtml(e.source_name)}</strong> <span class="badge">${escapeHtml(e.strength)}</span><br /><span class="muted">${escapeHtml(e.source_type)} · ${escapeHtml(e.year || "year not recorded")} · attached to ${escapeHtml(e.parent)}</span><p>${escapeHtml(e.citation)}</p></div>`).join("") || "<p>No evidence attached.</p>"}
    <h2>Gaps</h2><ul>${pair.gaps.map((gap) => `<li>${escapeHtml(gap.label)}</li>`).join("")}</ul>
    <h2>Suggested next step</h2><p>${escapeHtml(pair.nextStep)}</p>`;
  openPrintable(
    reportShell(`${pair.a.name} × ${pair.b.name}`, body),
    `ai-seed-india-cross-${pair.a.id}-${pair.b.id}.html`,
  );
}

/** CSV for either Seed Combiner mode. */
export function exportCombinerCsv({ pair, region, stress, wanted, companion }) {
  const stamp = new Date().toISOString().slice(0, 10);
  if (companion) {
    const header = [
      "Mode", "Pairing", "Type", "Primary crop", "Companion crop", "Region", "Season", "Soil",
      "Stress", "Primary variety options", "Companion variety options", "Confidence",
      "Evidence source", "Evidence strength", "Gaps", "Next step", "Estimate flag",
    ];
    const varietyText = (rows) => rows.map((row) => `${row.variety.name} (${row.score}/100; ${row.trait ? `${row.trait.type} ${row.trait.level}` : "trait unknown"})`).join(" | ");
    const row = [
      "Companion", companion.pairing.title, companion.pairing.type, companion.primaryCrop,
      companion.pairing.companion_crop, `${region.district}, ${region.state}`, companion.season,
      region.soil_type, stress, varietyText(companion.primaryVarieties),
      varietyText(companion.companionVarieties), companion.confidence.level,
      companion.evidence.map((e) => e.source_name).join(" | "),
      companion.evidence.map((e) => e.strength).join(" | "),
      companion.gaps.map((gap) => gap.label).join(" | "), companion.nextStep,
      "Estimate; crop-level source only",
    ];
    const csv = [header, row].map((line) => line.map(cell).join(",")).join("\r\n");
    download(`\uFEFF${csv}`, `ai-seed-india-pairing-${companion.pairing.id}-${stamp}.csv`, "text/csv;charset=utf-8");
    return;
  }
  if (!pair) return;
  const header = [
    "Mode", "Parent A", "Parent B", "Crop", "Region", "Wanted traits", "Stress", "Score /100",
    "Wanted trait points /35", "Complementarity /20", "Climate /25", "Soil /10", "Evidence /10",
    "Combined traits", "Evidence confidence", "Evidence records", "Gaps", "Risks", "Next step", "Estimate flag",
  ];
  const row = [
    "Cross", pair.a.name, pair.b.name, pair.crop, `${region.district}, ${region.state}`,
    (wanted || []).join(" | "), stress, pair.score, pair.points.coverage, pair.points.complement,
    pair.points.climate, pair.points.soil, pair.points.evidence,
    pair.rows.map((r) => `${r.label}: ${r.bestLevel} from ${r.contributors.join(" + ") || "neither"}`).join(" | "),
    pair.confidence.level,
    pair.evidence.map((e) => `${e.source_name} (${e.strength}, ${e.year || "no year"})`).join(" | "),
    pair.gaps.map((gap) => gap.label).join(" | "),
    pair.risks.join(" | "), pair.nextStep, "Estimate; no cross trial attached",
  ];
  const csv = [header, row].map((line) => line.map(cell).join(",")).join("\r\n");
  download(`\uFEFF${csv}`, `ai-seed-india-cross-${pair.a.id}-${pair.b.id}-${stamp}.csv`, "text/csv;charset=utf-8");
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
