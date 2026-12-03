import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import ffmpegPath from 'ffmpeg-static';

if (!ffmpegPath) {
  throw new Error('ffmpeg-static binary not found');
}

const ROOT = process.cwd();
const SCRATCH_DIR = process.env.STARLIGHT_SCRATCH_DIR || path.join(os.tmpdir(), 'starlight-mind-render');
const nameIdx = process.argv.indexOf('--name');
const NAME = nameIdx >= 0 && process.argv[nameIdx + 1] ? process.argv[nameIdx + 1] : 'positive-psych';
const FRAME_PREFIX = NAME === 'positive-psych' ? 'pp' : NAME;
const COOL_ONLY = NAME !== 'positive-psych';
const CHROME_PATH = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const USER_DATA_DIR = path.join(SCRATCH_DIR, `chrome-${FRAME_PREFIX}-render-profile`);
const OUT_DIR = path.join(ROOT, 'apps', 'web', 'public', 'media', 'wallpapers');
const MP4_OUT = path.join(OUT_DIR, `${NAME}.mp4`);
const POSTER_OUT = path.join(OUT_DIR, `${NAME}-poster.webp`);

const WIDTH = 1280;
const HEIGHT = 720;
const FPS = 24;
const TOTAL_FRAMES = 144; // 6.0s seamless loop

async function resolveBaseImagePath() {
  const argIdx = process.argv.indexOf('--src');
  const candidates = [
    argIdx >= 0 ? process.argv[argIdx + 1] : null,
    path.join(SCRATCH_DIR, `${NAME}-base.jpg`),
    path.join(SCRATCH_DIR, `${NAME}-base.png`),
    path.join(OUT_DIR, 'sources', `${NAME}-base.png`),
  ].filter(Boolean);

  for (const p of candidates) {
    try {
      await fs.access(p);
      return p;
    } catch {
      // try next
    }
  }
  throw new Error(`Base artwork not found in candidates: ${candidates.join(', ')}`);
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
  }

  async connect() {
    await new Promise((resolve, reject) => {
      const onOpen = () => {
        this.ws.removeEventListener('open', onOpen);
        this.ws.removeEventListener('error', onError);
        resolve();
      };
      const onError = (err) => {
        this.ws.removeEventListener('open', onOpen);
        this.ws.removeEventListener('error', onError);
        reject(err instanceof Error ? err : new Error(String(err)));
      };
      this.ws.addEventListener('open', onOpen);
      this.ws.addEventListener('error', onError);
    });

    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id !== undefined) {
        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          if (msg.error) entry.reject(new Error(`CDP ${entry.method}: ${msg.error.message}`));
          else entry.resolve(msg.result);
        }
      }
    });
  }

  send(method, params = {}, sessionId) {
    const id = this.nextId++;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify(payload));
    });
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

function killTree(proc) {
  if (!proc?.pid) return;
  try {
    spawnSync('taskkill', ['/F', '/T', '/PID', String(proc.pid)], { stdio: 'ignore' });
  } catch {
    try {
      proc.kill('SIGKILL');
    } catch {
      // ignore
    }
  }
}

