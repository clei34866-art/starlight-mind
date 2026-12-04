import type { SearchEntry } from '@starlight/schema';

const zhCollator =
  typeof Intl !== 'undefined' ? new Intl.Collator('zh-CN') : null;
const PY_LETTERS = 'ABCDEFGHJKLMNOPQRSTWXYZ';
const PY_BOUNDARIES = '阿八擦搭鹅发噶哈讥喀垃妈拿哦啪期然撒塌挖昔压匝';

function getPinyinInitial(ch: string): string {
  if (!/[\u4e00-\u9fff]/.test(ch)) {
    return /[a-z0-9]/i.test(ch) ? ch.toLowerCase() : '';
  }
  if (!zhCollator) return '';
  for (let i = PY_LETTERS.length - 1; i >= 0; i--) {
    if (zhCollator.compare(ch, PY_BOUNDARIES[i]) >= 0) {
      return PY_LETTERS[i].toLowerCase();
    }
  }
  return '';
}

export function toPinyinInitials(text: string): string {
  let out = '';
  for (const ch of text) {
    out += getPinyinInitial(ch);
  }
  return out;
}

const FULL_PINYIN_ALIASES: Record<string, string[]> = {
  existentialism: ['cunzai', 'cunzai zhuyi', 'sate', 'jiamiu', 'qikegeer', 'haidegeer'],
  stoicism: ['siduoge', 'siduoge zhuyi', 'aobiketaide', 'aoleliu', 'sainieka', 'kongzhi'],
  nihilism: ['xuwu', 'xuwu zhuyi', 'nicai', 'shubenhuah', 'qiaolang'],
  behaviorism: ['xingwei', 'xingwei zhuyi', 'bafuluofu', 'sijinna', 'huasheng', 'qianghua'],
  'positive-psychology': ['jiji', 'jiji xinlixue', 'xinliu', 'seligman', 'chengzhang'],
  psychoanalysis: ['jingshen', 'jingshen fenxi', 'foluoyide', 'rongge', 'qianyishi', 'jiaolv'],
};

export function enhanceSearchFilter(entries: SearchEntry[], rawQuery: string): SearchEntry[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return entries;
  const compactQ = q.replace(/\s+/g, '');

  const scored: Array<{ entry: SearchEntry; score: number }> = [];
  for (const entry of entries) {
    const titleLower = entry.title.toLowerCase();
    const enLower = entry.enTitle.toLowerCase();
    const ismLower = entry.ismTitle.toLowerCase();
    const tagsJoined = entry.tags.join(' ').toLowerCase();
    const titleInitials = toPinyinInitials(entry.title);
    const ismInitials = toPinyinInitials(entry.ismTitle);
    const aliases = FULL_PINYIN_ALIASES[entry.ismId] ?? [];

    let score = 0;
    if (titleLower === compactQ) score += 120;
    else if (titleLower.includes(compactQ)) score += 90;
    if (enLower.includes(q) || enLower.includes(compactQ)) score += 80;
    if (titleInitials.startsWith(compactQ)) score += 75;
    else if (titleInitials.includes(compactQ)) score += 60;
    if (ismLower.includes(compactQ) || ismInitials.startsWith(compactQ)) score += 50;
    if (tagsJoined.includes(q)) score += 45;
    if (entry.definition.toLowerCase().includes(q)) score += 35;
    if (entry.pointsText.toLowerCase().includes(q)) score += 20;
    if (aliases.some((a) => a.replace(/\s+/g, '').includes(compactQ))) score += 40;

    if (score > 0) scored.push({ entry, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => s.entry);
}
