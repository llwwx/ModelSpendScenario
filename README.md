# ModelSpendScenario

> Compare planned model usage and find which cost component dominates.

![Actual local browser screenshot](assets/demo.png)

[中文说明](README.zh-CN.md) · [Open index.html](index.html) · [Example A](examples/fixture.json) · [Example B](examples/variant.json)

## Quick start

Download this repository and open `index.html` with a modern browser. No server, build step, account, API key or GPU is needed. Open a local JSON file or paste/edit data, select the analysis control, then download the JSON report. If the operation produces a file (e.g. CSV, SVG or merged text), **Download artifact** saves it separately.

## Input contract

scenarios [{id,input_tokens,output_tokens,cache_fraction,uncached_per_m,cached_per_m,output_per_m,calls_per_task}] and tasks; slider multiplies output tokens, all prices common currency per million tokens. Uses supplied rate assumptions only.

## Boundaries

Not live prices, billing or reimbursement; fractional expected tokens/calls okay. Excludes tools, taxes and retries unless included in calls_per_task.

Data is synthetic in the examples. Everything runs locally, no network requests or persistent storage. JSON numbers use JavaScript number semantics.

## Development

Node.js 22+; no dependencies.

```sh
npm test
npm run build
```

The shipped HTML inlines `core.cjs` and the UI source; regenerate it after changes. `core.cjs` exposes the domain analyzer and render function for Node consumers. Contributions with reproducible counterexamples are welcome.

License: 0BSD.
