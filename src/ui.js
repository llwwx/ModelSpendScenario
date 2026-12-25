const $ = (id) => document.getElementById(id),
  field = $("input"),
  status = $("status"),
  metrics = $("metrics"),
  chart = $("chart"),
  output = $("output"),
  option = $("option");
let last = null;
let revision = 0;
function val() {
  return option.type === "range" ? Number(option.value) : option.value;
}
function run() {
  revision++;
  last = null;
  $("download").disabled = true;
  $("artifact").disabled = true;
  try {
    const data = JSON.parse(field.value),
      r = analyze(data, val());
    last = r;
    status.textContent = "Ready · computed locally";
    status.className = "status";
    metrics.replaceChildren();
    for (const [k, v] of Object.entries(r.summary)) {
      const c = document.createElement("div"),
        l = document.createElement("small"),
        b = document.createElement("b");
      c.className = "card";
      l.textContent = k.replaceAll("_", " ");
      b.textContent =
        v === null ? "—" : typeof v === "number" ? Number(v.toPrecision(7)) : String(v);
      c.append(l, b);
      metrics.append(c);
    }
    chart.innerHTML = render(r);
    output.textContent = JSON.stringify(r, null, 2);
    $("download").disabled = false;
    $("artifact").disabled = !r.artifact;
  } catch (e) {
    status.textContent = "Invalid input";
    status.className = "status error";
    metrics.replaceChildren();
    chart.textContent = e.message;
    output.textContent = "";
    last = null;
  }
  if (option.type === "range") $("value").textContent = String(val());
}
function setSample(v) {
  field.value = JSON.stringify(v, null, 2);
  run();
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
$("fixture").onclick = () => setSample(samples.fixture);
$("variant").onclick = () => setSample(samples.variant);
option.addEventListener("input", run);
field.addEventListener("input", () => {
  revision++;
  chart.replaceChildren();
  metrics.replaceChildren();
  output.textContent = "";
  $("download").disabled = true;
  $("artifact").disabled = true;
  last = null;
  status.textContent = "Edited · run analysis";
});
$("download").onclick = () =>
  last && save("report.json", "application/json", JSON.stringify(last, null, 2));
$("artifact").onclick = () =>
  last?.artifact && save(last.artifact.name, last.artifact.type, last.artifact.content);
$("file").addEventListener("change", async () => {
  const f = $("file").files[0];
  if (!f) return;
  const id = ++revision;
  last = null;
  $("download").disabled = true;
  $("artifact").disabled = true;
  try {
    need(f.size <= 3000000, "File exceeds 3 MB");
    const text = await f.text();
    if (id !== revision) return;
    field.value = text;
    run();
  } catch (e) {
    if (id !== revision) return;
    last = null;
    chart.replaceChildren();
    metrics.replaceChildren();
    output.textContent = "";
    status.textContent = "File rejected: " + e.message;
    $("download").disabled = true;
    $("artifact").disabled = true;
  }
});
window.analyze = analyze;
setSample(samples.fixture);
