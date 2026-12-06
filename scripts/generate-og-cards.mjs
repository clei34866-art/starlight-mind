import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const ROOT = process.cwd();
const ART_DIR = path.join(ROOT, 'art-pack');
const OUT_DIR = path.join(ROOT, 'apps', 'web', 'public', 'og');

const PAGES = [
  { key: 'cover', title: '星空心灵', subtitle: '哲学在星空 · 心理学在深海', badge: '双界思想地图', ismId: null },
  { key: 'existentialism', title: '存在主义', subtitle: '存在先于本质 · 自由、荒诞与自我雕刻', badge: '哲学星空 · 24 节点', ismId: 'existentialism' },
  { key: 'stoicism', title: '斯多葛主义', subtitle: '控制二分法 · 在风暴中守住内在宁静', badge: '哲学星空 · 24 节点', ismId: 'stoicism' },
  { key: 'nihilism', title: '虚无主义', subtitle: '凝视意义的崩塌 · 重估一切价值', badge: '哲学星空 · 24 节点', ismId: 'nihilism' },
  { key: 'psychoanalysis', title: '精神分析', subtitle: '潜意识冰山 · 欲望、梦境与防御机制', badge: '心理学深海 · 24 节点', ismId: 'psychoanalysis' },
  { key: 'positive-psychology', title: '积极心理学', subtitle: '心流与 PERMA · 科学追问人类蓬勃生长', badge: '心理学深海 · 24 节点', ismId: 'positive-psychology' },
  { key: 'behaviorism', title: '行为主义', subtitle: '刺激、反应与强化 · 可观测习惯回路', badge: '心理学深海 · 24 节点', ismId: 'behaviorism' },
  { key: 'universe', title: '全景星海', subtitle: '双界星桥、思想光谱与时间演进图谱', badge: '全局索引', ismId: null },
  { key: 'lab', title: '思想实验', subtitle: '六站直觉探索 · 定位你的双界坐标', badge: '互动实验', ismId: null },
  { key: 'cinema', title: '主义影单', subtitle: '24 部经典银幕文本与思想场景对照', badge: '影像解读', ismId: null },
  { key: 'books', title: '原典书架', subtitle: '六大主义核心经典书目与阅读门槛分级', badge: '典籍书单', ismId: null },
  { key: 'my-stars', title: '我的星座', subtitle: '点亮属于你的阅读轨迹与个人笔记档案', badge: '个人星轨', ismId: null },
  { key: 'timeline', title: '人物时间轴', subtitle: '跨越两千余年的哲学与心理学脉络谱系', badge: '历史脉络', ismId: null },
  { key: 'compare', title: '概念对照', subtitle: '并排比较双界任意两个思想节点与出处', badge: '并排辨析', ismId: null },
  { key: 'quiz', title: '测验与闪卡', subtitle: '概念理解自测与间隔重复记忆卡片', badge: '温故巩固', ismId: null },
  { key: 'quotes', title: '思想名句', subtitle: '经典原话摘录与版本页码核查索引', badge: '原话索引', ismId: null },
  { key: 'glossary', title: '术语词典', subtitle: '双界核心概念与重要学派术语速查', badge: '术语辞典', ismId: null },
];

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function stripSvgOuter(svgText) {
  const viewBoxMatch = svgText.match(/viewBox="([^"]+)"/i);
  const viewBox = viewBoxMatch ? viewBoxMatch[1] : '0 0 24 24';
  const inner = svgText
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<svg[^>]*>/i, '')
    .replace(/<\/svg>\s*$/i, '');
  return { viewBox, inner };
}

async function findChromeExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);

  for (const p of candidates) {
    try {
      await fs.access(p);
      return p;
    } catch {
      // continue
    }
  }
  return null;
}

class SimpleCDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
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
      }
    });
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

