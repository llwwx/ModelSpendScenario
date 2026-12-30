"use strict";
const $ = (id) => document.getElementById(id);
const field = $("input"),
  state = $("status"),
  metrics = $("metrics"),
  chart = $("chart"),
  output = $("output"),
  option = $("option");
let last = null;
let revision = 0;
let pendingRaw = false;

function val() {
  return option.type === "range" ? Number(option.value) : option.value;
}
function clearResults(message, invalid = false) {
  revision++;
  last = null;
  for (const key of ["download", "artifact", "exportExtra"]) $(key).disabled = true;
  for (const el of [metrics, chart, output, $("diagnostic")]) el.replaceChildren();
  $("overview").replaceChildren();
  $("resultBlock").hidden = true;
  state.textContent = message;
  state.className = invalid ? "status error" : "status";
}
function card(key, value) {
  const label = document.createElement("small");
  const labels = {};
  label.textContent = labels[key] ?? key.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
  const text = document.createElement("b");
  const rate = [].includes(key);
  if (typeof value !== "number") text.textContent = value === null ? "—" : String(value);
  else {
    text.title = String(value);
    text.textContent = rate ? Number((value * 100).toFixed(2)) + "%" : Number(value.toPrecision(6));
    if (text.textContent.length > 9) text.textContent = value.toExponential(3);
  }
  const node = document.createElement("div");
  node.className = "card";
  if (!text.title) text.title = text.textContent;
  node.append(label, text);
  return node;
}
function run() {
  clearResults("Analyzing…");
  if (option.type === "range") $("value").textContent = String(val());
  try {
    const data = JSON.parse(field.value);
    const r = analyze(data, val());
    const extra = costFrontier(data, val());
    metrics.replaceChildren(...Object.entries(r.summary).map(([key, value]) => card(key, value)));
    chart.innerHTML = render(r);
    $("diagnostic").innerHTML = renderFrontier(extra);
    output.textContent = JSON.stringify(r, null, 2);
    drawOverview(data, r, extra);
    $("resultBlock").hidden = false;
    pendingRaw = false;

    last = { report: r, extra };
    $("download").disabled = false;
    $("artifact").disabled = !r.artifact;
    $("exportExtra").disabled = false;
    state.textContent = "Ready · computed locally";
  } catch (error) {
    clearResults("Invalid input · " + error.message, true);
  }
}
function setSample(data, id) {
  field.value = JSON.stringify(data, null, 2);
  for (const key of ["fixture", "variant"]) $(key).setAttribute("aria-pressed", String(id === key));
  run();
}
function edited(message) {
  clearResults(message);
  for (const key of ["fixture", "variant"]) $(key).setAttribute("aria-pressed", "false");
}
function save(name, type, content) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$("run").onclick = run;
$("fixture").onclick = () => setSample(samples.fixture, "fixture");
$("variant").onclick = () => setSample(samples.variant, "variant");
option.addEventListener("input", () => {
  if (!pendingRaw) run();
});
field.addEventListener("input", () => {
  pendingRaw = false;
  edited("Edited · run analysis");
});
$("download").onclick = () =>
  last && save("report.json", "application/json", JSON.stringify(last.report, null, 2));
$("exportExtra").onclick = () =>
  last && save("break-even.json", "application/json", JSON.stringify(last.extra, null, 2));
$("artifact").onclick = () => {
  const artifact = last?.report.artifact;
  if (artifact) save(artifact.name, artifact.type, artifact.content);
};
$("file").addEventListener("change", async () => {
  const file = $("file").files[0];
  if (!file) return;
  // Let the same file be selected again after an edit or rejection.
  $("file").value = "";
  edited("Reading file…");
  const id = revision;
  try {
    need(file.size <= 3000000, "File exceeds 3 MB");
    const bytes = await file.arrayBuffer();
    if (id !== revision) return;
    field.value = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    run();
  } catch (error) {
    if (id === revision) clearResults("File rejected · " + error.message, true);
  }
});

