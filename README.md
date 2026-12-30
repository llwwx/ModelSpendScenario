<div align="center">

<img src="assets/banner.svg" width="100%" alt="ModelSpendScenario · Find the point where costs cross.">

**English** · [简体中文](README.zh-CN.md) · [Download ZIP](https://github.com/llwwx/ModelSpendScenario/archive/refs/heads/main.zip) · [CI](https://github.com/llwwx/ModelSpendScenario/actions/workflows/ci.yml) · [Issues](https://github.com/llwwx/ModelSpendScenario/issues)

**Compare model inference costs as output grows. Find break-even points and see which pricing plans never become the cheapest.**

</div>

> **One-minute demo** · [Download and extract the ZIP](https://github.com/llwwx/ModelSpendScenario/archive/refs/heads/main.zip), open [index.html](index.html) and select **Example B · Price crossover**. Everything runs offline.
>
> Compare two model budgets across output lengths. In Example B, 5,000 tasks cost **30** under either plan at 0.5×. A wins below 0.5× and B above it. Move the slider to test both sides.

Use the same currency for every rate. This is a linear estimate based on your inputs. [See the input](examples/variant.json) · [Check the result](examples/break-even.json)

**Earlier interface** · [Download demo · 33.6 s · 1080p · 3.0 MB](https://github.com/llwwx/ModelSpendScenario/releases/download/demo-20261230/model-spend-scenario-demo.mp4) · [Bilingual captions](https://github.com/llwwx/ModelSpendScenario/releases/download/demo-20261230/model-spend-scenario-demo.vtt) · [Actual export `break-even.json`](https://github.com/llwwx/ModelSpendScenario/releases/download/demo-20261230/break-even.json) · [Release](https://github.com/llwwx/ModelSpendScenario/releases/tag/demo-20261230)

<a href="https://github.com/llwwx/ModelSpendScenario/releases/tag/demo-20261230"><img src="assets/preview.webp" alt="At what output length does the cheaper option change?" width="880"></a>

Open [assets/watch.html](assets/watch.html) in your local copy to play by chapter or watch a downloaded MP4 offline.

<div align="center">

[Why it helps](#why-it-helps) · [Quick start](#quick-start) · [How it works](#how-it-works) · [Input and output](#input-and-output) · [Limits](#limits) · [Development](#development) · [License](#license)

</div>

## Why it helps

Token prices alone can mislead when one plan calls the model twice or serves more input from a cache. Example A compares two synthetic workloads over 10,000 tasks.

- Comparing rates ignores how often each plan calls a model.
- Charging all input at one rate hides cache savings.
- Changing output length can reverse the ranking.

<img src="assets/concept.svg" alt="Example B · At 0× output A costs 5. At 1× output B wins at 35." width="960">

## Quick start

1. [Download and extract the ZIP](https://github.com/llwwx/ModelSpendScenario/archive/refs/heads/main.zip). Open [index.html](index.html) **from the extracted folder**. The single page runs offline without Node.js, an account or a server.
2. In **Example A**, the table shows Deep at 154.80 and Compact at 304.00. Switch to **Example B** and move **Output-token multiplier** from 0 to 1 to see the winner change.
3. Use **Open JSON** or edit the JSON directly, then click **Analyze**. **Download report** saves `report.json`.

**Reading the view** · In **Example B**, follow the two lines to the intersection. At 0.5× both plans cost 30. Beyond it, plan B grows more slowly.

[Example A](examples/fixture.json) · [Example B](examples/variant.json) · [Browser screenshot](assets/demo.png)

<img src="assets/demo.svg" alt="Node.js · fixture.json · Deep · Example A" width="960">

### Which option wins as output grows?

On **Example B**, click **Save break-even.json** for the [separate diagnostic file](examples/break-even.json). **Download report** still exports the original v1 report.

For each option the calculator intersects the ranges in which its fixed input cost plus scaled output cost is minimal. `from` and `to` are inclusive within 0–4×. A tie can occupy one point or an entire range. `dominated` lists options that never reach a minimum. This calculation includes crossings between slider ticks and uses unrounded costs.

From the project root with Node.js 22 or newer, check `ranges[0].to` for Example B using `costFrontier`. Expected output is `0.5`.

```sh
node -p "require('./core.cjs').costFrontier(require('./examples/variant.json')).ranges[0].to"
```

## How it works

Let `k = tasks × calls_per_task / 1,000,000` and `c = cache_fraction`. Uncached and cached input cost `k × input_tokens × (1 − c) × uncached_per_m` and `k × input_tokens × c × cached_per_m` respectively.

Output adds `k × output_tokens × multiplier × output_per_m`. Costs are sorted before display rounding. Equal totals use the scenario ID as a tiebreaker.

Run the following from the repository root using Node.js 22 or newer.

```sh
node -p "JSON.stringify(require('./core.cjs').analyze(require('./examples/fixture.json'), 1).summary)"
```

A small CI check for Example A can use the same analyzer. Save this as `check.cjs` in the repository root and run `node check.cjs`. The condition is specific to this example.

```js
const { analyze } = require('./core.cjs');
const data = require('./examples/fixture.json');
const r = analyze(data, 1);
console.log(r.summary);
if (r.summary.cheapest !== "Deep" || r.summary.cheapest_cost > 155) process.exitCode = 1;
```

## Input and output

| Field | Contract |
| --- | --- |
| `tasks` | Integer from 0 to 10⁹. |
| `scenarios` | 1–100 scenarios with distinct nonblank `id` strings. |
| `input_tokens / output_tokens / calls_per_task` | Expected tokens per call and calls per task. Fractions are allowed. Each value is between 0 and 10⁹. |
| `uncached_per_m / cached_per_m / output_per_m` | Rates per million tokens in the same currency, each from 0 to 10⁹. |
| `cache_fraction` | Cached fraction of input from 0 to 1. |

**Output-token multiplier** · 0–4 (slider step 0.25). The browser starts at `1`. The API default is `1`.

Example A is a complete input object. Pass the control value as the second argument to `analyze`.

```json
{
  "tasks": 10000,
  "scenarios": [
    {
      "id": "Compact",
      "input_tokens": 8000,
      "output_tokens": 800,
      "cache_fraction": 0.6,
      "uncached_per_m": 2,
      "cached_per_m": 0.5,
      "output_per_m": 8,
      "calls_per_task": 2
    },
    {
      "id": "Deep",
      "input_tokens": 12000,
      "output_tokens": 1500,
      "cache_fraction": 0.8,
      "uncached_per_m": 1.5,
      "cached_per_m": 0.3,
      "output_per_m": 6,
      "calls_per_task": 1
    }
  ]
}
```

The [expected report](examples/fixture.report.json) uses `schema_version: 1` and contains `summary`, `details` and `artifact`. `details.scenarios` gives the three costs and total for each plan. `summary.cost_spread` is the highest total minus the lowest. A table rounds to two decimal places. This tool exports the report only (`artifact: null`).

## Limits

All rates are supplied by you. Add retries to expected calls and account separately for tools and taxes. JavaScript uses floating-point arithmetic, so allow rounding error in checks.

The examples are synthetic. Files opened in the browser are limited to 3,000,000 bytes. Data stays in the tab until you save a report. Reports may contain your input values. Use distinct JSON keys and finite numbers. The editor uses JavaScript `JSON.parse` and duplicate keys keep the last value.

## Development

<img src="assets/badges.svg" alt="Node.js 22+ · 0BSD">

[CI](.github/workflows/ci.yml) covers Node.js 22 and 24 on Linux, Windows and macOS. No packages are required.

```sh
npm test
npm run build
git diff --exit-code -- index.html
npm pack --dry-run
```

Edit [core.cjs](core.cjs) or [src](src/) and rebuild before committing [index.html](index.html). The diff check detects a stale generated page on a clean checkout. Include a minimal synthetic example in a bug report.

[Tests](tests/) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

## License

[0BSD](LICENSE)
