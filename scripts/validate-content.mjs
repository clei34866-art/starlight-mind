import fs from 'node:fs/promises';
import path from 'node:path';
import {
  IsmFileSchema,
  ManifestSchema,
  SearchEntrySchema,
  countBodyCharacters,
  countExpandedNodeCharacters,
  getNodeLengthBounds,
} from '../packages/schema/dist/index.js';

const ROOT = process.cwd();
const CONTENT_ISMS_DIR = path.join(ROOT, 'content', 'isms');
const PUBLIC_DATA_DIR = path.join(ROOT, 'apps', 'web', 'public', 'data');
const PUBLIC_ISMS_DIR = path.join(PUBLIC_DATA_DIR, 'isms');
const REVIEW_CHECKLIST_PATH = path.join(ROOT, 'docs', 'p4-review-checklist.md');

const QUOTE_MARK_RE = /[“”「」"]/;

const files = (await fs.readdir(CONTENT_ISMS_DIR)).filter((f) => f.endsWith('.json')).sort();
if (files.length === 0) {
  throw new Error('No ism JSON files found in content/isms');
}

await fs.mkdir(PUBLIC_ISMS_DIR, { recursive: true });

const summaries = [];
const searchEntries = [];
const allIsms = [];
const ismIdSet = new Set();

for (const file of files) {
  const fullPath = path.join(CONTENT_ISMS_DIR, file);
  const raw = JSON.parse(await fs.readFile(fullPath, 'utf8'));
  const parsed = IsmFileSchema.parse(raw);

  if (ismIdSet.has(parsed.id)) {
    throw new Error(`Duplicate ism id: ${parsed.id}`);
  }
  ismIdSet.add(parsed.id);
  allIsms.push(parsed);

  let maxBody = 0;
  let videoCount = 0;
  for (const node of parsed.nodes) {
    const len = countBodyCharacters(node.definition, node.points);
    if (len > maxBody) maxBody = len;
    if (node.videos.length > 0) videoCount += 1;

    const searchItem = SearchEntrySchema.parse({
      id: node.id,
      slug: node.slug,
      ismId: parsed.id,
      ismTitle: parsed.title,
      world: parsed.world,
      type: node.type,
      title: node.title,
      enTitle: node.enTitle,
      definition: node.definition,
      pointsText: node.points.join(' '),
      tags: node.tags,
      hasVideo: node.videos.length > 0,
    });
    searchEntries.push(searchItem);
  }

  await fs.writeFile(
    path.join(PUBLIC_ISMS_DIR, `${parsed.id}.json`),
    JSON.stringify(parsed, null, 2),
    'utf8',
  );

  summaries.push({
    id: parsed.id,
    title: parsed.title,
    enTitle: parsed.enTitle,
    world: parsed.world,
    status: parsed.status,
    order: parsed.order,
    estimatedMinutes: parsed.estimatedMinutes,
    epigraph: parsed.epigraph,
    summary: parsed.summary,
    nodeCount: parsed.nodes.length,
    videoCount,
    visual: parsed.visual,
  });

  console.log(
    `Validated ${file}: status=${parsed.status}, nodes=${parsed.nodes.length}, edges=${parsed.edges.length}, videosOnNodes=${videoCount}, maxBodyChars=${maxBody}/200`,
  );
}

// Cross-ism validation + P4 prose rules & review checklist generation
const allNodeIdSet = new Set();
for (const ism of allIsms) {
  for (const node of ism.nodes) {
    allNodeIdSet.add(node.id);
  }
}

let totalExpanded = 0;
let totalNodesAll = 0;
let totalHumanReviewed = 0;
let totalAiDraft = 0;
const ismStatsRows = [];
const overCapRows = [];
const needsCheckRows = [];
const reviewStatsRows = [];

for (const ism of allIsms) {
  let ismExpandedCount = 0;
  let ismHumanReviewed = 0;
  let ismAiDraft = 0;
  let ismConceptReviewed = 0;
  const byType = new Map();

  for (const node of ism.nodes) {
    totalNodesAll += 1;
    const reviewStatus = node.review?.status ?? 'ai_draft';
    if (reviewStatus === 'human_reviewed') {
      totalHumanReviewed += 1;
      ismHumanReviewed += 1;
      if (node.type === 'concept') {
        ismConceptReviewed += 1;
      }
    } else {
      totalAiDraft += 1;
      ismAiDraft += 1;
    }

    if (!node.body) continue;
    ismExpandedCount += 1;
    totalExpanded += 1;

    // 1. Cross-world counterpart nodeIds check
    for (const cid of node.body.counterpart?.nodeIds ?? []) {
      if (!allNodeIdSet.has(cid)) {
        throw new Error(`Broken counterpart nodeId ${cid} referenced by ${node.id}`);
      }
    }

    // 2. Zero new quotation marks inside body.*
    const bodyStrings = [
      ...(node.body.explain ?? []),
      node.body.context ?? '',
      node.body.example ?? '',
      ...(node.body.misconceptions ?? []).flatMap((m) => [m.wrong, m.right]),
      node.body.counterpart?.text ?? '',
    ];
    for (const s of bodyStrings) {
      if (QUOTE_MARK_RE.test(s)) {
        throw new Error(`Forbidden quotation mark inside P4 body prose of ${node.id}: ${s.slice(0, 60)}`);
      }
    }

    const chars = countExpandedNodeCharacters(node);
    const bounds = getNodeLengthBounds(ism.id, node.type);
    if (!byType.has(node.type)) {
      byType.set(node.type, []);
    }
    byType.get(node.type).push(chars);

    if (chars > bounds.max) {
      overCapRows.push({
        ism: ism.title,
        id: node.id,
        title: node.title,
        type: node.type,
        chars,
        max: bounds.max,
      });
    }

    const allNodeText = JSON.stringify(node);
    if (allNodeText.includes('待人工核对')) {
      needsCheckRows.push({
        ism: ism.title,
        id: node.id,
        title: node.title,
        type: node.type,
      });
    }
  }

  if (ismExpandedCount > 0) {
    for (const [type, arr] of byType.entries()) {
      const minC = Math.min(...arr);
      const maxC = Math.max(...arr);
      const avgC = Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);
      const b = getNodeLengthBounds(ism.id, type);
      ismStatsRows.push({
        ism: ism.title,
        ismId: ism.id,
        type,
        count: arr.length,
        minC,
        maxC,
        avgC,
        tier: `${b.min}–${b.max}`,
      });
    }
    console.log(
      `  [P4] ${ism.id}: expanded=${ismExpandedCount}/${ism.nodes.length}, quoteViolations=0`,
    );
  }

  const isEx = ism.id === 'existentialism';
  const quotaTarget = isEx ? ism.nodes.length : 6;
  const quotaCompleted = isEx ? ismHumanReviewed : Math.min(ismConceptReviewed, 6);
  const quotaNote = isEx
    ? `${quotaCompleted} / 24（全量必审）`
    : `${quotaCompleted} / 6（§8.4 ≥5 核心概念；已审概念 ${ismConceptReviewed}）`;

  reviewStatsRows.push({
    ism: ism.title,
    ismId: ism.id,
    total: ism.nodes.length,
    humanReviewed: ismHumanReviewed,
    aiDraft: ismAiDraft,
    conceptReviewed: ismConceptReviewed,
    quotaTarget,
    quotaCompleted,
    quotaNote,
  });
}

