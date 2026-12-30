"use strict";
const need = (condition, message) => {
  if (!condition) throw Error(message);
};
const finite = (x) => typeof x === "number" && Number.isFinite(x);
const int = (x, a, b) => Number.isSafeInteger(x) && x >= a && x <= b;
const str = (x) => typeof x === "string" && x.trim().length > 0;
const esc = (x) =>
  String(x).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const result = (summary, details, artifact = null) => ({
  schema_version: 1,
  summary,
  details,
  artifact,
});
function table(headers, rows, heat = null) {
  return (
    '<div class="scroll"><table><thead><tr>' +
    headers.map((h) => '<th scope="col">' + esc(h) + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (r, i) =>
          "<tr>" +
          r
            .map(
              (v, j) =>
                "<td" +
                (heat && heat[i]?.[j] !== null
                  ? ' style="background:rgba(71,202,180,' +
                    Math.max(0, Math.min(0.75, heat[i][j] * 0.75)) +
                    ')"'
                  : "") +
                ">" +
                esc(v === null ? "—" : v) +
                "</td>",
            )
            .join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table></div>"
  );
}
function bars(rows, scale) {
  return (
    '<div class="barlist">' +
    rows
      .slice(0, 100)
      .map(
        (r) =>
          '<div class="barrow"><span>' +
          esc(r.label) +
          '</span><div class="track"><i style="left:' +
          (100 * r.start) / scale +
          "%;width:" +
          (100 * (r.end - r.start)) / scale +
          '%"></i></div><b>' +
          esc(r.value) +
          "</b></div>",
      )
      .join("") +
    "</div>"
  );
}

function analyze(d, factor = 1) {
  need(
    int(d.tasks, 0, 1e9) &&
      Array.isArray(d.scenarios) &&
      d.scenarios.length > 0 &&
      d.scenarios.length <= 100 &&
      finite(factor) &&
      factor >= 0 &&
      factor <= 4,
    "Invalid scenario",
  );
  const seen = new Set(),
    rows = [];
  for (const s of d.scenarios) {
    need(
      str(s.id) &&
        !seen.has(s.id) &&
        [
          "input_tokens",
          "output_tokens",
          "uncached_per_m",
          "cached_per_m",
          "output_per_m",
          "calls_per_task",
        ].every((k) => finite(s[k]) && s[k] >= 0 && s[k] <= 1e9) &&
        finite(s.cache_fraction) &&
        s.cache_fraction >= 0 &&
        s.cache_fraction <= 1,
      "Invalid scenario parameters",
    );
    seen.add(s.id);
    const n = (d.tasks * s.calls_per_task) / 1e6,
      input = n * s.input_tokens * (1 - s.cache_fraction) * s.uncached_per_m,
      cached = n * s.input_tokens * s.cache_fraction * s.cached_per_m,
      output = n * s.output_tokens * factor * s.output_per_m;
    rows.push({ id: s.id, input, cached, output, total: input + cached + output });
  }
  rows.sort((a, b) => a.total - b.total || a.id.localeCompare(b.id));
  return result(
    {
      tasks: d.tasks,
      cheapest: rows[0].id,
      cheapest_cost: rows[0].total,
      cost_spread: rows.at(-1).total - rows[0].total,
    },
    { output_multiplier: factor, scenarios: rows },
  );
}
function render(r) {
  const a = r.details.scenarios;
  return (
    bars(
      a.map((x) => ({ label: x.id, start: 0, end: x.total, value: x.total.toFixed(2) })),
      Math.max(1, ...a.map((x) => x.total)),
    ) +
    table(
      ["Scenario", "Uncached", "Cached", "Output", "Total"],
      a.map((x) => [x.id, ...["input", "cached", "output", "total"].map((k) => x[k].toFixed(2))]),
    )
  );
}

// Each candidate costs intercept + slope * multiplier. Intersect the
// half-intervals where it is no more expensive than each other candidate.
function costFrontier(d) {
  const lines = analyze(d, 1).details.scenarios.map((s) => ({
    id: s.id,
    fixed: s.input + s.cached,
    output: s.output,
  }));
  const ranges = [];
  for (const line of lines) {
    let from = 0,
      to = 4;
    for (const other of lines) {
      const diff = line.output - other.output;
      const gap = other.fixed - line.fixed;
      if (diff === 0) {
        if (gap < 0) {
          to = -1;
          break;
        }
      } else if (diff > 0) to = Math.min(to, gap / diff);
      else from = Math.max(from, gap / diff);
    }
    if (from <= to) ranges.push({ ...line, from: from || 0, to: to || 0 });
  }
  ranges.sort((a, b) => a.from - b.from || a.to - b.to);
  return {
    ranges,
    dominated: lines.filter((l) => !ranges.some((r) => r.id === l.id)).map((l) => l.id),
  };
}
function renderFrontier(x) {
  const fmt = (v) => Number(v.toPrecision(7));
  return (
    x.ranges
      .map(
        (r) =>
          '<div class="barrow"><span>' +
          esc(r.id) +
          '</span><div class="track"><i style="left:' +
          25 * r.from +
          "%;width:" +
          (r.to - r.from) * 25 +
          '%"></i></div><b>' +
          fmt(r.from) +
          "–" +
          fmt(r.to) +
          "×</b></div>",
      )
      .join("") +
    '<p class="helper">Lowest cost from 0× to 4×. Shared endpoints are ties. ' +
    (x.dominated.length
      ? "Never cheapest · " + x.dominated.map(esc).join(", ")
      : "Every option ties or leads somewhere.") +
    "</p>"
  );
}

if (typeof module !== "undefined")
  module.exports = { analyze, render, costFrontier, renderFrontier };
