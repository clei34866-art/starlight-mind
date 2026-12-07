import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const MODE = process.argv[2] === 'live' ? 'live' : 'local';
const DIST_DIR = path.resolve('apps/web/dist');
const LOCAL_PORT = 4196;
const BASE =
  MODE === 'live'
    ? 'https://clei34866-art.github.io/starlight-mind'
    : `http://127.0.0.1:${LOCAL_PORT}/starlight-mind`;

const DEFAULT_SCREENSHOT_DIR =
  'C:\\Users\\cl147\\.t3\\userdata\\providers\\antigravity\\ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32\\antigravity-acp\\brain\\72ab1fc6-dfe5-41ac-b38b-502db7fb9ab6';
const SCREENSHOT_DIR =
  process.env.E2E_SCREENSHOT_DIR ||
  (fs.existsSync(DEFAULT_SCREENSHOT_DIR) ? DEFAULT_SCREENSHOT_DIR : os.tmpdir());

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);
const CHROME_PATH = CHROME_CANDIDATES.find((p) => fs.existsSync(p));

const ASSETS = [
  '/',
  '/draco/draco_decoder.wasm',
  '/models/exp-pavlov.glb',
  '/models/exp-milgram.glb',
  '/models/exp-hawthorne.glb',
  '/models/inst-behaviorism.glb',
  '/models/inst-existentialism.glb',
  '/models/inst-stoicism.glb',
  '/models/inst-psychoanalysis.glb',
  '/models/inst-nihilism.glb',
  '/models/inst-positive-psychology.glb',
];

const ALL_SIX_ISMS = [
  { id: 'existentialism', world: 'sky' },
  { id: 'stoicism', world: 'sky' },
  { id: 'nihilism', world: 'sky' },
  { id: 'psychoanalysis', world: 'sea' },
  { id: 'behaviorism', world: 'sea' },
  { id: 'positive-psychology', world: 'sea' },
];

const CLASSIC_EXPS = ['pavlov', 'milgram', 'hawthorne'];

const MIME = {
  '.html': 'text/html;charset=utf-8',
  '.css': 'text/css;charset=utf-8',
  '.js': 'application/javascript;charset=utf-8',
  '.json': 'application/json;charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.mp4': 'video/mp4',
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain;charset=utf-8',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function startLocalServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const u = decodeURIComponent((req.url || '/').split('?')[0]);
      let rel = '';
      if (u.startsWith('/starlight-mind/')) rel = u.slice('/starlight-mind/'.length);
      else if (u === '/starlight-mind') rel = '';
      else rel = u.slice(1);
      let fp = path.join(DIST_DIR, rel || 'index.html');
      if (!fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
        fp = path.join(DIST_DIR, 'index.html');
      }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream',
      });
      fs.createReadStream(fp).pipe(res);
    });
    srv.listen(LOCAL_PORT, '127.0.0.1', () => resolve(srv));
  });
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.listeners = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (evt) => {
      const msg = JSON.parse(evt.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        const list = this.listeners.get(msg.method) || [];
        for (const fn of list) fn(msg.params);
      }
    });
  }
  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }
  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    try {
      this.ws.close();
    } catch {}
  }
}

