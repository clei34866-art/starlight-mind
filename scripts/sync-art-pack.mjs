import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'art-pack');
const DEST_DIR = path.join(ROOT, 'apps', 'web', 'public', 'art-pack');

const RUNTIME_SUBDIRS = [
  'brand',
  'emblems',
  'logo',
  'parallax',
  'portraits',
  'ui',
  'wallpapers',
];

const RUNTIME_FILES = ['assets-manifest.json'];
const DRACO_SRC_DIR = path.join(ROOT, 'node_modules', 'three', 'examples', 'jsm', 'libs', 'draco', 'gltf');
const DRACO_DEST_DIR = path.join(ROOT, 'apps', 'web', 'public', 'draco');
const DRACO_FILES = ['draco_decoder.wasm', 'draco_wasm_wrapper.js'];

async function main() {
  await fs.access(path.join(SRC_DIR, 'assets-manifest.json'));
  await fs.rm(DEST_DIR, { recursive: true, force: true });
  await fs.mkdir(DEST_DIR, { recursive: true });

  for (const dir of RUNTIME_SUBDIRS) {
    const src = path.join(SRC_DIR, dir);
    const dest = path.join(DEST_DIR, dir);
    await fs.cp(src, dest, { recursive: true });
  }

  for (const file of RUNTIME_FILES) {
    await fs.copyFile(path.join(SRC_DIR, file), path.join(DEST_DIR, file));
  }

  await fs.rm(DRACO_DEST_DIR, { recursive: true, force: true });
  await fs.mkdir(DRACO_DEST_DIR, { recursive: true });
  for (const file of DRACO_FILES) {
    await fs.copyFile(path.join(DRACO_SRC_DIR, file), path.join(DRACO_DEST_DIR, file));
  }

  console.log('[sync-art-pack] Synced art-pack & Draco decoder runtime assets -> apps/web/public');
}

main().catch((err) => {
  console.error('[sync-art-pack] Failed:', err);
  process.exit(1);
});
