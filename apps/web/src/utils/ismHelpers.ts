import type { IsmData, KnowledgeNode } from '@starlight/schema';

export interface TenMinutePrimer {
  concepts: KnowledgeNode[]; // 3 core concepts
  figure: KnowledgeNode | null; // 1 representative figure
  book: KnowledgeNode | null; // 1 starter book
  allNodes: KnowledgeNode[];
}

export function pickTenMinutePrimer(ism: IsmData): TenMinutePrimer {
  const stepOrder = ism.readingPath?.steps ?? [];
  const byId = new Map(ism.nodes.map((n) => [n.id, n]));

  const conceptCandidates: KnowledgeNode[] = [];
  for (const sid of stepOrder) {
    const n = byId.get(sid);
    if (n && n.type === 'concept' && !conceptCandidates.includes(n)) {
      conceptCandidates.push(n);
    }
  }
  for (const n of ism.nodes) {
    if (n.type === 'concept' && !conceptCandidates.includes(n)) {
      conceptCandidates.push(n);
    }
  }
  const concepts = conceptCandidates.slice(0, 3);

  let figure: KnowledgeNode | null = null;
  for (const sid of stepOrder) {
    const n = byId.get(sid);
    if (n && n.type === 'figure') {
      figure = n;
      break;
    }
  }
  if (!figure) figure = ism.nodes.find((n) => n.type === 'figure') ?? null;

  let book: KnowledgeNode | null = null;
  for (const sid of stepOrder) {
    const n = byId.get(sid);
    if (n && n.type === 'book') {
      book = n;
      break;
    }
  }
  if (!book) book = ism.nodes.find((n) => n.type === 'book') ?? null;

  const allNodes = [...concepts, figure, book].filter((x): x is KnowledgeNode => Boolean(x));
  return { concepts, figure, book, allNodes };
}