function buildRendererHtml() {
  return `<!doctype html>
<html>
<head><meta charset="utf-8"><style>body{margin:0;background:#020b12;overflow:hidden}</style></head>
<body>
<canvas id="c" width="${WIDTH}" height="${HEIGHT}"></canvas>
<script>
const W = ${WIDTH};
const H = ${HEIGHT};
const TAU = Math.PI * 2;
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

let seed = 20260405;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

// 76 periodic particles (higher density on sunlit right half, sparse & dim on left text side)
const particles = Array.from({ length: 76 }, (_, idx) => {
  const rightBias = idx < 64;
  const xBase = rightBias ? 0.36 * W + rand() * 0.60 * W : 0.05 * W + rand() * 0.31 * W;
  const cycles = rightBias ? (rand() > 0.65 ? 2 : 1) : 1;
  return {
    xBase,
    yBase: rand() * (H + 60),
    cycles,
    swayAmp: rightBias ? (4 + rand() * 11) : (2 + rand() * 5),
    swayFreq: rand() > 0.5 ? 2 : 1,
    phase: rand() * TAU,
    r: rightBias ? (1.1 + Math.pow(rand(), 2) * 3.8) : (0.9 + rand() * 1.3),
    hollow: rightBias && rand() > 0.55,
    warm: !${COOL_ONLY} && rightBias && rand() > 0.45,
    alpha: rightBias ? (0.20 + rand() * 0.42) : (0.08 + rand() * 0.14),
  };
});

const rays = [
  { topX: 0.67 * W, width: 120, angle: -0.44, phase: 0.2, warm: !${COOL_ONLY}, alpha: 0.14 },
  { topX: 0.76 * W, width: 145, angle: -0.39, phase: 1.9, warm: false, alpha: 0.16 },
  { topX: 0.85 * W, width: 110, angle: -0.33, phase: 3.7, warm: !${COOL_ONLY}, alpha: 0.12 },
  { topX: 0.92 * W, width: 95, angle: -0.26, phase: 5.1, warm: false, alpha: 0.11 },
];

const bgImg = new Image();
window.__readyPromise = new Promise((resolve, reject) => {
  bgImg.onload = () => resolve(true);
  bgImg.onerror = () => reject(new Error('Failed to load base underwater artwork'));
  bgImg.src = '/base-artwork';
});

window.renderFrameBase64 = (frameIdx, totalFrames) => {
  const p = (frameIdx % totalFrames) / totalFrames; // [0, 1), exact periodicity at 0 == 1
  const theta = p * TAU;

  ctx.clearRect(0, 0, W, H);

  // 1. Subtle seamless camera drift / ocean surge breathing
  const dx = Math.sin(theta) * 5.0;
  const dy = Math.cos(theta) * 3.5;
  const scale = 1.016;
  const dw = W * scale;
  const dh = H * scale;
  const ox = (W - dw) * 0.5 + dx;
  const oy = (H - dh) * 0.5 + dy;
  ctx.drawImage(bgImg, ox, oy, dw, dh);

  // 2. Dynamic shimmering surface caustics near top-right water surface
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 3; i++) {
    const cx = W * (0.64 + i * 0.14) + Math.sin(theta + i * 2.1) * 28;
    const cy = 22 + Math.cos(theta + i * 1.7) * 8;
    const rg = ctx.createRadialGradient(cx, cy, 8, cx, cy, 240);
    const a = 0.08 + 0.045 * Math.sin(theta + i * 2.09);
    rg.addColorStop(0, (i === 0 && !${COOL_ONLY}) ? \`rgba(255, 224, 160, \${a * 1.25})\` : \`rgba(128, 242, 232, \${a})\`);
    rg.addColorStop(0.55, \`rgba(84, 210, 214, \${a * 0.4})\`);
    rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(cx, cy, 240, 0, TAU);
    ctx.fill();
  }

  // 3. Gently breathing diagonal volumetric sunbeams (feathered + soft blur so zero polygonal seam exists)
  ctx.save();
  ctx.filter = 'blur(14px)';
  for (const ray of rays) {
    const pulse = 0.68 + 0.32 * Math.sin(theta + ray.phase);
    const sway = Math.sin(theta + ray.phase * 0.7) * 0.022;
    const rayTopX = ray.topX + Math.cos(theta + ray.phase) * 14;
    const rayBotX = rayTopX + Math.tan(ray.angle + sway) * (H * 1.05);
    const cRgb = ray.warm ? '255, 214, 146' : '116, 238, 228';
    for (const [widthScale, alphaScale] of [
      [1.75, 0.28],
      [1.2, 0.42],
      [0.7, 0.55],
    ]) {
      const wHalf = ray.width * 0.5 * widthScale;
      const grad = ctx.createLinearGradient(rayTopX, 0, rayBotX, H);
      const a0 = ray.alpha * pulse * alphaScale;
      grad.addColorStop(0, \`rgba(\${cRgb}, \${a0})\`);
      grad.addColorStop(0.45, \`rgba(\${cRgb}, \${a0 * 0.55})\`);
      grad.addColorStop(1, \`rgba(\${cRgb}, 0)\`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(rayTopX - wHalf, -10);
      ctx.lineTo(rayTopX + wHalf, -10);
      ctx.lineTo(rayBotX + wHalf * 2.2, H + 10);
      ctx.lineTo(rayBotX - wHalf * 1.8, H + 10);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.restore();

  // 4. Periodic rising shimmering bubbles & sunlit plankton motes
  const wrapH = H + 60;
  for (const pt of particles) {
    const rawY = pt.yBase - p * pt.cycles * wrapH;
    const py = ((rawY % wrapH) + wrapH) % wrapH - 30;
    const px = pt.xBase + Math.sin(theta * pt.swayFreq + pt.phase) * pt.swayAmp;
    const shimmer = 0.72 + 0.28 * Math.sin(theta * 2 + pt.phase);
    const a = pt.alpha * shimmer;

    ctx.beginPath();
    ctx.arc(px, py, pt.r, 0, TAU);
    if (pt.hollow) {
      ctx.strokeStyle = pt.warm ? \`rgba(255, 228, 178, \${a * 0.95})\` : \`rgba(162, 245, 240, \${a * 0.9})\`;
      ctx.lineWidth = 1.05;
      ctx.stroke();
      // specular highlight dot inside bubble
      ctx.beginPath();
      ctx.arc(px - pt.r * 0.35, py - pt.r * 0.35, Math.max(0.5, pt.r * 0.25), 0, TAU);
      ctx.fillStyle = \`rgba(255, 255, 255, \${a * 0.75})\`;
      ctx.fill();
    } else {
      ctx.fillStyle = pt.warm ? \`rgba(255, 218, 152, \${a})\` : \`rgba(128, 242, 232, \${a})\`;
      ctx.fill();
    }
  }

  // 5. Left-side midnight-teal negative-space protection for crisp white hero typography
  const leftShade = ctx.createLinearGradient(0, 0, W * 0.52, 0);
  leftShade.addColorStop(0, 'rgba(2, 10, 18, 0.38)');
  leftShade.addColorStop(0.6, 'rgba(2, 11, 20, 0.16)');
  leftShade.addColorStop(1, 'rgba(2, 11, 20, 0)');
  ctx.fillStyle = leftShade;
  ctx.fillRect(0, 0, W * 0.54, H);

  return canvas.toDataURL('image/png').slice('data:image/png;base64,'.length);
};
</script>
</body>
</html>`;
}

