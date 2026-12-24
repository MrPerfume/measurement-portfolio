# 工业计量数字化系统实践｜Measurement Portfolio

> 工业计量数字化系统实践：业务规则建模、架构权衡、AI 落地与可验证工程防线。

[在线演示](https://mrperfume.github.io/measurement-portfolio/) · [4 篇架构取舍](https://mrperfume.github.io/measurement-portfolio/#cases) · [8 场景交互沙箱](https://mrperfume.github.io/measurement-portfolio/#demo) · [业务说明](docs/BUSINESS_FLOWS.md) · [工程证据](docs/ENGINEERING_EVIDENCE.md) · [GitHub Profile](https://github.com/MrPerfume)

## 核心能力与作品集结构

本仓库为面向工业计量全生命周期的公开重构作品集（产品与全栈工程代表作），采用 **暖纸工业高密风** 与 **零运行时依赖的原生 ESM + CSS** 实现，严格遵循纯静态 CSP `connect-src 'none'` 与 `form-action 'none'`。

| 板块 | 内容 | 入口 |
| --- | --- | --- |
| 首屏能力矩阵 | 两段极速扫证 + AI 兜底、双层不可变台账、四端协同 PWA、零玩具 Mock 工程防线 | [`#top`](https://mrperfume.github.io/measurement-portfolio/#top) |
| 4 篇架构取舍（2026-11～12） | 现场硬约束 → 方案权衡（为何拒绝另一条路）→ 可验证证据 | [`#cases`](https://mrperfume.github.io/measurement-portfolio/#cases) |
| 8 场景交互沙箱 | 兼容原 6 场景 + 新增「三灯分流」「双层台账」跨场景联动与审计检索 | [`#demo`](https://mrperfume.github.io/measurement-portfolio/#demo) |
| 工程证据与视觉画廊 | 规则→测试映射表、3 张交互原型案例图、6 张隔离后台合成图及历史性能对照 | [`#evidence`](https://mrperfume.github.io/measurement-portfolio/#evidence) |
| 公开边界与许可 | 纯静态合成边界、评估许可说明与安全核查链接 | [`#boundary`](https://mrperfume.github.io/measurement-portfolio/#boundary) |

## 四篇 2026-11～12 月架构取舍

1. **[证书两段极速扫描与 AI 视觉退位兜底](docs/BUSINESS_FLOWS.md#triage-case)**：首页秒扫 + 后台静默补全文不卡入库；AI 退位为紫灯扫不出含「见内页」多页扫描件的视觉补扫救兵；L1 硬伤（跨厂区抬头开串、标准器超期等）严禁直出，静态档案差异折叠按需同步且绝不核销硬伤；支持量程单位拆合语义比对（`0~0.1MPa` ↔ `0~100kPa`）与多台合证精准校验。
2. **[双层台账架构（年初只读底板 vs 现行活台账）](docs/BUSINESS_FLOWS.md#baseline-case)**：物理隔离只读表冻结年初底数，日常编辑、证书同步与车间调拨只写现行活台账；顶栏双轨切换、实时变动对比与防公式注入双表独立导出。
3. **[四端协同与安卓 PWA 现场闭环](docs/BUSINESS_FLOWS.md#six-scenarios-overview)**：管理后台、使用部门钉钉极简入口、第三方检测机构免登门户、领导只读看板分工协同，串起预约期 → 开证期 → 异常跟进 → 证齐一键结案。
4. **[可验证工程防线与「不靠玩具 Mock」纪律](docs/ENGINEERING_EVIDENCE.md)**：MariaDB 查询预算约束、CI 静态 UI 防呆守护（拦截裸 `<select>` / 中文 `break-all` / `window.confirm` / 1 字操作钮）与隔离沙箱真实脱敏脏样本演练。

## 8 场景纯静态交互沙箱

- **现场协同**：[`?scenario=weekly#demo`](https://mrperfume.github.io/measurement-portfolio/?scenario=weekly#demo)（周报检）
- **实物外送**：[`?scenario=intake#demo`](https://mrperfume.github.io/measurement-portfolio/?scenario=intake#demo)（计划外收件） · [`?scenario=lab#demo`](https://mrperfume.github.io/measurement-portfolio/?scenario=lab#demo)（在检跟进） · [`?scenario=returns#demo`](https://mrperfume.github.io/measurement-portfolio/?scenario=returns#demo)（取回与领取）
- **共同闭环**：[`?scenario=certificate#demo`](https://mrperfume.github.io/measurement-portfolio/?scenario=certificate#demo)（连续复核） · [`?scenario=audit#demo`](https://mrperfume.github.io/measurement-portfolio/?scenario=audit#demo)（审计闭环，支持实时关键词检索）
- **2026-12 新增**：
  - [`?scenario=triage#demo`](https://mrperfume.github.io/measurement-portfolio/?scenario=triage#demo)（**三灯分流与硬伤解耦**：绿灯直通联动活台账顺延、黄灯硬伤拦停 + 档案同步不核销硬伤、紫灯模拟 AI 视觉补扫转人工核对）
  - [`?scenario=baseline#demo`](https://mrperfume.github.io/measurement-portfolio/?scenario=baseline#demo)（**双层台账与年初底板对比**：现行活台账 / 只读年初底板 / 变动对比 3 态切换）

![统一管理概览：后台隔离环境合成截图，非交互原型](assets/screenshots/01-system-overview.png)

## 本地预览与验证

```bash
bash scripts/build-pages.sh
php -S localhost:4173 -t .pages-dist
```

非浏览器校验（PHP 语法、20 项 PHP 领域测试、Node 8 场景单测、构建与 UI 契约守护、敏感词与 URL 白名单扫描）：

```bash
bash scripts/verify.sh
```

浏览器端到端测试（`1440×900` / `768×1024` / `390×844` 三视口全量验收）：

```bash
npm ci --ignore-scripts
npx playwright install chromium
npm run test:e2e
```

## 公开边界与许可

- 所有演示数据均为人工合成（固定参考时刻 `2026-09-07 17:00`），仅保存于页面内存，零外呼、零 Cookie、零持久化。
- 不包含任何真实公司/人员/检测机构名称、真实测试站域名、真实证书样本、内部日志、私有路径或私有仓 40 位提交标识。
- 不虚构覆盖人数、设备总量或节省工时百分比；历史性能对照保留原始测试边界说明。
- 详见 [架构](docs/ARCHITECTURE.md) · [业务流程](docs/BUSINESS_FLOWS.md) · [工程证据](docs/ENGINEERING_EVIDENCE.md) · [交互验收](docs/INTERACTION_QA.md) · [公开边界](docs/PUBLICATION_BOUNDARY.md) · [安全核查](docs/SECURITY_AUDIT.md) · [许可说明](docs/LICENSE_AND_DATA_BOUNDARY.md)。

`LICENSE` 仅允许作品集查看与技术评估，不是开源许可证。
