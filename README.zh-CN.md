<div align="center">

<img src="assets/banner.zh-CN.svg" width="100%" alt="ModelSpendScenario · 找到两条成本曲线的交点。">

[English](README.md) · **简体中文** · [下载 ZIP](https://github.com/llwwx/ModelSpendScenario/archive/refs/heads/main.zip) · [CI](https://github.com/llwwx/ModelSpendScenario/actions/workflows/ci.yml) · [反馈问题](https://github.com/llwwx/ModelSpendScenario/issues)

**比较缓存和输出长度变化下的推理费用，定位成本交点与始终不占优的方案。**

</div>

> **1 分钟上手** · [下载并解压](https://github.com/llwwx/ModelSpendScenario/archive/refs/heads/main.zip)，双击 [index.html](index.html)，选择 **Example B · Price crossover**。全程离线。
>
> 比较两种模型方案在不同输出长度下的预算。示例 B 的 5,000 个任务在 0.5 倍时两种方案费用均为 **30**。低于 0.5 倍选 A，高于 0.5 倍选 B。拖动滑块即可验证。

费率须使用相同币种，结果是按输入线性推算的预算。 [查看输入](examples/variant.json) · [核对结果](examples/break-even.json)

[下载演示视频 · 34.0 秒 · 1080p · 2.8 MB](https://github.com/llwwx/ModelSpendScenario/releases/download/showcase-20261230/model-spend-scenario-demo.mp4) · [双语字幕](https://github.com/llwwx/ModelSpendScenario/releases/download/showcase-20261230/model-spend-scenario-demo.vtt) · [实测导出 `break-even.json`](https://github.com/llwwx/ModelSpendScenario/releases/download/showcase-20261230/break-even.json) · [发布页](https://github.com/llwwx/ModelSpendScenario/releases/tag/showcase-20261230)

<a href="https://github.com/llwwx/ModelSpendScenario/releases/tag/showcase-20261230"><img src="assets/preview.webp" alt="输出长度如何改变最省钱的方案？" width="100%"></a>

解压仓库后，双击 [assets/watch.html](assets/watch.html) 可按章节播放，也可选取已下载的 MP4 离线观看。

<div align="center">

[使用场景](#使用场景) · [快速开始](#快速开始) · [计算方法](#计算方法) · [输入与输出](#输入与输出) · [适用边界](#适用边界) · [开发验证](#开发验证) · [许可](#许可)

</div>

## 使用场景

一个方案可能每项任务调用两次，另一个方案可能命中更多缓存。只看单价难以取舍。示例 A 以 10,000 项任务比较两组模拟负载。

- 直接比单价会忽略实际调用次数。
- 给全部输入套用同一费率会掩盖缓存收益。
- 输出长度变化可能颠倒成本排序。

<img src="assets/concept.zh-CN.svg" alt="示例 B · 输出倍率为 0 时 A 只需 5，倍率为 1 时 B 以 35 胜出。" width="960">

## 快速开始

1. [下载并解压 ZIP](https://github.com/llwwx/ModelSpendScenario/archive/refs/heads/main.zip)，在解压目录内双击 [index.html](index.html)。页面可独立离线运行，无需安装 Node.js、注册账号或启动服务器。
2. **Example A** 表中 Deep 为 154.80，Compact 为 304.00。进入 **Example B**，把 **Output-token multiplier** 从 0 调到 1，观察成本排名交换。
3. 用 **Open JSON** 载入本地 JSON，也可直接修改输入框。点击 **Analyze**，再用 **Download report** 保存 `report.json`。

**读图提示** · 进入 **Example B**，沿两条线找到交点。输出倍率为 0.5× 时两种方案的费用均为 30，之后 B 的费用上升得更慢。

[示例 A](examples/fixture.json) · [示例 B](examples/variant.json) · [浏览器截图](assets/demo.png)

<img src="assets/demo.zh-CN.svg" alt="Node.js · fixture.json · Deep 合计 · 示例 A" width="960">

### 输出长度如何改变成本排序

在 **Example B** 下点击 **Save break-even.json**，即可单独下载[示例明细](examples/break-even.json)。**Download report** 仍导出原版 v1 报告。

每个方案的费用为固定输入成本加上按倍率计算的输出成本。工具求出该费用最低的区间。`from` 与 `to` 均包含端点，范围为 0 到 4 倍。并列最低可能只在一点，也可能持续整个区间。`dominated` 列出从未最低的方案。计算使用未舍入的费用，也能找到滑块刻度之间的交点。

用 Node.js 22 或更高版本在仓库根目录调用 `costFrontier`，核对示例 B 的 `ranges[0].to`，预期输出 `0.5`。

```sh
node -p "require('./core.cjs').costFrontier(require('./examples/variant.json')).ranges[0].to"
```

## 计算方法

令 `k = tasks × calls_per_task / 1,000,000`，`c = cache_fraction`。未缓存和已缓存输入成本分别为 `k × input_tokens × (1 − c) × uncached_per_m` 和 `k × input_tokens × c × cached_per_m`。

输出成本为 `k × output_tokens × multiplier × output_per_m`。排序按未舍入总额进行，总额相同时按方案 ID 排列。

在仓库根目录使用 Node.js 22 或以上版本运行以下命令。

```sh
node -p "JSON.stringify(require('./core.cjs').analyze(require('./examples/fixture.json'), 1).summary)"
```

可把以下代码保存为仓库根目录的 `check.cjs`，运行 `node check.cjs` 接入 CI。断言针对示例 A，换数据时应相应调整。

```js
const { analyze } = require('./core.cjs');
const data = require('./examples/fixture.json');
const r = analyze(data, 1);
console.log(r.summary);
if (r.summary.cheapest !== "Deep" || r.summary.cheapest_cost > 155) process.exitCode = 1;
```

## 输入与输出

| 字段 | 约束 |
| --- | --- |
| `tasks` | 0 到 10⁹ 的整数。 |
| `scenarios` | 1–100 个方案，`id` 为互异非空字符串。 |
| `input_tokens / output_tokens / calls_per_task` | 单次调用的预期词元数与每项任务的预期调用次数。允许小数，各值在 0 到 10⁹ 之间。 |
| `uncached_per_m / cached_per_m / output_per_m` | 统一币种，每百万词元的费率，各值在 0 到 10⁹ 之间。 |
| `cache_fraction` | 缓存输入占比，范围 0 到 1。 |

**Output-token multiplier** · 0–4 (滑块步长 0.25). 网页初始值为 `1`，API 默认值为 `1`。

示例 A 是完整的输入对象。调用 `analyze` 时把控件值作为第二个参数传入。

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

[预期报告](examples/fixture.report.json) 的版本为 `schema_version: 1`，包含 `summary`、`details` 和 `artifact`。`details.scenarios` 给出每个方案的三项成本与合计。`summary.cost_spread` 是最高总额减最低总额。表格保留两位小数。此工具只导出报告，`artifact` 为 `null`。

## 适用边界

费率由用户提供，重试需计入预期调用次数，工具费用和税费需单独估算。JavaScript 使用浮点运算，校验时请预留舍入误差。

示例使用合成数据。浏览器打开的文件上限为 3,000,000 字节。输入在当前标签页内处理，导出的报告可能包含输入值。请使用唯一的 JSON 键和有限数值。编辑器使用 JavaScript 的 `JSON.parse`，重复键只保留最后一个值。

## 开发验证

<img src="assets/badges.zh-CN.svg" alt="Node.js 22+ · 0BSD">

[CI](.github/workflows/ci.yml) 覆盖 Linux、Windows、macOS 及 Node.js 22、24，无需安装第三方包。

```sh
npm test
npm run build
git diff --exit-code -- index.html
npm pack --dry-run
```

修改 [core.cjs](core.cjs) 或 [src](src/) 后，重新生成并一同提交 [index.html](index.html)。在干净的检出目录运行上述检查，可发现生成页与源码不同步的问题。反馈问题时请附最小合成示例。

[测试](tests/) · [贡献指南](CONTRIBUTING.md) · [更新记录](CHANGELOG.md)

## 许可

[0BSD](LICENSE)
