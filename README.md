# 星空心灵 · Starlight Mind (v3.0)

**哲学在星空，心理学在深海。用 10 分钟读懂一个主义，用一组可以拆开看的 3D 装置记住它。**

一个面向桌面端（`1366px – 3840px`）的哲学与心理学双界知识星图：**西方哲学三大体系（星空世界：存在主义 / 斯多葛主义 / 虚无主义）** 与 **现代心理学三大分支（深海世界：精神分析 / 行为主义 / 积极心理学）** 隔海相望，全站共 **144 个可信知识节点**（`114,230` 字详实正文）、**6 座金线铜版画 3D 思想装置**、**3 个经典心理学实验复原** 与 **/universe 天球仪**。

🔗 **在线访问（GitHub Pages）**：https://clei34866-art.github.io/starlight-mind/

[![License: MIT](https://img.shields.io/badge/License-MIT-D9A441.svg)](./LICENSE)
![Node](https://img.shields.io/badge/Node-%3E%3D20-D9A441.svg)
![Stack](https://img.shields.io/badge/Stack-React%2019%20%C2%B7%20Three.js%20%C2%B7%20Tailwind%20v4%20%C2%B7%20Zod-E8C47A.svg)

---

## v3.0 核心能力全景

### 1.「静谧星象仪 × 古籍铜版画」统一设计系统（`DESIGN.md` v1.5.1）
- **单色古铜金体系**：全站基于 [art-pack/tokens.css](./art-pack/tokens.css) 与 `@starlight/design-tokens` 构建，唯一强调色为古铜金 `#D9A441`（亮部 `#E8C47A` / 高光 `#F2DCA8` / 暗金 `#9A7432`），典籍细线 `rgba(217, 164, 65, 0.18)`。星空紫蓝（`#070B1A → #1B2350`）、深海青绿（`#030F15 → #0B3D44`）与虚无近黑（`#05070F`）仅靠底色区分世界。
- **桌面阅读与排版铁律**：思源宋体大标题 + 思源黑体 / Inter 正文 + 等宽数据位，最小中文正文字号 **≥ 14px**，三阶米白对比度均达 WCAG AA ≥ 4.5:1；圆角统一为 `4 / 8 / 16 / 24 px`。
- **美术包 v1.5.1 全量资产**：全部路径经 [assets-manifest.json](./art-pack/assets-manifest.json) 读取：7 枚 `-hero.svg` / 标准 SVG 徽章与 `useEmblemDraw` 描线动画、31 张历史思想家铜版画肖像（800×1200 WebP）与 5 位在世/待补学者徽章首字回退卡、6 件典籍装饰组件（`Divider` / `CornerFrame` / `Quote` / `AstrolabeRing` / `PortraitFrame` / `card-fallback-bg`）、2.5D 最大 `24px` 惯性视差与 6 种主义专属微粒系统 + 深海焦散光纹。

### 2. 金线铜版画 3D 思想装置、经典实验与天球仪
> 所有 3D 场景一律采用 `gold-copperplate` GLSL 交叉排线与法线描边着色器、克制金色泛光（预设参数记录于 [art-pack/DESIGN.md](./art-pack/DESIGN.md)，可在 `/dev/shader-lab` 实时调试），严禁构建写实人物或动物模型（需要人形/动物时一律使用铜版剪影）；所有 3D 学术出处集中登记于 [docs/sources-3d.md](./docs/sources-3d.md)。在无 GPU、WebGL 创建失败或开启「减少动态效果」时，全站 0 白屏、0 报错并自动切换为静态底图与 2D 交互列表。

- **C 组 · 6 座交互思想装置**（聚合总览于 `/lab?mode=installations`，同时在各主义专题页首屏提供直达跳转；使用 **Blender 5.2 + Draco `.glb`** 程序化铜版画建模，支持可旋转镜头、爆炸/剖切视图、点击零件弹出节点卡片与引导导览，并直链相关经典实验）：
  - **存在主义**：《禁闭》的房间（无窗无镜、三色沙发、青铜雕像、裁纸刀与自开之门）
  - **斯多葛主义**：控制二分天平（多立克石柱底座、12 张生活事件卡拖放、`Enchiridion` 第 1 章对照解释）
  - **虚无主义**：熄灭的四角星（开裂 → 崩塌 → 燃尽并聚拢为永恒轮回之环着色器演进）
  - **精神分析**：冰山剖切（第一拓扑意识/前意识/潜意识剖面与第二拓扑本我/自我/超我联动及防御机制标注）
  - **行为主义**：斯金纳箱与累积记录器（切换 FR / VR / FI / VI 四种强化程序与消退实时绘线）
  - **积极心理学**：PERMA 生长之树（L-system 幼苗随 P / E / R / M / A 五滑杆实时生长）
- **E 组 · 3 个经典心理学实验复原**（`/lab?mode=classics`）：
  - **巴甫洛夫经典条件反射**：唾液收集瘘管、计滴器、节拍器，可调 CS–US 配对演示习得、消退与自发恢复。
  - **米尔格拉姆服从权威实验**：15V–450V 共 30 档电击面板按原始标签复原，逐级显示 1963/1974 年原实验服从率与伦理争议。
  - **霍桑工厂照明实验**：继电器装配测验室与产量关系交互演示，并呈现 Levitt & List (2011) 与 Parsons (1974) 对「霍桑效应」的后续再检验。
- **F / G 组 · 3D 下潜转场、天球仪与全站图元**：
  - 跨世界跳转（或 `Shift + ↑ / ↓`）触发 1.2–1.8s 3D 水面下潜/上浮转场。
  - `/universe` 天球仪：黄道铜环与 6 个主义独立可拨动环，下半部沉入深海，点亮「我的星座」已读星点。
  - 统一 24×24 铜版节点类型图标、空状态与 404「未入图海域」插画，及构建期自动生成全站 17 路由 `1200×630` 分享图（`apps/web/public/og/`）。

### 3. 全量可信知识库（144 节点 · 114,230 字）与深度阅读体验
- **双档深度内容**：[content/isms/](./content/isms/) 收录 **存在主义 24 节点深度版**（每节点 `1203–1411` 字）与 **其余 5 主义 120 节点按类型分档标准版**（概念 `600–800` / 人物 `500–800` / 著作 `600–900` / 实验文献 `500–800`），全站共 **114,230 字**（去空白）。
- **固定结构与护栏**：侧边抽屉默认只展开「定义」与「核心观点」，一键或按 `L` 展开 36 字行宽整页长文模式（右侧 13 节目录导航）；含三条展开讲解、来龙去脉（文内术语悬停卡）、具体例子、1–2 条常见误解、**全站 100% 连通的跨世界「对岸视角」**、保留零修改的既有原话、2–3 本经核实出版社与年份的延伸阅读、精选视频、学术出处、审核状态徽章及底部 GitHub 纠错入口。
- **配套探索模块**：2D 神经网络星图（分级标签避让、电影筛选、全键盘操作）、`Ctrl/Cmd + K` 拼音首字母与英文快速搜索、`?` 快捷键弹窗、`/lab` 个人坐标实验与可扫码对比海报、`/compare` 双界对照、`/timeline` 谱系年表、`/books`、`/quotes`、`/glossary`、`/quiz`（SM-2 复习调度）、`/cinema`（24 部核实台词与场景概述影片）与 `/my-stars`。

### 4. 当前版本边界（§13 暂缓项）
- v3.0 聚焦桌面端（`1366px – 3840px`），手机端访问保证正常显示与 0 报错但不作独立布局/性能优化；手机底部标签栏、手势、桌面小组件与 PWA/后端 AI 评分等已移至后续 v3.1 规划。

---

## 仓库结构

```text
starlight-mind/
├── art-pack/                  # 美术包 v1.5.1 权威源（DESIGN.md、tokens.css、assets-manifest.json、SVG/WebP）
├── packages/
│   ├── design-tokens/         # 引入 art-pack/tokens.css 的语义设计令牌包
│   └── schema/                # Zod 共享契约（分档字数校验、body.* 引号校验、审核状态字段）
├── blender/                   # Blender 5.2 Python 程序化建模脚本（导出 Draco .glb 至 apps/web/public/models/）
├── tests/                     # 零依赖 Node 原生自动化测试套件（Schema、GLB 资产、文案守卫、计分编解码）
├── apps/
│   ├── web/                   # React 19 + TypeScript + Vite + Tailwind v4 + Three.js 前端
│   │   ├── public/            # 同步后的 art-pack/、models/ (.glb)、draco/、data/（编译 JSON）、og/（1200x630 分享图）
│   │   └── src/
│   │       ├── components/    # TopHudBar、WallpaperStage、IsmHeroShell、StarSea3DCanvas、NodeCardDrawer 等
│   │       ├── three/         # 铜版画 GLSL 着色器、Draco GLB 加载器、6 座思想装置、3 个经典实验与 3D 下潜转场
│   │       ├── pages/         # 封面、主义页、2D 星图、天球仪、实验（测评/经典复原/6 装置总览）、ShaderLab 等全站页面
│   │       ├── ui/            # ≥ 14px 对话与规范化 UI 原语组件
│   │       ├── lab/           # 个人坐标计分、分享编码与 1080×1520 海报渲染
│   │       └── data/          # 阅读路径、书架、对比、谱系、题库与经核验的影单数据
│   └── bff/                   # 可选本地 Hono + Fuse.js 服务（不参与静态页构建）
├── content/
│   └── isms/                  # 6 个主义权威知识库 JSON（144 节点唯一事实源）
├── docs/                      # P4 字数清单、P5 作者人工审核包、3D 学术出处清单 sources-3d.md 等
└── scripts/                   # sync-art-pack、build-blender-models、generate-og-cards、validate-content、e2e-verify、deploy-pages
```

---

## 本地运行、校验与部署

需要 **Node.js >= 20**：

```bash
# 安装依赖
npm install

# 内容校验（同步美术包 + 生成 1200x630 OG 图 + Schema 分档校验 + 更新 docs/p4-review-checklist.md）
npm run validate:content

# 全仓 TypeScript 类型检查
npm run typecheck

# 运行仓库自动化契约与资产完整度测试
npm test

# 按需重铸 Blender 5.2 Draco .glb 模型（需系统安装 Blender >= 4.0/5.2）
npm run build:models

# 本地前端开发（Vite 开发服务器）
npm run dev

# 全仓同时启动 BFF + 前端开发
npm run dev:full

# 构建全仓 / 构建 GitHub Pages 静态包（支持自定义 VITE_BASE_PATH）
npm run build
VITE_BASE_PATH='/starlight-mind/' npm run build:pages

# 运行本地无头 Chrome 全路由 E2E 门禁（覆盖桌面 + 375px 移动 + WebGL 切换压力检查）
npm run test:e2e

# 巡检视频与外部接口可用性
npm run check:videos

# 发布 apps/web/dist 到 gh-pages 分支（发布前请务必先确认本地备份可用）
npm run deploy:pages
```

---

## 内容治理与人工审核透明机制

1. **学术真实与原话零编造**：所有既定 `quote` 原话保持原样且注明出处；正文 `body.*` 严禁新增引号（由 `validate-content.mjs` 强制门禁校验），电影台词逐条区分核实原台词与无引号「场景概述」，3D 装置与实验出处详列于 [docs/sources-3d.md](./docs/sources-3d.md)。
2. **如实标注审核状态（禁止 AI 代签）**：节点卡片标题下方公开显示审核徽章。存在主义 24 节点与其余 5 主义各 6 个核心概念节点（共 **54 节点必审清单**，见 [docs/p5-human-review-pack.md](./docs/p5-human-review-pack.md) 及 [docs/p4-review-checklist.md](./docs/p4-review-checklist.md) 第四节）保留 `review.status = "ai_draft"`，仅在作者本人逐篇通读核对原典页码后改为 `"human_reviewed"`。
3. **社区纠错直达**：任意节点卡片底部点击 **「报告错误」**，将自动带上节点 ID 跳转至 [GitHub 内容纠错 Issue 模板](./.github/ISSUE_TEMPLATE/content-error.yml)。

## License

[MIT License](./LICENSE)
