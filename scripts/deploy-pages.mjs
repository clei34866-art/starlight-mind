import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'apps', 'web', 'dist');

function run(cmd, args, cwd) {
  const res = spawnSync(cmd, args, { cwd, stdio: 'inherit', encoding: 'utf8' });
  if (res.status !== 0) {
    throw new Error(`${cmd} ${args.join(' ')} failed with exit code ${res.status}`);
  }
}

async function main() {
  const remoteUrl = execFileSync('git', ['remote', 'get-url', 'origin'], {
    cwd: ROOT,
    encoding: 'utf8',
  }).trim();

  await fs.access(path.join(DIST_DIR, 'index.html'));
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'starlight-pages-'));
  console.log(`[deploy-pages] Copying ${DIST_DIR} -> ${tmpDir}`);
  await fs.cp(DIST_DIR, tmpDir, { recursive: true });
  await fs.writeFile(path.join(tmpDir, '.nojekyll'), '');

  try {
    run('git', ['init', '-b', 'gh-pages'], tmpDir);
    run('git', ['config', 'user.name', 'clei34866-art'], tmpDir);
    run('git', ['config', 'user.email', '351395165+clei34866-art@users.noreply.github.com'], tmpDir);
    run('git', ['add', '--all'], tmpDir);
    run('git', ['commit', '-m', 'chore(pages): deploy static bundle'], tmpDir);
    run('git', ['remote', 'add', 'origin', remoteUrl], tmpDir);
    run('git', ['push', 'origin', 'gh-pages', '--force'], tmpDir);
    console.log('[deploy-pages] Pushed apps/web/dist -> origin/gh-pages');
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
