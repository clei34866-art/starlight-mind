import fs from 'node:fs/promises';
import path from 'node:path';
import {
  IsmFileSchema,
  ManifestSchema,
  SearchEntrySchema,
  countBodyCharacters,
} from '../packages/schema/dist/index.js';

const ROOT = process.cwd();
const CONTENT_ISMS_DIR = path.join(ROOT, 'content', 'isms');
const PUBLIC_DATA_DIR = path.join(ROOT, 'apps', 'web', 'public', 'data');
const PUBLIC_ISMS_DIR = path.join(PUBLIC_DATA_DIR, 'isms');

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

  // Verify no unverified bilibiliBvid leaked unless explicitly verified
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

summaries.sort((a, b) => a.order - b.order);

const manifest = ManifestSchema.parse({
  generatedAt: new Date().toISOString(),
  isms: summaries,
});

await fs.writeFile(path.join(PUBLIC_DATA_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
await fs.writeFile(path.join(PUBLIC_DATA_DIR, 'search-index.json'), JSON.stringify(searchEntries, null, 2), 'utf8');

console.log(`Generated manifest.json (${summaries.length} isms) & search-index.json (${searchEntries.length} searchable nodes).`);
