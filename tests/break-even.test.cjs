"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { analyze, costFrontier, renderFrontier } = require("../core.cjs");
const fixture = require("../examples/fixture.json");
const variant = require("../examples/variant.json");
const config = require("../config.json");
test("side report is reproducible, serializable and leaves the input unchanged", () => {
  for (const d of [fixture, variant]) {
    const copy = structuredClone(d);
    const x = costFrontier(d, config.default);
    assert.deepEqual(d, copy);
    assert.deepEqual(x, JSON.parse(JSON.stringify(x)));
    assert.deepEqual(x, costFrontier(copy, config.default));
    assert.doesNotMatch(renderFrontier(x), /\b(?:undefined|NaN|Infinity)\b/);
  }
  assert.throws(() => costFrontier(null));
});

test("example B changes winner at half the expected output", () => {
  const x = costFrontier(variant);
  assert.deepEqual(
    x.ranges.map((r) => [r.id, r.from, r.to]),
    [
      ["A", 0, 0.5],
      ["B", 0.5, 4],
    ],
  );
  assert.deepEqual(costFrontier(fixture).dominated, ["Compact"]);
  assert.equal(analyze(variant, 0.5).summary.cost_spread, 0);
});
test("parallel lines, endpoint-only optima and zero demand retain all ties", () => {
  const d = {
    tasks: 1e6,
    scenarios: [
      [0, 9],
      [0, 2],
      [0, 2],
      [8, 0],
      [1, 2],
    ].map(([input, output], i) => ({
      ...variant.scenarios[0],
      id: String(i),
      input_tokens: 1,
      output_tokens: 1,
      uncached_per_m: input,
      output_per_m: output,
    })),
  };
  const x = costFrontier(d);
  assert.deepEqual(x.dominated, ["4"]);
  assert.deepEqual(
    x.ranges.map((r) => [r.id, r.from, r.to]),
    [
      ["0", 0, 0],
      ["1", 0, 4],
      ["2", 0, 4],
      ["3", 4, 4],
    ],
  );
  assert.ok(costFrontier({ ...d, tasks: 0 }).ranges.every((r) => r.from === 0 && r.to === 4));
  assert.throws(() => costFrontier({ ...d, tasks: -1 }));
});
test("every advertised interval minimises the direct cost on a dense grid", () => {
  const d = {
    ...variant,
    scenarios: Array.from({ length: 30 }, (_, i) => ({
      ...variant.scenarios[0],
      id: String(i),
      uncached_per_m: i + 1,
      output_per_m: (30 - i) ** 2 / 24,
      cache_fraction: i / 100,
    })),
  };
  const f = costFrontier(d);
  for (let i = 0; i <= 400; i++) {
    const x = i / 100;
    const winners = f.ranges.filter((r) => r.from <= x && x <= r.to);
    assert.ok(winners.length);
    for (const r of winners)
      assert.ok(Math.abs(r.fixed + r.output * x - analyze(d, x).summary.cheapest_cost) < 1e-9);
  }
});

test("documented diagnostic matches the complete standalone export", () => {
  const expected = require("../examples/break-even.json");
  assert.deepEqual(costFrontier(variant, config.default), expected);
});