function inspectMp4(buf) {
  const boxes = [];
  let p = 0;
  while (p + 8 <= buf.length) {
    let sz = buf.readUInt32BE(p);
    const tp = buf.toString('latin1', p + 4, p + 8);
    let hdr = 8;
    if (sz === 1) {
      sz = Number(buf.readBigUInt64BE(p + 8));
      hdr = 16;
    } else if (sz === 0) {
      sz = buf.length - p;
    }
    if (sz < hdr || p + sz > buf.length) break;
    boxes.push({ tp, p, sz, hdr });
    p += sz;
  }
  const names = boxes.map((b) => b.tp);
  const faststart =
    names.includes('moov') && names.includes('mdat') && names.indexOf('moov') < names.indexOf('mdat');
  let hasAudio = false;
  const moov = boxes.find((b) => b.tp === 'moov');
  if (moov) {
    let mp = moov.p + moov.hdr;
    const mend = moov.p + moov.sz;
    while (mp + 8 <= mend) {
      const sz = buf.readUInt32BE(mp);
      const tp = buf.toString('latin1', mp + 4, mp + 8);
      if (sz < 8 || mp + sz > mend) break;
      if (tp === 'trak' && buf.subarray(mp, mp + sz).includes(Buffer.from('soun'))) {
        hasAudio = true;
      }
      mp += sz;
    }
  }
  return { faststart, hasAudio };
}

