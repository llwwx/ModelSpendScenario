"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { analyze, render } = require("../core.cjs");
const fixture = require("../examples/fixture.json");
const variant = require("../examples/variant.json");
const config = require("../config.json");

test("the default browser control reproduces the complete published example", () => {
  const expected = require("../examples/fixture.report.json");
  const snapshot = structuredClone(fixture);
  assert.deepEqual(analyze(fixture, config.default), expected);
  assert.deepEqual(fixture, snapshot);
  assert.doesNotMatch(render(expected), /\b(?:NaN|Infinity|undefined)\b/);
  for (const data of [fixture, variant]) {
    for (const arg of config.options?.map(([v]) => v) ?? [config.min, config.default, config.max]) {
      const r = analyze(data, arg);
      assert.deepEqual(JSON.parse(JSON.stringify(r)), r);
      assert.equal(render(r), render(analyze(data, arg)));
    }
  }
});
test("a non-object root or missing required field cannot produce a report", () => {
  for (const d of [null, false, 0, [], "text"]) assert.throws(() => analyze(d));
  for (const field of Object.keys(fixture)) {
    const data = structuredClone(fixture);
    delete data[field];
    assert.throws(() => analyze(data), field);
  }
});

test("a fractional expected workload separates cache savings from output cost", () => {
  const plan = {
    id: "plan",
    input_tokens: 200,
    output_tokens: 10,
    calls_per_task: 0.5,
    cache_fraction: 0.25,
    uncached_per_m: 2,
    cached_per_m: 1,
    output_per_m: 5,
  };
  const calc = (scenario, factor = 1) =>
    analyze({ tasks: 2e6, scenarios: [scenario] }, factor).details.scenarios[0];
  assert.deepEqual(calc(plan), { id: "plan", input: 300, cached: 50, output: 50, total: 400 });
  assert.equal(calc({ ...plan, cache_fraction: 1 }, 0).total, 200);
  assert.equal(calc({ ...plan, cache_fraction: 0 }, 4).total, 600);
  const tied = analyze({ tasks: 1, scenarios: [plan, { ...plan, id: "alpha" }] });
  assert.equal(tied.summary.cheapest, "alpha");
  assert.equal(tied.summary.cost_spread, 0);
  assert.equal(analyze(variant, 0.5).summary.cost_spread, 0);
});

test("reject invalid task counts, rates, cache shares, IDs and multipliers", () => {
  const x = fixture.scenarios[0];
  for (const value of [-1, 1.5, 1e9 + 1, true, "1", NaN, Infinity])
    assert.throws(() => analyze({ ...fixture, tasks: value }));
  for (const value of [-1, 1.1, "0", true, Infinity, NaN])
    assert.throws(() => analyze({ ...fixture, scenarios: [{ ...x, cache_fraction: value }] }));
  for (const key of [
    "input_tokens",
    "output_tokens",
    "calls_per_task",
    "uncached_per_m",
    "cached_per_m",
    "output_per_m",
  ]) {
    for (const v of [-1, 1e9 + 1, true, "3", NaN, Infinity])
      assert.throws(() => analyze({ ...fixture, scenarios: [{ ...x, [key]: v }] }));
  }
  for (const factor of [4.1, -1, NaN, true]) assert.throws(() => analyze(fixture, factor));
  for (const scenarios of [
    [x, x],
    [],
    [{ ...x, id: " " }],
    Array.from({ length: 101 }, (_, i) => ({ ...x, id: String(i) })),
  ])
    assert.throws(() => analyze({ ...fixture, scenarios }));
});
