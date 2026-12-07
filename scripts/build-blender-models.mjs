import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const BLENDER_DIR = path.join(ROOT, 'blender');
const MODELS_DIR = path.join(ROOT, 'apps', 'web', 'public', 'models');
const BLENDER_PATH = process.env.BLENDER_PATH || 'D:\\blender.exe';

async function main() {
  const filterArg = process.argv[2]?.trim() || '';
  const allScripts = (await fs.readdir(BLENDER_DIR))
    .filter((f) => f.startsWith('build_') && f.endsWith('.py'))
    .sort();
  const scripts = filterArg
    ? allScripts.filter((f) => f.includes(filterArg))
    : allScripts;

  if (scripts.length === 0) {
    throw new Error(`No blender/build_*.py scripts matched${filterArg ? ` filter "${filterArg}"` : ''}`);
  }

  await fs.mkdir(MODELS_DIR, { recursive: true });

  for (const script of scripts) {
    const full = path.join(BLENDER_DIR, script);
    console.log(`[build:models] Running ${script}...`);
    const res = spawnSync(
      BLENDER_PATH,
      ['--background', '--factory-startup', '--python', full],
      {
        cwd: ROOT,
        encoding: 'utf8',
        env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
      },
    );
    if (res.status !== 0) {
      console.error(res.stdout);
      console.error(res.stderr);
      throw new Error(`Blender failed on ${script} with exit code ${res.status}`);
    }
    const lines = (res.stdout || '')
      .split(/\r?\n/)
      .filter((l) => l.includes('[BLENDER_EXPORT]'));
    lines.forEach((l) => console.log(l));
  }
}

main().catch((err) => {
  console.error('[build:models] Failed:', err.message);
  process.exit(1);
});
