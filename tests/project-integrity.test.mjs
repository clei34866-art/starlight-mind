import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build as esbuild } from 'esbuild';
import { IsmFileSchema } from '@starlight/schema';

const ROOT = process.cwd();

const EXPECTED_MODELS = [
  'exp-pavlov.glb',
  'exp-milgram.glb',
  'exp-hawthorne.glb',
  'inst-behaviorism.glb',
  'inst-existentialism.glb',
  'inst-stoicism.glb',
  'inst-psychoanalysis.glb',
  'inst-nihilism.glb',
  'inst-positive-psychology.glb',
];

async function collectTsFiles(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectTsFiles(full)));
    } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
      files.push(full);
    }
  }
  return files;
}

test('content/isms JSON files pass Zod schema and cross-world counterpart integrity (144 nodes)', async () => {
  const dir = path.join(ROOT, 'content', 'isms');
  const entries = (await fs.readdir(dir)).filter((f) => f.endsWith('.json')).sort();
  assert.equal(entries.length, 6, 'Expected exactly 6 ism JSON files');

  const allNodes = new Map();
  const parsedIsms = [];
  for (const file of entries) {
    const raw = JSON.parse(await fs.readFile(path.join(dir, file), 'utf8'));
    const parsed = IsmFileSchema.parse(raw);
    parsedIsms.push(parsed);
    for (const node of parsed.nodes) {
      allNodes.set(node.id, { node, world: parsed.world });
    }
  }

  assert.equal(allNodes.size, 144, 'Expected 144 unique nodes across all 6 isms');

  for (const ism of parsedIsms) {
    for (const node of ism.nodes) {
      const counterpartIds = node.body?.counterpart?.nodeIds ?? [];
      assert.ok(counterpartIds.length >= 1, `${node.id} must link at least one counterpart node`);
      for (const targetId of counterpartIds) {
        const target = allNodes.get(targetId);
        assert.ok(target, `${node.id} counterpart target missing: ${targetId}`);
        assert.notEqual(
          target.world,
          ism.world,
          `${node.id} counterpart ${targetId} must live in opposite world`,
        );
      }
    }
  }
});

test('all 9 Blender Draco GLB models exist with valid glTF headers and stay under 350 KB each', async () => {
  const modelsDir = path.join(ROOT, 'apps', 'web', 'public', 'models');
  for (const file of EXPECTED_MODELS) {
    const full = path.join(modelsDir, file);
    const stat = await fs.stat(full);
    assert.ok(stat.size > 10_000, `${file} is unexpectedly tiny (${stat.size} B)`);
    assert.ok(stat.size < 350 * 1024, `${file} exceeded 350 KB budget (${stat.size} B)`);

    const fh = await fs.open(full, 'r');
    try {
      const header = Buffer.alloc(12);
      await fh.read(header, 0, 12, 0);
      assert.equal(header.toString('ascii', 0, 4), 'glTF', `${file} missing glTF magic header`);
      assert.equal(header.readUInt32LE(4), 2, `${file} expected glTF v2 binary`);
    } finally {
      await fh.close();
    }
  }
});

test('Draco runtime assets keep WASM decoder and exclude redundant draco_decoder.js', async () => {
  const dracoDir = path.join(ROOT, 'apps', 'web', 'public', 'draco');
  const wasmStat = await fs.stat(path.join(dracoDir, 'draco_decoder.wasm'));
  const wrapperStat = await fs.stat(path.join(dracoDir, 'draco_wasm_wrapper.js'));
  assert.ok(wasmStat.size > 50_000, 'draco_decoder.wasm missing or truncated');
  assert.ok(wrapperStat.size > 10_000, 'draco_wasm_wrapper.js missing or truncated');

  await assert.rejects(
    fs.access(path.join(dracoDir, 'draco_decoder.js')),
    'Unused fallback draco_decoder.js should not be synced into apps/web/public/draco/',
  );
});

test('frontend source files contain zero internal phase labels or placeholder review notes', async () => {
  const srcRoot = path.join(ROOT, 'apps', 'web', 'src');
  const files = await collectTsFiles(srcRoot);
  const banned = ['待人工核对', 'P3 · E 组', 'P3 · B 组', 'P3 · Blender', 'Blender 5.2'];
  const leaks = [];

  for (const file of files) {
    const text = await fs.readFile(file, 'utf8');
    const lines = text.split(/\r?\n/);
    lines.forEach((line, idx) => {
      for (const token of banned) {
        if (line.includes(token)) {
          leaks.push(`${path.relative(ROOT, file)}:${idx + 1}: ${token}`);
        }
      }
    });
  }

  assert.deepEqual(leaks, [], `Found user-facing internal placeholder text:\n${leaks.join('\n')}`);
});

test('Lab scoringEngine & urlCodec round-trip produces valid archetype, coordinates, and URL payload', async () => {
  const outDir = await fs.mkdtemp(path.join(ROOT, '.tmp-test-'));
  try {
    const outFile = path.join(outDir, 'lab-bundle.mjs');
    await esbuild({
      stdin: {
        contents: `
          export { DEFAULT_LAB_ANSWERS, computeLabResult } from './apps/web/src/lab/scoringEngine.ts';
          export { encodeLabSharePayload, decodeLabSharePayload } from './apps/web/src/lab/urlCodec.ts';
        `,
        resolveDir: ROOT,
        loader: 'ts',
      },
      bundle: true,
      format: 'esm',
      platform: 'neutral',
      outfile: outFile,
    });

    const mod = await import(pathToFileURL(outFile).href);
    const res = mod.computeLabResult(mod.DEFAULT_LAB_ANSWERS);
    assert.ok(res.archetypeTitle.length > 0, 'Expected non-empty archetypeTitle');
    assert.ok(['existentialism', 'stoicism', 'nihilism'].includes(res.topSkyIsmId));
    assert.ok(['behaviorism', 'positive-psychology', 'psychoanalysis'].includes(res.topSeaIsmId));
    assert.equal(res.recommendedNodeIds.length, 5, 'Expected 5 recommended node IDs');

    const encoded = mod.encodeLabSharePayload(res);
    const decoded = mod.decodeLabSharePayload(encoded);
    assert.ok(decoded, 'Expected valid decoded lab share payload');
    assert.equal(decoded.archetypeId, res.archetypeId);
    assert.equal(decoded.topSkyIsmId, res.topSkyIsmId);
    assert.equal(decoded.topSeaIsmId, res.topSeaIsmId);
    assert.deepEqual(decoded.recommendedNodeIds, res.recommendedNodeIds);
  } finally {
    await fs.rm(outDir, { recursive: true, force: true });
  }
});
