import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';

const ROOT = process.cwd();

function runSyncOrFail(cmd, args, label) {
  const res = spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32' });
  if (res.status !== 0) {
    throw new Error(`${label} failed with exit code ${res.status}`);
  }
}

runSyncOrFail('npm', ['run', 'validate:content'], 'validate:content');
runSyncOrFail('npm', ['run', 'build', '--workspace=@starlight/bff'], 'build @starlight/bff');

const bffEntry = path.join(ROOT, 'apps', 'bff', 'dist', 'server.js');
const webRoot = path.join(ROOT, 'apps', 'web');
const viteBin = path.join(webRoot, 'node_modules', 'vite', 'bin', 'vite.js');

const bffProc = spawn(process.execPath, [bffEntry], { cwd: ROOT, stdio: 'inherit' });
const webProc = spawn(
  process.execPath,
  [viteBin, '--mode', 'bff', '--host', '127.0.0.1', '--port', '5173', '--strictPort'],
  { cwd: webRoot, stdio: 'inherit' },
);

let shuttingDown = false;
function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of [webProc, bffProc]) {
    if (!child?.pid) continue;
    try {
      if (process.platform === 'win32') {
        spawnSync('taskkill', ['/F', '/T', '/PID', String(child.pid)], { stdio: 'ignore' });
      } else {
        child.kill('SIGTERM');
      }
    } catch {
      // ignore
    }
  }
  process.exit(code);
}

bffProc.on('exit', (code) => {
  if (!shuttingDown) shutdown(code ?? 1);
});
webProc.on('exit', (code) => {
  if (!shuttingDown) shutdown(code ?? 1);
});
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