async function main() {
  const baseImagePath = await resolveBaseImagePath();
  const baseImageBuf = await fs.readFile(baseImagePath);
  const ext = path.extname(baseImagePath).toLowerCase();
  const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';

  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.mkdir(USER_DATA_DIR, { recursive: true });

  const server = http.createServer((req, res) => {
    if (req.url === '/base-artwork') {
      res.writeHead(200, { 'Content-Type': mime });
      res.end(baseImageBuf);
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(buildRendererHtml());
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const serverUrl = `http://127.0.0.1:${address.port}/`;

  let chromeProc = null;
  let cdp = null;

  try {
    chromeProc = spawn(
      CHROME_PATH,
      [
        '--headless=new',
        '--remote-debugging-port=0',
        `--user-data-dir=${USER_DATA_DIR}`,
        '--no-first-run',
        '--no-default-browser-check',
        '--hide-scrollbars',
        'about:blank',
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] },
    );

    let stderr = '';
    const wsUrl = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Chrome WS timeout:\n${stderr}`)), 15000);
      const onData = (chunk) => {
        stderr += chunk.toString('utf8');
        const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (m) {
          clearTimeout(timer);
          chromeProc.stderr.off('data', onData);
          resolve(m[1]);
        }
      };
      chromeProc.stderr.on('data', onData);
    });

    cdp = new CdpClient(wsUrl);
    await cdp.connect();
    const { targetId } = await cdp.send('Target.createTarget', { url: serverUrl });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    await cdp.send('Runtime.enable', {}, sessionId);
    await cdp.send(
      'Emulation.setDeviceMetricsOverride',
      { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false },
      sessionId,
    );

    // Wait for base artwork image load inside renderer
    for (let attempt = 0; attempt < 50; attempt++) {
      const check = await cdp.send(
        'Runtime.evaluate',
        {
          expression: `window.__readyPromise ? window.__readyPromise.then(() => true) : false`,
          awaitPromise: true,
          returnByValue: true,
        },
        sessionId,
      );
      if (check?.result?.value === true) break;
      await new Promise((r) => setTimeout(r, 100));
    }

    const ff = spawn(
      ffmpegPath,
      [
        '-y',
        '-f',
        'image2pipe',
        '-vcodec',
        'png',
        '-r',
        String(FPS),
        '-i',
        'pipe:0',
        '-an',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-crf',
        '21',
        '-preset',
        'medium',
        '-movflags',
        '+faststart',
        MP4_OUT,
      ],
      { stdio: ['pipe', 'ignore', 'pipe'] },
    );

    let ffErr = '';
    ff.stderr.on('data', (d) => {
      ffErr += d.toString('utf8');
    });

    const ffExit = once(ff, 'close');

    for (let f = 0; f < TOTAL_FRAMES; f++) {
      const evalRes = await cdp.send(
        'Runtime.evaluate',
        {
          expression: `window.renderFrameBase64(${f}, ${TOTAL_FRAMES})`,
          returnByValue: true,
        },
        sessionId,
      );
      const b64 = evalRes?.result?.value;
      if (typeof b64 !== 'string' || b64.length === 0) {
        throw new Error(`Failed rendering frame ${f}`);
      }
      const pngBuf = Buffer.from(b64, 'base64');
      if (!ff.stdin.write(pngBuf)) {
        await once(ff.stdin, 'drain');
      }
    }
    ff.stdin.end();

    const [exitCode] = await ffExit;
    if (exitCode !== 0) {
      throw new Error(`ffmpeg failed encoding ${NAME}.mp4:\n${ffErr}`);
    }

    // Generate poster directly from frame 0 of the rendered MP4
    const posterRes = spawnSync(
      ffmpegPath,
      ['-y', '-ss', '0', '-i', MP4_OUT, '-vframes', '1', '-c:v', 'libwebp', '-quality', '88', POSTER_OUT],
      { stdio: 'pipe', encoding: 'utf8' },
    );
    if (posterRes.status !== 0) {
      throw new Error(`ffmpeg poster extraction failed:\n${posterRes.stderr}`);
    }

    // Extract 3 check frames into scratch for visual inspection
    const checkFrames = [
      { ts: '0', name: `${FRAME_PREFIX}-frame-0.png` },
      { ts: '3.0', name: `${FRAME_PREFIX}-frame-3.png` },
      { ts: '5.95', name: `${FRAME_PREFIX}-frame-6.png` },
    ];
    for (const cf of checkFrames) {
      const outFrame = path.join(SCRATCH_DIR, cf.name);
      const fr = spawnSync(ffmpegPath, ['-y', '-ss', cf.ts, '-i', MP4_OUT, '-vframes', '1', outFrame], {
        stdio: 'pipe',
        encoding: 'utf8',
      });
      if (fr.status !== 0) {
        throw new Error(`ffmpeg check-frame extraction (${cf.name}) failed:\n${fr.stderr}`);
      }
    }

    const outBuf = await fs.readFile(MP4_OUT);
    const posterSize = (await fs.stat(POSTER_OUT)).size;
    const meta = inspectMp4(outBuf);
    console.log(
      `${NAME}: rendered ${(outBuf.length / 1048576).toFixed(2)}MB | frames=${TOTAL_FRAMES}@${FPS}fps (6.0s) | audio=${meta.hasAudio} | faststart=${meta.faststart} | poster=${(posterSize / 1024).toFixed(1)}KB`,
    );
    if (meta.hasAudio || !meta.faststart || outBuf.length >= 3 * 1048576) {
      throw new Error(
        `Invalid MP4 invariants: audio=${meta.hasAudio}, faststart=${meta.faststart}, bytes=${outBuf.length}`,
      );
    }
  } finally {
    cdp?.close();
    killTree(chromeProc);
    server.close();
  }
}

await main();