async function main() {
  if (!CHROME_PATH) {
    throw new Error('Chrome/Chromium binary not found; set CHROME_PATH env var');
  }
  const srv = MODE === 'local' ? await startLocalServer() : null;
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), `sm-${MODE}-e2e-`));
  const cdpPort = 9830 + Math.floor(Math.random() * 60);
  const proc = spawn(
    CHROME_PATH,
    [
      '--headless=new',
      `--remote-debugging-port=${cdpPort}`,
      `--user-data-dir=${userDataDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--window-size=1440,900',
      '--hide-scrollbars',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  let cdp;
  try {
    console.log(`[1/4] (${MODE}) Checking HTTP 200 for /, Draco WASM & all 9 GLBs...`);
    const assetResults = [];
    for (const rel of ASSETS) {
      const url = `${BASE}${rel}`;
      const res = await fetch(url, { cache: 'no-store' });
      const buf = await res.arrayBuffer();
      if (res.status !== 200 || buf.byteLength === 0) {
        throw new Error(`HTTP check failed for ${url}: status=${res.status}, bytes=${buf.byteLength}`);
      }
      assetResults.push({ rel, status: res.status, bytes: buf.byteLength });
    }
    console.log(JSON.stringify(assetResults, null, 2));

    let target = null;
    for (let i = 0; i < 60; i++) {
      try {
        const list = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
        target = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (target) break;
      } catch {}
      await sleep(150);
    }
    if (!target) throw new Error('Chrome failed to start CDP');

    cdp = new CDPClient(target.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });

    const consoleErrors = [];
    const exceptions = [];
    const failedAssets = [];

    cdp.on('Runtime.consoleAPICalled', (p) => {
      if (p.type === 'error') {
        const text = p.args.map((a) => a.value ?? a.description ?? '').join(' ');
        if (!text.includes('status of 404')) consoleErrors.push(text);
      }
    });
    cdp.on('Runtime.exceptionThrown', (p) => {
      exceptions.push(
        p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || 'Exception',
      );
    });
    cdp.on('Network.responseReceived', (p) => {
      const url = p.response.url;
      if (p.response.status >= 400 && !url.includes('favicon.ico') && p.type !== 'Document') {
        failedAssets.push(`${p.response.status} [${p.type}] ${url}`);
      }
    });

    async function setViewport(width, height, mobile = false) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile,
      });
      await sleep(200);
    }

    async function evalJs(expression) {
      const res = await cdp.send('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true,
      });
      if (res.exceptionDetails) {
        throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
      }
      return res.result?.value;
    }

    async function waitForSelectorCanvas(selector, timeoutMs = 14000) {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        const ready = await evalJs(`(() => {
          const root = document.querySelector(${JSON.stringify(selector)});
          if (!root) return false;
          const c = root.querySelector('canvas');
          const r = c ? c.getBoundingClientRect() : null;
          return Boolean(r && r.width > 200 && r.height > 200);
        })()`);
        if (ready) return true;
        await sleep(300);
      }
      return false;
    }

    async function auditPageMetrics() {
      return evalJs(`(() => {
        const overflowX = Math.max(0, Math.round(document.documentElement.scrollWidth - window.innerWidth));
        const smallTexts = [];
        for (const el of document.querySelectorAll('button, a, span, p, h1, h2, h3, label, div')) {
          if (el.children.length > 0) continue;
          const txt = (el.textContent || '').trim();
          if (!txt) continue;
          const st = getComputedStyle(el);
          if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) continue;
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          const fs = parseFloat(st.fontSize);
          if (fs < 13.9) smallTexts.push({ fs: Math.round(fs * 10) / 10, txt: txt.slice(0, 30) });
        }
        const brokenImgs = [...document.querySelectorAll('img')].filter(img => img.complete && img.naturalWidth === 0).map(img => img.getAttribute('src'));
        return { overflowX, smallTextCount: smallTexts.length, smallSample: smallTexts.slice(0, 5), brokenImgs };
      })()`);
    }

    await setViewport(1440, 900, false);

    // [2/4] Home (Desktop 1440x900 + Mobile 375x812) & /universe 3D Star-Sea
    console.log(`[2/4] (${MODE}) Testing / (Desktop + Mobile) and /universe (3D Star-Sea Astrolabe Rings)...`);
    await cdp.send('Page.navigate', { url: `${BASE}/` });
    await sleep(2400);
    const homeMetrics = await auditPageMetrics();
    const coverCheck = await evalJs(`(() => ({
      hasBackdropCanvas: Boolean(document.querySelector('[data-testid="cover-starsea-canvas"]')),
      hasUniverseCta: Boolean(document.querySelector('[data-testid="cover-universe-cta"]')),
      hasInstallationsCta: Boolean(document.querySelector('[data-testid="cover-installations-cta"]')),
      hasTopPrimaryNav: Boolean(document.querySelector('[data-testid="top-primary-nav"]')),
    }))()`);
    if (
      homeMetrics.overflowX > 1 ||
      homeMetrics.smallTextCount > 0 ||
      homeMetrics.brokenImgs.length > 0 ||
      !coverCheck.hasBackdropCanvas ||
      !coverCheck.hasUniverseCta ||
      !coverCheck.hasInstallationsCta ||
      !coverCheck.hasTopPrimaryNav
    ) {
      throw new Error(`Home audit failed: ${JSON.stringify({ homeMetrics, coverCheck })}`);
    }
    const coverDesktopShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(
      path.join(SCREENSHOT_DIR, `${MODE === 'local' ? 'after' : 'live'}-cover-desktop.png`),
      Buffer.from(coverDesktopShot.data, 'base64'),
    );

    await setViewport(375, 812, true);
    await sleep(500);
    const coverMobileMetrics = await auditPageMetrics();
    if (coverMobileMetrics.overflowX > 1 || coverMobileMetrics.smallTextCount > 0) {
      throw new Error(`Cover mobile 375px audit failed: ${JSON.stringify(coverMobileMetrics)}`);
    }
    const coverMobileShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(
      path.join(SCREENSHOT_DIR, `${MODE === 'local' ? 'after' : 'live'}-cover-mobile.png`),
      Buffer.from(coverMobileShot.data, 'base64'),
    );
    await setViewport(1440, 900, false);

    await cdp.send('Page.navigate', { url: `${BASE}/universe` });
    const universeReady = await waitForSelectorCanvas('[data-testid="universe-canvas"]', 15000);
    if (!universeReady) throw new Error('/universe failed to mount 3D Star-Sea canvas');
    await sleep(1600);
    const universeMetrics = await auditPageMetrics();
    if (universeMetrics.overflowX > 1 || universeMetrics.smallTextCount > 0 || universeMetrics.brokenImgs.length > 0) {
      throw new Error(`/universe audit failed: ${JSON.stringify(universeMetrics)}`);
    }
    const universeShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(
      path.join(SCREENSHOT_DIR, `${MODE === 'local' ? 'after' : 'live'}-universe-3d.png`),
      Buffer.from(universeShot.data, 'base64'),
    );

    // [3/4] /lab, 3 Classics, and 6 Installations (+ rapid stress switch & mobile)
    console.log(`[3/4] (${MODE}) Testing /lab, 3 classics, and 6 installations (desktop + mobile 375px)...`);
    await cdp.send('Page.navigate', { url: `${BASE}/lab` });
    await sleep(2000);
    const labSelfMetrics = await auditPageMetrics();
    if (labSelfMetrics.overflowX > 1 || labSelfMetrics.smallTextCount > 0) {
      throw new Error(`/lab self tab audit failed: ${JSON.stringify(labSelfMetrics)}`);
    }

    await cdp.send('Page.navigate', { url: `${BASE}/lab?mode=classics` });
    for (const expId of CLASSIC_EXPS) {
      await sleep(600);
      await evalJs(`document.querySelector('[data-testid="classic-exp-tab-${expId}"]')?.click()`);
      const ok = await waitForSelectorCanvas('[data-testid="classic-experiments-section"]', 12000);
      if (!ok) throw new Error(`/lab?mode=classics exp ${expId} failed to render 3D canvas`);
    }

    await cdp.send('Page.navigate', { url: `${BASE}/lab?mode=installations` });
    const instTabResults = {};
    for (let i = 0; i < ALL_SIX_ISMS.length; i++) {
      const item = ALL_SIX_ISMS[i];
      await sleep(500);
      await evalJs(`document.querySelector('[data-testid="lab-inst-tab-${item.id}"]')?.click()`);
      const ok = await waitForSelectorCanvas('[data-testid="hero-installation-section"]', 12000);
      if (!ok) throw new Error(`/lab?mode=installations tab ${item.id} failed to render 3D canvas`);
      await sleep(600);
      const m = await auditPageMetrics();
      if (m.overflowX > 1 || m.smallTextCount > 0 || m.brokenImgs.length > 0) {
        throw new Error(`/lab?mode=installations tab ${item.id} audit failed: ${JSON.stringify(m)}`);
      }
      instTabResults[item.id] = m;
      if (i === 0) {
        await sleep(700);
        const instShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(
          path.join(SCREENSHOT_DIR, `${MODE === 'local' ? 'after' : 'live'}-lab-installations.png`),
          Buffer.from(instShot.data, 'base64'),
        );
      }
    }

    // Rapid switch stress check (18 unmount/mount cycles) to verify WebGL forceContextLoss prevents context exhaustion
    for (let cycle = 0; cycle < 18; cycle++) {
      const item = ALL_SIX_ISMS[cycle % ALL_SIX_ISMS.length];
      await evalJs(`document.querySelector('[data-testid="lab-inst-tab-${item.id}"]')?.click()`);
      await sleep(180);
    }
    const afterStressOk = await waitForSelectorCanvas('[data-testid="hero-installation-section"]', 12000);
    if (!afterStressOk) throw new Error('WebGL context lost after 18 rapid scene switches');

    await setViewport(375, 812, true);
    await sleep(500);
    const mobileInstMetrics = await auditPageMetrics();
    if (mobileInstMetrics.overflowX > 1 || mobileInstMetrics.smallTextCount > 0) {
      throw new Error(`Mobile /lab?mode=installations failed: ${JSON.stringify(mobileInstMetrics)}`);
    }

    // [4/4] All 6 individual Hero routes + jump buttons
    console.log(`[4/4] (${MODE}) Testing all 6 Hero routes & Hero jump buttons...`);
    await setViewport(1440, 900, false);
    const heroResults = {};
    for (const item of ALL_SIX_ISMS) {
      await cdp.send('Page.navigate', { url: `${BASE}/${item.world}/${item.id}` });
      const ok = await waitForSelectorCanvas('[data-testid="hero-installation-section"]', 12000);
      if (!ok) throw new Error(`Hero route /${item.world}/${item.id} missing 3D installation canvas`);
      const info = await evalJs(`(() => {
        const jumpBtn = Boolean(document.querySelector('[data-testid="hero-jump-installation-btn"]'));
        const badgeText = document.querySelector('[data-testid="installation-badge"]')?.textContent?.trim() || null;
        const h = document.getElementById('installation-heading');
        return { jumpBtn, badgeText, heading: h?.textContent?.trim() || null };
      })()`);
      if (!info.jumpBtn) throw new Error(`Hero /${item.world}/${item.id} missing jump button`);
      heroResults[item.id] = info;
    }

    console.log(
      JSON.stringify(
        {
          mode: MODE,
          homeMetrics,
          universeMetrics,
          instTabResults,
          mobileInstMetrics,
          heroResults,
          consoleErrors,
          exceptions,
          failedAssets,
        },
        null,
        2,
      ),
    );

    if (consoleErrors.length || exceptions.length || failedAssets.length) {
      throw new Error(`${MODE} verification caught runtime/asset errors`);
    }
    console.log(MODE === 'live' ? 'LIVE_PROD_VERIFIED_OK' : 'LOCAL_E2E_VERIFIED_OK');
  } finally {
    if (cdp) cdp.close();
    proc.kill();
    if (srv) srv.close();
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
