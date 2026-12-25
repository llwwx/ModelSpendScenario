const assert = require("node:assert/strict");
const { analyze, render } = require("../core.cjs");
const fixture = require("../examples/fixture.json"),
  variant = require("../examples/variant.json");
const test = require("node:test");
test("domain oracle", () => {
  const r = analyze(fixture, 1);
  assert.equal(r.summary.cheapest, "Deep");
  assert.ok(Math.abs(r.details.scenarios.find((x) => x.id === "Compact").total - 304) < 1e-8);
  assert.equal(analyze(variant, 0).summary.cheapest, "A");
  assert.equal(analyze(variant, 1).summary.cheapest, "B");
  assert.equal(analyze({ ...fixture, tasks: 0 }, 1).summary.cheapest_cost, 0);
  assert.throws(() => analyze({ ...fixture, tasks: -1 }));
});
test("both examples and deterministic output", () => {
  for (const data of [fixture, variant]) {
    const a = analyze(data, 1);
    assert.deepEqual(a, analyze(data, 1));
    assert.equal(a.schema_version, 1);
    assert.doesNotThrow(() => JSON.stringify(a));
    assert.equal(typeof render(a), "string");
  }
});
test("invalid input", () => {
  assert.throws(() => analyze({}, 1));
});