// Build the overview from the same analysis that drives the downloadable report.
// Insert source values as text, even when a label happens to contain markup.
function drawOverview(data, report, extra) {
  const target = $("overview");
  target.replaceChildren();
  const { details, summary } = report;
  const number = (v) => Number(v.toPrecision(5)).toString();
  function item(parent, tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = String(text);
    parent.append(el);
    return el;
  }
  const heading = item(target, "div", "viewhead");
  function caption(name, note) {
    item(heading, "h3", "", name);
    item(heading, "span", "viewnote", note);
  }

  function paint(width, height, title) {
    const root = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    root.setAttribute("role", "img");
    root.setAttribute("aria-label", title);
    root.setAttribute("viewBox", [0, 0, width, height].join(" "));
    root.setAttribute("class", "plot");
    target.append(root);
    function shape(name, attrs, text) {
      const node = document.createElementNS(root.namespaceURI, name);
      for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
      if (text !== undefined) node.textContent = String(text);
      root.append(node);
      return node;
    }
    function segment(x1, y1, x2, y2, color = "var(--edge)", width = 1, dash = "") {
      shape("line", {
        x1,
        y1,
        x2,
        y2,
        stroke: color,
        "stroke-width": width,
        ...(dash ? { "stroke-dasharray": dash } : {}),
      });
    }
    function label(x, y, text, anchor = "middle") {
      shape("text", { x, y, "text-anchor": anchor, fill: "var(--muted)" }, text);
    }
    return { shape, segment, label };
  }

  const lines = analyze(data, 1).details.scenarios;
  const scale = details.output_multiplier;
  const selected = new Set(details.scenarios.slice(0, 4).map((s) => s.id));
  // Keep colors tied to input order when two plans exchange rank.
  const shown = data.scenarios
    .filter((s) => selected.has(s.id))
    .map((s) => lines.find((v) => v.id === s.id));
  const total = (row, m) => row.input + row.cached + row.output * m;
  const ceiling = Math.max(...shown.map((s) => total(s, 4))) || 1;
  const x = (m) => 88 + m * 132;
  const y = (c) => 157 - (c / ceiling) * 134;
  const colors = ["var(--accent)", "var(--second)", "var(--third)", "var(--muted)"];
  caption(
    "Cost by output length",
    lines.length > 4 ? "4 cheapest at " + scale + "×" : "Current setting · " + scale + "×",
  );
  const { shape, segment, label } = paint(
    648,
    191,
    "Total cost at output token multipliers from zero to four",
  );
  for (const ratio of [0, 0.5, 1]) {
    const c = ratio * ceiling;
    segment(x(0), y(c), x(4), y(c));
    label(
      74,
      y(c) + 4,
      c >= 1e5 || (c > 0 && c < 0.01) ? c.toExponential(1) : Number(c.toPrecision(4)),
      "end",
    );
  }
  for (const m of [0, 1, 2, 3, 4]) label(x(m), 180, m + "×");
  segment(x(scale), 15, x(scale), 157, "var(--muted)", 1.3, "4 5");
  const legend = item(target, "div", "legend");
  shown.forEach((row, i) => {
    const color = colors[i];
    segment(x(0), y(total(row, 0)), x(4), y(total(row, 4)), color, 2.8);
    shape("circle", {
      cx: x(scale),
      cy: y(total(row, scale)),
      r: 6,
      stroke: "var(--paper)",
      "stroke-width": 2.5,
      fill: color,
    });
    item(legend, "span", "swatch", row.id + " · " + number(total(row, scale))).style.setProperty(
      "--swatch",
      color,
    );
  });
  const cuts = [...new Set(extra.ranges.flatMap((s) => [s.from, s.to]))].filter(
    (v) => v > 0 && v < 4,
  );
  let count = 0;
  for (const m of cuts) {
    const tied = extra.ranges.filter((s) => selected.has(s.id) && (s.from === m || s.to === m));
    if (tied.length < 2) continue;
    const value = tied[0].fixed + tied[0].output * m;
    const ring = shape("circle", {
      cx: x(m),
      cy: y(value),
      r: 9,
      fill: "none",
      stroke: "var(--ink)",
      "stroke-width": 1.7,
    });
    const tip = document.createElementNS(ring.namespaceURI, "title");
    tip.textContent = "Break-even · " + number(m) + "× · " + number(value);
    ring.append(tip);
    if (count < 3) item(legend, "span", "crossing", "◎ " + tip.textContent);
    count++;
  }
}

$("openFile").addEventListener("click", () => $("file").click());
window.analyze = analyze;
setSample(samples.fixture, "fixture");
