# 星空心灵 · Starlight Mind

**仰望头顶的星空，潜入心灵的深海** —— 一个将 **西方哲学（星空世界）** 与 **现代心理学（海洋深度）** 平起平坐编织在同一海平面两侧的交互式双世界知识星海与 3D 思想实验平台。

[![License: MIT](https://img.shields.io/badge/License-MIT-e4b363.svg)](./LICENSE)
![Node](https://img.shields.io/badge/Node-%3E%3D20-3db2ff.svg)
![Stack](https://img.shields.io/badge/Stack-React%2019%20%C2%B7%20Three.js%20%C2%B7%20Hono%20%C2%B7%20Zod-5ce1e6.svg)

---

## 视觉预览

| 海平面分界双界封面 | 3D 全景星海与流光星桥 |
| :---: | :---: |
| ![Cover Page](docs/screenshots/cover.png) | ![3D Star-Sea Universe](docs/screenshots/universe-3d.png) |

| 可点选星桥与双界对话卡 | 互动思想实验与个人星海坐标 |
| :---: | :---: |
| ![Bridge Dialogue Card](docs/screenshots/universe-bridge-dialogue.png) | ![Lab Result & 3D Personal Beacon](docs/screenshots/lab-result.png) |

---

## 核心特性

### 1. 六大思想体系 × 144 个学术考据节点
全部 6 座主义均已开放并通过严格 Zod Schema、权威文献 URL 与官方公开课视频核验：
- **↑ 星空 · 哲学（Philosophy Sky）**：`存在主义`、`斯多葛主义`、`虚无主义`
- **↓ 深海 · 心理学（Psychology Sea）**：`行为主义（0–50m 浅滩）`、`积极心理学（50–200m 阳光层）`、`精神分析（1000m+ 深海）`
- 合计 **144 个节点**、**240 条流派内星链**、**15 座去重跨界星桥（含 3 对双向共振双股螺旋）**、单卡正文严格凝练在 `<= 200` 字以内，支持 Video Facade 懒加载与本地学习笔记导出 Markdown。

### 2. `/universe` · 3D 双界全景星海（Three.js + 自定义 GLSL 着色器）
- **海平面分界物理质感**：自研水波镜面 `Y = 0` 分界着色器，跨越天穹与深海时自动联动 Web Audio 程序化声景低通滤波。
- **体积流光星桥 + 穿海涟漪**：15 座星桥采用 `TubeGeometry` + 自定义 GLSL 渐层着色器（暖金 → 海银 → 冰青）、彗星脉冲突进与海平面穿镜涟漪环；支持 3D 射线拾取悬停/点击，飞入双界对望视角并弹出「双界核心张力与回响」对话抽屉。
- **思想最短路径寻路（Dijkstra）**：一键点亮跨越哲学与心理学的最短思想链路（如 `巴甫洛夫 → 永恒轮回`、`潜意识 → 控制二分法`、`上帝已死 → 心流`）。
- **历史演化时间轴**：公元前 450 年至今逐纪元点亮思想星辰。

### 3. `/lab` · 6 站互动思想实验场 & 高清坐标海报
- 为 6 大主义分别定制专属微交互机制：控制二分法分拣台、斯金纳强化实验箱、深海冰山声呐（0→1200m）、永恒轮回午夜敲门、西西弗斯自由滑块、心流黄金通道画板与 PERMA 星尘分配。
- 完成后匹配 **3 × 3 = 9 种双界人格原型**、生成六维上下双界雷达图与 **`1080 × 1520` 高清分享 PNG 海报**，并可一键在 3D 星海中点亮专属个人坐标棱镜灯塔。

---

## 仓库结构

```text
starlight-mind/
├── apps/
│   ├── web/                # React 19 + Vite + Tailwind v4 + Three.js 前端应用
│   │   ├── public/media/wallpapers/   # 6 套暗调无缝循环 MP4 动态壁纸与 WebP 封面
│   │   └── src/
│   │       ├── universe/              # 3D 空间布局、历史纪元插值与加权最短路径算法
│   │       ├── lab/                   # 6 站实验数据、双界评分引擎与 Canvas 海报渲染器
│   │       ├── components/            # StarSea3DCanvas、2D 星图、卡片抽屉、实验组件
│   │       └── pages/                 # Cover / SkyHero / SeaHero / Graph / Universe / Lab
│   └── bff/                # Hono + Fuse.js + Zod Node.js BFF 服务 (/api/universe, /api/search, ...)
├── packages/
│   └── schema/             # 跨前后端共享 TypeScript & Zod 契约
├── content/
│   └── isms/               # 6 个主义权威 JSON 知识库（唯一内容事实源）
├── docs/                   # 内容审校报告与展示截图
└── scripts/                # 内容校验、官方视频 oEmbed 健康巡检、壁纸压制与全栈启动脚本
```

---

## 本地运行与构建

需要 Node.js >= 20。

```bash
# 1. 安装依赖
npm install

# 2. 一键同时启动 BFF (3001) 与 Web 前端 (5173)
npm run dev:full

# 或者仅使用静态构建索引启动前端（无需启动 BFF）
npm run dev
```

常用校验与构建命令：

```bash
npm run validate:content   # 校验全部 6 个主义 JSON 并生成前端静态索引
npm run typecheck          # 全仓 TypeScript 类型检查
npm run build              # 构建 schema / bff / web 生产产物
npm run check:videos       # 实时巡检全站 YouTube oEmbed 视频有效性
```

---

## 内容规范与扩展

每新增或修改一个主义，只需编辑 `content/isms/<ism-id>.json` 并执行 `npm run validate:content`：
- 严格校验 `id` 命名格式、环轨坐标与关系连线完整性
- 强制单卡正文 `definition + points` 不超过 `200` 字符
- 强制每节点最多 2 条来自高校、公共媒体或教育公益组织的真实核验视频

## License

[MIT](./LICENSE) © 2026 [clei34866-art](https://github.com/clei34866-art)
