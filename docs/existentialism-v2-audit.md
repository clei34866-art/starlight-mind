# 存在主义 (`existentialism.json`) 24 节点内容治理与审校清单 (v2.0)

本文档记录 `content/isms/existentialism.json` 全部 **24 个知识节点** 的自动化核验现状，以及面向哲学专业审校者的**人工终审签字清单**。

> **学术诚信原则**：本清单由脚本按仓库实际 JSON 生成；未经过人工哲学教授或译本原书页码逐条对照前，所有节点均诚实标注为 `review.status = "ai_draft"`，界面抽屉底部均显示「AI 整理，待审核」提示与 GitHub 纠错入口，**不伪造已审核状态、不编造译者页码或未验证 BV 号**。

## 一、视频源与 B 站接口实测说明

- 当前存在主义节点中共 **16 个节点** 挂载了经过 YouTube oEmbed 验证的高校/教育频道视频（如 Stanford Encyclopedia / CrashCourse / Academy of Ideas / Wireless Philosophy 等）以及对应的 **B 站官方检索关键词**。
- **B 站 `bilibiliBvid` 调研结果**：直接请求 Bilibili 公开视图接口 `https://api.bilibili.com/x/web-interface/view?bvid=...` 时，服务端返回 **`HTTP 412`（环境反爬/风控挑战）**；按照「绝不绕过反爬、绝不盲猜/伪造 `BV` 号」原则，仓库不在未确认播放真实有效性的前提下硬写入猜测 `BV` 号。用户端视频抽屉已实装 **B站源优先结构 + YouTube 源显式标注「需境外网络」与一键「B 站官方检索」直链**，`scripts/check-videos.mjs` 也已兼容 B 站 `412` 优雅降级巡检。

## 二、24 节点自动化初核台账与人工终审清单

| # | 节点 ID | 标题 | 正文字数 | 引文状态 | 视频条目 | 人工终审状态 | 签字确认 |
| :---: | :--- | :--- | :---: | :--- | :---: | :--- | :---: |
| 01 | `existentialism:concept:existence-precedes-essence` | 存在先于本质 | 157 / 200 | 已标注原典出处（待核中译本页码） | 2 | `ai_draft` | `[ ]` |
| 02 | `existentialism:concept:radical-freedom` | 绝对自由 | 160 / 200 | 已标注原典出处（待核中译本页码） | 2 | `ai_draft` | `[ ]` |
| 03 | `existentialism:concept:bad-faith` | 自欺 (Bad Faith) | 157 / 200 | 已标注《存在与虚无》章节 | 0 | `ai_draft` | `[ ]` |
| 04 | `existentialism:concept:absurd` | 荒诞 | 162 / 200 | 已标注《西西弗神话》（待核页码） | 2 | `ai_draft` | `[ ]` |
| 05 | `existentialism:concept:angst` | 焦虑 (Angst) | 171 / 200 | 已标注《焦虑的概念》 | 1 | `ai_draft` | `[ ]` |
| 06 | `existentialism:concept:being-towards-death` | 向死而生 | 169 / 200 | 已标注《存在与时间》§50 | 1 | `ai_draft` | `[ ]` |
| 07 | `existentialism:concept:subjectivity` | 主体性 | 175 / 200 | 已标注克尔凯郭尔 1846 文本 | 1 | `ai_draft` | `[ ]` |
| 08 | `existentialism:concept:the-other` | 他者 | 180 / 200 | 已诚实标记 `paraphrase: true`（含澄清语） | 1 | `ai_draft` | `[ ]` |
| 09 | `existentialism:figure:sartre` | 让-保罗·萨特 | 171 / 200 | 已标注 1946 讲演文本 | 1 | `ai_draft` | `[ ]` |
| 10 | `existentialism:figure:camus` | 阿尔贝·加缪 | 165 / 200 | 已标注《西西弗神话》开篇 | 1 | `ai_draft` | `[ ]` |
| 11 | `existentialism:figure:kierkegaard` | 索伦·克尔凯郭尔 | 172 / 200 | 已标注 1835 日记条目 | 0 | `ai_draft` | `[ ]` |
| 12 | `existentialism:figure:heidegger` | 马丁·海德格尔 | 174 / 200 | 已标注《关于人道主义的书信》 | 0 | `ai_draft` | `[ ]` |
| 13 | `existentialism:figure:beauvoir` | 西蒙娜·德·波伏娃 | 184 / 200 | 已标注《第二性》第二卷开篇 | 1 | `ai_draft` | `[ ]` |
| 14 | `existentialism:figure:nietzsche` | 弗里德里希·尼采 | 171 / 200 | 已标注《快乐的科学》§125 | 1 | `ai_draft` | `[ ]` |
| 15 | `existentialism:book:existentialism-is-a-humanism` | 《存在主义是一种人道主义》 | 165 / 200 | 已标注 1946 单行本 | 1 | `ai_draft` | `[ ]` |
| 16 | `existentialism:book:being-and-nothingness` | 《存在与虚无》 | 163 / 200 | 已标注第四部第二章结语 | 0 | `ai_draft` | `[ ]` |
| 17 | `existentialism:book:myth-of-sisyphus` | 《西西弗神话》 | 167 / 200 | 已标注末章结语 | 2 | `ai_draft` | `[ ]` |
| 18 | `existentialism:book:being-and-time` | 《存在与时间》 | 171 / 200 | 已标注第一篇第一章 §9 | 0 | `ai_draft` | `[ ]` |
| 19 | `existentialism:book:the-second-sex` | 《第二性》 | 171 / 200 | 已标注 1949 导言 | 1 | `ai_draft` | `[ ]` |
| 20 | `existentialism:book:fear-and-trembling` | 《恐惧与颤栗》 | 177 / 200 | 已标注〈问题一〉 | 0 | `ai_draft` | `[ ]` |
| 21 | `existentialism:article:sep-existentialism` | SEP: Existentialism | 168 / 200 | 原文摘要 + 中文转述 (`paraphrase: true`) | 2 | `ai_draft` | `[ ]` |
| 22 | `existentialism:article:sep-sartre` | SEP: Jean-Paul Sartre | 157 / 200 | 原文摘要 + 中文转述 (`paraphrase: true`) | 0 | `ai_draft` | `[ ]` |
| 23 | `existentialism:article:sep-camus` | SEP: Albert Camus | 159 / 200 | 原文摘要 + 中文转述 (`paraphrase: true`) | 1 | `ai_draft` | `[ ]` |
| 24 | `existentialism:article:sep-kierkegaard` | SEP: Kierkegaard | 165 / 200 | 原文摘要 + 中文转述 (`paraphrase: true`) | 0 | `ai_draft` | `[ ]` |

## 三、人工终审操作指引

1. 对照常用学术中译本（如陈宣良译《存在与虚无》、陈嘉映/王庆节译《存在与时间》、郑克鲁译《第二性》）在 `quote` 对象中补充精确的 `translator`、`edition` 与 `page` 字段。
2. 如经核实引文非逐字引述，请保留 `paraphrase: true`。
3. 核验无误后，将该节点 `review.status` 更新为 `"verified"` 并填入 `reviewer` 与 `reviewedAt`（`YYYY-MM-DD`），然后运行：
   ```bash
   npm run validate:content
   ```
