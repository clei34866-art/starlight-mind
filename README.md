# 星空心灵 · Starlight Mind (v2.0)

**哲学在星空，心理学在深海 · 一张可以「走进去」的思想地图。**

将一个跨学科探索平台平铺在海平面上下：**西方哲学三大体系（星空世界）** 与 **现代心理学三大分支（海洋深度）** 彼此对望，配套 2D/3D 交互图谱、互动思想实验场、原典书架、概念对比、SM-2 自测记忆系统、经典影单与可分享坐标海报。

🔗 **在线访问（GitHub Pages）**：https://clei34866-art.github.io/starlight-mind/

[![License: MIT](https://img.shields.io/badge/License-MIT-e4b363.svg)](./LICENSE)
![Node](https://img.shields.io/badge/Node-%3E%3D20-3db2ff.svg)
![Stack](https://img.shields.io/badge/Stack-React%2019%20%C2%B7%20Three.js%20%C2%B7%20Tailwind%20v4%20%C2%B7%20PWA-5ce1e6.svg)

---

## v2.0 核心能力全景

### 1. 统一设计系统与三套主题皮肤
- `@starlight/design-tokens` 与 14 个统一 UI 基础组件（`/design-system` 规范展厅），支持一键切换：**夜空主题 (`sky`)**、**深海主题 (`sea`)** 与高对比**纸质阅读主题 (`paper`)**。
- 严格遵循汉语排版最低字号（`>= 13px`）、柔和边界与双世界 5% 主题色克制占比。

### 2. 核心双界探索体验
- **`/` 封面页**：极简星象 + 静谧深海破折地平线构图，初始首包体积控制在 `<= 120 KB` gzip，首帧秒开，移动端自动暂停非首屏重视频。
- **`/sky/:ismId` & `/sea/:ismId` 主视界**：统一左右分栏阅读门户、分阶阅读路径（入门/进阶/原典）以及「10 分钟读懂」核心入口。
- **`/sky|sea/:ismId/graph` 2D 神经网络星图**：按缩放分级显隐标签、防重叠碰撞避让、`Tab / 方向键 / Enter / Esc` 全键盘导航，右栏知识卡片支持 **B站优先 / YouTube（附「需境外网络」标识与 B 站检索）**、Web Speech 有声朗读、Obsidian `.md` 与 Anki `.csv` 导出、审核状态标识及 GitHub 纠错直达。
- **`/universe` 3D 双界全息星海**：26px 无底色标题浮层、极简 15% 平时连线（悬停/选中瞬间点亮）、折叠时间轴、回到全景与首次引导；移动端（`< 768px`）自动默认以清爽 2D 列表探索，支持一键切换 3D。
- **`/lab` 6 站思想小实验场**：结合实时互动作图生成个人精神坐标，输出内含**可扫码二维码 (`1080 × 1520` PNG)** 的高清海报，支持 `?compare=...` 复制链接邀好友同图雷达对比。

### 3. 全链路学习、对比、练习与影像模块
- **学习与阅读**：`/books` 原典书架（含难度、时长、译本线索）、`/quick/:ismId` 10 分钟速览长图与有声导读、`/quotes` 144 条名句墙与图片导出、`/glossary` 48 个核心术语 A-Z 词典。
- **对比与脉络**：`/compare` 概念双栏对照 + 六大主义对照矩阵 + 6 个生活问题入口；`/timeline` 20 位核心思想者年表与「师承/批判/演化」交互谱系图。
- **练习与个人档案**：`/quiz` 60 道情景辨析题（接入 **SM-2 遗忘曲线错题调度**）、概念连连看小游戏、翻面闪卡与学习统计；`/my-stars` 每日一星、144 颗星个人亮灯星图与全量备份导出。
- **电影与影像**：`/cinema` 24 部经典影片纯文本场景解析卡（零侵权片段）、6 条「看电影读三节点」路径、沉浸影院模式、私人影评笔记与三幕字幕短片预览。

### 4. PWA 离线可用与 GitHub Pages 自动构建
- 内置 `vite-plugin-pwa` Service Worker 缓存策略（知识库 JSON `StaleWhileRevalidate`、静图 `CacheFirst`），访问一次即可离线查阅核心星图。

---

## 仓库结构

```text
starlight-mind/
├── packages/
│   ├── design-tokens/      # 三套主题语义 Token (sky / sea / paper)
│   └── schema/             # 前后端共享 Zod Schema 契约（含治理与扩展引文字段）
├── apps/
│   ├── web/                # React 19 + Vite + Tailwind v4 + Three.js + PWA 前端
│   │   ├── public/media/wallpapers/   # WebP 静态封面与循环背景视频
│   │   └── src/
│   │       ├── ui/                    # 14 个标准 UI 原语组件
│   │       ├── data/                  # 阅读路径、书架、对比、谱系、题库、影单扩展模块
│   │       ├── lab/                   # 实验评分、双人分享编码与二维码海报渲染
│   │       ├── components/            # 3D 星海、2D 星图、节点卡片抽屉、全局搜索
│   │       └── pages/                 # 全站 17 个页面路由（首屏之外全懒加载）
│   └── bff/                # Hono + Fuse.js 本地 BFF 服务
├── content/
│   └── isms/               # 6 个主义权威知识库 JSON（核心事实源）
├── docs/                   # 内容审校清单、验收报告与 CI/CD 模板
└── scripts/                # Schema 校验、视频健康巡检与 GitHub Pages 部署脚本
```

---

## 本地运行、校验与部署

需要 Node.js >= 20：

```bash
# 安装依赖
npm install

# 本地前端开发（使用静态编译索引）
npm run dev

# 全仓开发（同时启动 BFF 3001 + Web 5173）
npm run dev:full

# 内容 Schema 校验 + TypeScript 类型检查 + 全仓构建
npm run validate:content
npm run typecheck
npm run build

# 巡检官方视频可用性（YouTube oEmbed & B站接口 412 优雅降级）
npm run check:videos

# 构建并发布至 GitHub Pages (gh-pages 分支)
npm run deploy:pages
```

---

## 内容治理与纠错贡献指南

每个知识节点遵循严格考据与透明审核机制（详见 [`docs/existentialism-v2-audit.md`](./docs/existentialism-v2-audit.md)）：
1. **状态透明**：未经领域学者人工终审签字的条目保持 `review.status = "ai_draft"`（前端显示「AI 整理，待审核」）。
2. **学术诚信**：严禁虚构书目页码、译者或未经核实的视频 ID；意译综述引文均标有 `paraphrase: true`。
3. **快速纠错**：在任意节点卡片底部点击 **「报告错误」**，将自动填入节点 ID 并跳转 [GitHub 内容纠错模板](./.github/ISSUE_TEMPLATE/content-error.yml)。

## License

MIT License