async function renderSvgsToPng(chromePath, items) {
  const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sm-og-chrome-'));
  const port = 9440 + Math.floor(Math.random() * 400);
  const proc = spawn(
    chromePath,
    [
      '--headless=new',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDataDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--window-size=1200,630',
      '--hide-scrollbars',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  try {
    let target = null;
    for (let i = 0; i < 40; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/json/list`);
        const list = await res.json();
        target = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (target) break;
      } catch {}
      await new Promise((r) => setTimeout(r, 120));
    }
    if (!target) throw new Error('Chrome CDP unavailable for OG PNG rendering');

    const cdp = new SimpleCDP(target.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1200,
      height: 630,
      deviceScaleFactor: 1,
      mobile: false,
    });

    for (const item of items) {
      const html = `<!doctype html><html><body style="margin:0;overflow:hidden;background:#070B1A;"><img src="data:image/svg+xml;base64,${Buffer.from(item.svg).toString('base64')}" style="display:block;width:1200px;height:630px;"/></body></html>`;
      await cdp.send('Page.setDocumentContent', { frameId: target.id, html });
      await new Promise((r) => setTimeout(r, 80));
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
      await fs.writeFile(item.pngPath, Buffer.from(data, 'base64'));
    }
    cdp.close();
  } finally {
    proc.kill();
    await fs.rm(userDataDir, { recursive: true, force: true }).catch(() => {});
  }
}

async function main() {
  const manifestRaw = await fs.readFile(path.join(ART_DIR, 'assets-manifest.json'), 'utf8');
  const manifest = JSON.parse(manifestRaw);

  const ogCoverBytes = await fs.readFile(path.join(ART_DIR, manifest.brand.ogCoverPng));
  const ogCoverDataUri = `data:image/png;base64,${ogCoverBytes.toString('base64')}`;

  const cornerSvgRaw = await fs.readFile(path.join(ART_DIR, manifest.ui.cornerFlourish), 'utf8');
  const corner = stripSvgOuter(cornerSvgRaw);

  const defaultMarkRaw = await fs.readFile(path.join(ART_DIR, manifest.logo.markHero), 'utf8');
  const defaultMark = stripSvgOuter(defaultMarkRaw);

  const ismEmblems = new Map();
  for (const ism of manifest.isms) {
    const raw = await fs.readFile(path.join(ART_DIR, ism.emblemHero || ism.emblem), 'utf8');
    ismEmblems.set(ism.id, stripSvgOuter(raw));
  }

  await fs.rm(OUT_DIR, { recursive: true, force: true });
  await fs.mkdir(OUT_DIR, { recursive: true });

  const renderQueue = [];

  for (const page of PAGES) {
    const badgeSvg = (page.ismId && ismEmblems.get(page.ismId)) || defaultMark;

    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="folioScrim" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#070B1A" stop-opacity="0.92"/>
      <stop offset="56%" stop-color="#0A0F24" stop-opacity="0.78"/>
      <stop offset="100%" stop-color="#070B1A" stop-opacity="0.34"/>
    </linearGradient>
  </defs>
  <image href="${ogCoverDataUri}" x="0" y="0" width="1200" height="630" preserveAspectRatio="xMidYMid slice"/>
  <rect x="0" y="0" width="1200" height="630" fill="url(#folioScrim)"/>
  <rect x="36" y="36" width="1128" height="558" rx="4" fill="rgba(8, 12, 28, 0.52)" stroke="rgba(217, 164, 65, 0.34)" stroke-width="1"/>
  <rect x="44" y="44" width="1112" height="542" rx="2" fill="none" stroke="rgba(217, 164, 65, 0.18)" stroke-width="1"/>
  <svg x="48" y="48" width="44" height="44" viewBox="${corner.viewBox}">${corner.inner}</svg>
  <g transform="translate(1152 48) rotate(90)"><svg x="0" y="0" width="44" height="44" viewBox="${corner.viewBox}">${corner.inner}</svg></g>
  <g transform="translate(1152 582) rotate(180)"><svg x="0" y="0" width="44" height="44" viewBox="${corner.viewBox}">${corner.inner}</svg></g>
  <g transform="translate(48 582) rotate(-90)"><svg x="0" y="0" width="44" height="44" viewBox="${corner.viewBox}">${corner.inner}</svg></g>

  <svg x="96" y="132" width="136" height="136" viewBox="${badgeSvg.viewBox}">${badgeSvg.inner}</svg>

  <rect x="96" y="294" width="236" height="34" rx="4" fill="rgba(217, 164, 65, 0.10)" stroke="rgba(217, 164, 65, 0.35)" stroke-width="1"/>
  <text x="114" y="317" fill="#E8C47A" font-size="18" font-family="Noto Sans SC, PingFang SC, Microsoft YaHei, sans-serif">${escapeXml(page.badge)}</text>

  <text x="96" y="408" fill="#F5F1E6" font-size="76" font-weight="700" letter-spacing="6" font-family="Source Han Serif SC, Noto Serif CJK SC, Songti SC, serif">${escapeXml(page.title)}</text>
  <text x="96" y="470" fill="rgba(245, 241, 230, 0.84)" font-size="28" font-family="Noto Sans SC, PingFang SC, Microsoft YaHei, sans-serif">${escapeXml(page.subtitle)}</text>

  <line x1="96" y1="518" x2="720" y2="518" stroke="rgba(217, 164, 65, 0.28)" stroke-width="1"/>
  <text x="96" y="550" fill="rgba(232, 196, 122, 0.85)" font-size="18" font-family="Noto Sans SC, PingFang SC, Microsoft YaHei, sans-serif">星空心灵 · 哲学在星空，心理学在深海</text>
</svg>`;

    const svgPath = path.join(OUT_DIR, `${page.key}.svg`);
    const pngPath = path.join(OUT_DIR, `${page.key}.png`);
    await fs.writeFile(svgPath, svg, 'utf8');
    renderQueue.push({ key: page.key, svg, pngPath });
  }

  let ext = 'svg';
  const chromePath = await findChromeExecutable();
  if (chromePath) {
    try {
      await renderSvgsToPng(chromePath, renderQueue);
      ext = 'png';
      console.log(`[generate-og-cards] Generated ${PAGES.length} SVG + PNG (1200x630) cards in apps/web/public/og`);
    } catch (err) {
      console.warn(`[generate-og-cards] PNG render skipped (${err.message}); keeping ${PAGES.length} SVG cards`);
    }
  } else {
    console.log(`[generate-og-cards] Chrome not present; generated ${PAGES.length} SVG cards in apps/web/public/og`);
  }

  await fs.writeFile(path.join(OUT_DIR, 'og-ext.txt'), ext, 'utf8');
}

main().catch((err) => {
  console.error('[generate-og-cards] Failed:', err);
  process.exit(1);
});
