import type { KnowledgeNode } from '@starlight/schema';
import type { NodeNote } from '../store/useUserStore';

function escapeCsvCell(val: string): string {
  const clean = val.replace(/\r?\n+/g, ' ').replace(/"/g, '""');
  return `"${clean}"`;
}

/**
 * Generates Obsidian-ready Markdown with YAML frontmatter and [[wikilink]] tags.
 */
export function buildObsidianMarkdownBundle(
  notes: NodeNote[],
  nodesById?: Map<string, { ismTitle: string; node: KnowledgeNode }>,
): string {
  if (notes.length === 0) {
    return '# 星空心灵 · Obsidian 知识库导出\n\n暂无笔记。\n';
  }

  const sections: string[] = [
    '---',
    'source: starlight-mind',
    `exported_at: ${new Date().toISOString()}`,
    `total_notes: ${notes.length}`,
    'tags: [starlight-mind, philosophy, psychology]',
    '---',
    '',
    '# 星空心灵 · Obsidian 笔记合集',
    '',
  ];

  const sorted = [...notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  for (const n of sorted) {
    const info = nodesById?.get(n.nodeId);
    const links =
      info?.node.tags.slice(0, 3).map((t) => `[[${t}]]`).join(' ') ?? `[[${n.ismTitle}]]`;

    sections.push(`## [[${n.nodeTitle}]]`);
    sections.push(
      `- 所属主义：[[${n.ismTitle}]]（${n.world === 'sky' ? '#星空哲学' : '#深海心理'}）`,
    );
    sections.push(`- 节点 ID：\`${n.nodeId}\``);
    sections.push(`- 关联标签：${links}`);
    sections.push(`- 更新时间：${n.updatedAt.slice(0, 10)}`);
    if (info) {
      sections.push('', `> ${info.node.definition}`);
    }
    sections.push('', n.text.trim(), '', '---', '');
  }

  return sections.join('\n');
}

/**
 * Generates UTF-8 BOM Anki CSV (Front, Back, Tags) from noted/favorited/selected nodes.
 */
export function buildAnkiCsv(
  nodes: Array<{ ismId: string; ismTitle: string; node: KnowledgeNode }>,
  notesMap?: Record<string, NodeNote>,
): string {
  const rows: string[] = ['Front,Back,Tags'];
  for (const { ismId, ismTitle, node } of nodes) {
    const front = `${node.title} (${node.enTitle})`;
    const noteText = notesMap?.[node.id]?.text?.trim();
    const pointsHtml = node.points.map((p, idx) => `${idx + 1}. ${p}`).join(' | ');
    const backParts = [
      node.definition,
      pointsHtml,
      `原话：${node.quote.text}（${node.quote.attribution}）`,
      noteText ? `个人笔记：${noteText}` : '',
    ].filter(Boolean);
    const back = backParts.join(' — ');
    const tags = `starlight-mind ${ismId} ${ismTitle} ${node.type}`;
    rows.push(`${escapeCsvCell(front)},${escapeCsvCell(back)},${escapeCsvCell(tags)}`);
  }
  return `\uFEFF${rows.join('\n')}`;
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
