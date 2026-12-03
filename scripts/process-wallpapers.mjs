import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import ffmpegPath from 'ffmpeg-static';

if (!ffmpegPath) {
  throw new Error('ffmpeg-static binary not found');
}

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'apps', 'web', 'public', 'media', 'wallpapers');
const RAW_DIR = process.env.STARLIGHT_MEDIA_SRC || path.join(ROOT, 'media-sources');

const WALLPAPERS = [
  {
    id: 'existentialism',
    src: process.env.WALLPAPER_SRC_EXISTENTIALISM || path.join(RAW_DIR, 'existentialism-raw.mp4'),
    start: 3.0,
    end: 9.6,
    fade: 1.5,
    posterTime: 6.0,
  },
  {
    id: 'psychoanalysis',
    src: process.env.WALLPAPER_SRC_PSYCHOANALYSIS || path.join(RAW_DIR, 'psychoanalysis-raw.mp4'),
    start: 3.2,
    end: 9.8,
    fade: 1.5,
    posterTime: 5.5,
  },
  {
    id: 'stoicism',
    src: process.env.WALLPAPER_SRC_STOICISM || path.join(RAW_DIR, 'stoicism-raw.mp4'),
    start: 3.4,
    end: 9.8,
    fade: 1.5,
    posterTime: 5.0,
  },
  // Note: positive-psych.mp4 (Underwater Sunlight Zone 50-200m) and behaviorism.mp4 are rendered by
  // scripts/render-positive-psych-video.mjs and must NOT be overwritten here.
  {
    id: 'nihilism',
    src: process.env.WALLPAPER_SRC_NIHILISM || path.join(RAW_DIR, 'nihilism-raw.mp4'),
    start: 5.0,
    end: 14.5,
    fade: 1.5,
    posterTime: 1.0,
    posterFromOutput: true,
    preFilter:
      'crop=ih*16/9:ih,scale=1280:720:flags=lanczos,colorbalance=rs=-0.09:gs=-0.03:bs=0.14:rm=-0.07:gm=-0.02:bm=0.12:rh=-0.04:gh=-0.01:bh=0.08,eq=brightness=-0.02:contrast=1.06',
  },
];

function runFfmpeg(args, label) {
  const res = spawnSync(ffmpegPath, args, { stdio: 'pipe', encoding: 'utf8' });
  if (res.status !== 0) {
    throw new Error(`ffmpeg failed (${label}):\n${res.stderr}`);
  }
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
  const faststart = names.includes('moov') && names.includes('mdat') && names.indexOf('moov') < names.indexOf('mdat');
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

await fs.mkdir(OUT_DIR, { recursive: true });

const onlyIds = new Set(process.argv.slice(2).filter((a) => !a.startsWith('-')));
const targets = onlyIds.size > 0 ? WALLPAPERS.filter((w) => onlyIds.has(w.id)) : WALLPAPERS;

for (const item of targets) {
  const mp4Out = path.join(OUT_DIR, `${item.id}.mp4`);
  const posterOut = path.join(OUT_DIR, `${item.id}-poster.webp`);

  const loopLen = Number((item.end - item.start - item.fade).toFixed(2));
  const offset = Number((loopLen - item.fade).toFixed(2));
  const pre = item.preFilter ? `,${item.preFilter}` : '';

  // Crossfade tail back into head segment so t=loopLen aligns smoothly with t=0
  const filter = [
    `[0:v]fps=24,trim=start=${(item.start + item.fade).toFixed(2)}:duration=${loopLen.toFixed(2)},setpts=PTS-STARTPTS${pre}[vmain]`,
    `[0:v]fps=24,trim=start=${item.start.toFixed(2)}:duration=${item.fade.toFixed(2)},setpts=PTS-STARTPTS${pre}[vhead]`,
    `[vmain][vhead]xfade=transition=fade:duration=${item.fade.toFixed(2)}:offset=${offset.toFixed(2)},format=yuv420p[vout]`,
  ].join(';');

  runFfmpeg(
    [
      '-y',
      '-i',
      item.src,
      '-filter_complex',
      filter,
      '-map',
      '[vout]',
      '-an',
      '-c:v',
      'libx264',
      '-crf',
      '23',
      '-preset',
      'medium',
      '-movflags',
      '+faststart',
      mp4Out,
    ],
    `${item.id}.mp4`,
  );

  const posterSrc = item.posterFromOutput ? mp4Out : item.src;
  runFfmpeg(
    ['-y', '-ss', String(item.posterTime), '-i', posterSrc, '-vframes', '1', '-c:v', 'libwebp', '-quality', '88', posterOut],
    `${item.id}-poster.webp`,
  );

  const srcSize = (await fs.stat(item.src)).size;
  const outBuf = await fs.readFile(mp4Out);
  const posterSize = (await fs.stat(posterOut)).size;
  const meta = inspectMp4(outBuf);

  console.log(
    `${item.id}: ${(srcSize / 1048576).toFixed(2)}MB -> ${(outBuf.length / 1048576).toFixed(2)}MB | loop=${loopLen}s | audio=${meta.hasAudio} | faststart=${meta.faststart} | poster=${(posterSize / 1024).toFixed(1)}KB`,
  );
  if (meta.hasAudio || !meta.faststart) {
    throw new Error(`Invalid output MP4 invariants for ${item.id}`);
  }
}