const totalQuotaTarget = reviewStatsRows.reduce((s, r) => s + r.quotaTarget, 0);
const totalQuotaCompleted = reviewStatsRows.reduce((s, r) => s + r.quotaCompleted, 0);

if (totalExpanded > 0) {
  const lines = [
    '# P4 节点扩充字数与人工复核清单（自动生成）',
    '',
    `> 当前已扩充节点：**${totalExpanded} / 144**；所有 \`body.*\` 正文引号新增检查：**0 条违规**；跨界 \`counterpart.nodeIds\` 引用检查：**全部有效**。`,
    '',
    '## 一、各主义按节点类型分档字数统计',
    '',
    '| 主义 | 类型 | 节点数 | 目标区间（字） | 实测最小 | 实测最大 | 均值 |',
    '| :--- | :--- | :---: | :---: | :---: | :---: | :---: |',
    ...ismStatsRows.map(
      (r) => `| ${r.ism} | ${r.type} | ${r.count} | ${r.tier} | ${r.minC} | ${r.maxC} | ${r.avgC} |`,
    ),
    '',
    '## 二、超出软上限复核清单（仅记录供人工决定删减或保留，不阻断构建）',
    '',
    ...(overCapRows.length > 0
      ? overCapRows.map((o) => `- **${o.ism}** · \`${o.id}\`（${o.title} · ${o.type}）：${o.chars} 字（软上限 ${o.max}）`)
      : ['- 无超出分档软上限的节点。']),
    '',
    '## 三、标注「待人工核对」条目清单',
    '',
    ...(needsCheckRows.length > 0
      ? needsCheckRows.map((c) => `- **${c.ism}** · \`${c.id}\`（${c.title} · ${c.type}）：含「待人工核对」标记`)
      : ['- 当前已扩充节点中暂无标记「待人工核对」条目（引文页码均留待 P5 通读核对）。']),
    '',
    '## 四、人工审核进度统计（P5）',
    '',
    `> 按项目书 §8.4 与 §10 规定，仅当作者本人通读原典出处、译本页码与正文并确认后，方可将对应节点的 \`review.status\` 由 \`ai_draft\` 改为 \`human_reviewed\`；AI 代理严禁代签。当前进度：**${totalHumanReviewed} / ${totalNodesAll} \`human_reviewed\`**（§8.4 必审配额完成：**${totalQuotaCompleted} / ${totalQuotaTarget}**），清单见 [docs/p5-human-review-pack.md](./p5-human-review-pack.md)。`,
    '',
    '| 主义 | 节点总数 | 已人工终审 (`human_reviewed`) | 待审核 (`ai_draft`) | 核心概念已审 | §8.4 必审配额 |',
    '| :--- | :---: | :---: | :---: | :---: | :--- |',
    ...reviewStatsRows.map(
      (r) =>
        `| ${r.ism} | ${r.total} | ${r.humanReviewed} | ${r.aiDraft} | ${r.conceptReviewed} | ${r.quotaNote} |`,
    ),
    `| **全站合计** | **${totalNodesAll}** | **${totalHumanReviewed}** | **${totalAiDraft}** | **${reviewStatsRows.reduce((s, r) => s + r.conceptReviewed, 0)}** | **${totalQuotaCompleted} / ${totalQuotaTarget} 已完成** |`,
    '',
  ];
  await fs.writeFile(REVIEW_CHECKLIST_PATH, lines.join('\n'), 'utf8');
  console.log(
    `Generated docs/p4-review-checklist.md (${totalExpanded} expanded nodes, ${overCapRows.length} soft-over-cap, ${needsCheckRows.length} needs-check, humanReviewed=${totalHumanReviewed}/${totalNodesAll}).`,
  );
}

summaries.sort((a, b) => a.order - b.order);

const manifest = ManifestSchema.parse({
  generatedAt: new Date().toISOString(),
  isms: summaries,
});

await fs.writeFile(path.join(PUBLIC_DATA_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
await fs.writeFile(path.join(PUBLIC_DATA_DIR, 'search-index.json'), JSON.stringify(searchEntries, null, 2), 'utf8');

console.log(`Generated manifest.json (${summaries.length} isms) & search-index.json (${searchEntries.length} searchable nodes).`);
