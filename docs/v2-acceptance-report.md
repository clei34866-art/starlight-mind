# 星空心灵 (Starlight Mind) v2.0 工程与质量验收报告

- **在线站点（GitHub Pages）**：https://clei34866-art.github.io/starlight-mind/
- **主分支 (`main`) 里程碑提交链**：
  - **P0 (`12e2ed5`)**：GitHub Pages 子路径部署适配（`VITE_BASE_PATH` / `assetUrl()` / SPA `404.html` / CI 参考模板与纠错 Issue 模板）。
  - **P1 (`29bbd31`)**：`@starlight/design-tokens`（`sky` / `sea` / `paper` 三套主题语义 Token）、14 个 `apps/web/src/ui/` 基础原语与 `/design-system` 展厅。
  - **P2 (`8b3b850`)**：封面构图重制（破折地平线与堆叠防重叠布局）、统一 `IsmHeroShell`、2D 星图缩放分级与全键盘导航、B站优先卡片抽屉、3D 星海（无底色 26px 标题 / 15% 静默星桥 / 折叠时间轴 / `< 768px` 默认 2D 列表探索）与思想实验二维码海报及 `?compare=` 对比编码。
  - **P3 (`40f7f71`)**：路由按需懒加载拆分（仅封面 `/` 同步加载）、`manualChunks` 分包、`vite-plugin-pwa` 离线缓存与无障碍标注调优。
  - **P4 (`feb3f9e`, `ae31e1a`, `ae433c1`, `2392e58`)**：分阶阅读路径、`/books` 原典书架、`/quick/:ismId` 10 分钟速览与长图导出、`/quotes` 名句墙、`/glossary` 术语词典、`/compare` 概念与主义对照及生活问题入口、`/timeline` 人物时间线与谱系图、`/quiz` 60 题 SM-2 自测+连连看+闪卡、`/my-stars` 每日一星与个人星图、`/cinema` 24 部经典主义影单与沉浸影院模式。
  - **P5 (`8543fd9`)**：`@starlight/schema` 引文与审核状态扩展、存在主义 24 节点审校元数据与 `docs/existentialism-v2-audit.md`、`scripts/check-videos.mjs` 双端巡检、`README.md` 与现网部署。

---

## 一、自动化校验与构建结果

| 检查项 | 执行命令 | 实测结果 |
| :--- | :--- | :--- |
| 内容 Schema 校验 | `npm run validate:content` | 通过（6 个主义 JSON 共 144 节点、240 条内边通过，单卡正文 `<= 199/200` 字） |
| 全仓 TypeScript 检查 | `npm run typecheck` | 通过（`schema` / `design-tokens` / `bff` / `web` 四包 0 错误） |
| 全仓生产构建 | `npm run build` | 通过（BFF 与 Web 构建成功，生成 `dist/sw.js` 与 `dist/manifest.webmanifest`） |
| 官方视频健康巡检 | `node scripts/check-videos.mjs` | 通过（**58 / 58** 个唯一官方 YouTube 教育频道视频均返回 HTTP 200，0 失败；含 B 站 HTTP `412` 优雅降级逻辑） |

---

## 二、性能分包与 Lighthouse 真实跑分（实测）

- **首屏 `/` 初始加载 JS Gzip 体积**（目标 `<= 120 KB`）：
  - `react-vendor-*.js`: **`83.73 KB`** gzip
  - `index-*.js`: **`16.30 KB`** gzip（默认路径构建为 `16.28 KB`）
  - **合计首屏初始 JS**：**`100.03 KB` gzip**（`< 120 KB`，Three.js `144.13 KB`、Fuse `9.72 KB`、QRCode `9.97 KB` 均成功延迟拆分）
- **Lighthouse CLI 审计（`npx lighthouse` 针对生产 `vite preview` 实测）**：
  - `/`（封面页）：`Performance = 99` · `Accessibility = 100` · `LCP = 2037ms` · `CLS = 0.011`
  - `/sky/existentialism`（主视界）：`Performance = 99` · `Accessibility = 100` · `LCP = 2131ms` · `CLS = 0`

---

## 三、多视口（1920 / 1366 / 390）与浏览器零报错验收

使用无头 Chrome CDP 脚本针对桌面端 `1920×1080`、笔记本 `1366×768`、移动端 `390×844` 执行自动化访问与水平溢出检测：
- **核心与新增全部界面**：`cover` (`/`)、`sky` (`/sky/existentialism`)、`graph` (`/sky/existentialism/graph`)、`universe` (`/universe`)、`lab` (`/lab`)、`books` (`/books`)、`compare` (`/compare`)、`cinema` (`/cinema`) 共 **8 个关键页面 × 3 套视口 = 24 张截图**：**`0` Console 错误、`0` 页面异常、`0` 水平溢出 (`scrollWidth === clientWidth`)**，代表性截图已通过人工视觉复核确认无遮挡、无文字重叠。
- 早先 P4 独立验证阶段对全部 9 个新页（共 **27 张截图**）同样录得 **0 错误、0 水平溢出**。

---

## 四、学术诚信与后续待人工确认事项

1. **存在主义 24 节点审校状态**：已诚实全部标记 `review.status = "ai_draft"`（详见 `docs/existentialism-v2-audit.md`），5 条综合译意/澄清引文标有 `paraphrase: true`；待哲学专业背景审校人员对照中文定本补充译者、版次与页码并签字后升级为 `"verified"`。
2. **Bilibili 视频接口说明**：实测直接抓取 B 站视图 API 返回 `HTTP 412` 风控挑战，项目未绕过该限制亦未杜撰任何 `BV` 号；所有原片教学均以通过验证的高校/公共教育官方 YouTube 源（界面显式提示「需境外网络」）搭配精准「B 站官方检索」直链呈献。
3. **GitHub Actions CI 工作流文件**：仓库 OAuth 凭据作用域不含 `workflow` scope，无法从本地推送 `.github/workflows/`；完整 CI/CD 定义已保留在 `docs/ci-workflow.template.yml` 供仓库管理员网页端一键启用，现网站点已由 `scripts/deploy-pages.mjs` 成功发布至 `gh-pages` 分支。
