#!/usr/bin/env node
// Render chat box clips from JSON specs, in a headless browser, offline.
//
//   node render.mjs clip.json [more.json ...] [--out DIR] [--plan]
//                   [--format auto|webm|mp4] [--chrome PATH] [--channel NAME]
//
// A spec file holds one clip (an object) or several (an array); "-" reads the
// specs from stdin. Image paths in a spec are relative to the spec file; http(s)
// URLs are downloaded here, because the page itself cannot fetch across origins.
//
// stdout is one JSON array describing what was written (or, with --plan, what
// would be): safe to parse. Progress and errors go to stderr.
//
// Needs the `playwright` package and a Chromium it can launch. Nothing else:
// the renderer (renderer.html, next to this file) carries its own code, sounds,
// icons and fonts.

import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const opts = { files: [], out: 'chatbox-clips', plan: false, format: 'auto' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => {
      if (i + 1 >= argv.length) fail(`${a} needs a value.`);
      return argv[++i];
    };
    if (a === '--out') opts.out = value();
    else if (a === '--plan') opts.plan = true;
    else if (a === '--format') opts.format = value();
    else if (a === '--chrome') opts.chrome = value();
    else if (a === '--channel') opts.channel = value();
    else if (a === '-h' || a === '--help') opts.help = true;
    else if (a.startsWith('--')) fail(`Unknown option ${a}.`);
    else opts.files.push(a);
  }
  return opts;
}

function fail(message) {
  console.error(`render.mjs: ${message}`);
  process.exit(1);
}

async function loadPlaywright() {
  // Local install first, then wherever a global one lives (NODE_PATH is not
  // honoured by ES module imports, so resolve it the CommonJS way).
  try {
    return await import('playwright');
  } catch {
    try {
      const require = createRequire(import.meta.url);
      return require('playwright');
    } catch {
      fail(
        'The "playwright" package is not installed. Run `npm i playwright && npx playwright install chromium` (in this folder or globally).'
      );
    }
  }
}

const MIME = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
};

// Anything an `images` entry can be, as a data URI the page can decode.
async function toDataUri(src, baseDir) {
  if (src.startsWith('data:')) return src;
  if (/^https?:\/\//i.test(src)) {
    const resp = await fetch(src);
    if (!resp.ok) throw new Error(`Could not download ${src} (${resp.status}).`);
    const type = (resp.headers.get('content-type') || 'image/png').split(';')[0];
    return `data:${type};base64,${Buffer.from(await resp.arrayBuffer()).toString('base64')}`;
  }
  const file = path.resolve(baseDir, src.replace(/^file:\/\//, ''));
  const ext = path.extname(file).slice(1).toLowerCase();
  return `data:${MIME[ext] || 'image/png'};base64,${(await readFile(file)).toString('base64')}`;
}

const slug = (s) =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);

async function readSpecs(files) {
  if (!files.length) fail('Give at least one spec file (or "-" for stdin). See --help.');
  const specs = [];
  for (const file of files) {
    let raw;
    let baseDir = process.cwd();
    let stem = 'stdin';
    if (file === '-') {
      raw = await new Promise((resolve) => {
        let data = '';
        process.stdin.setEncoding('utf8');
        process.stdin.on('data', (d) => (data += d));
        process.stdin.on('end', () => resolve(data));
      });
    } else {
      raw = await readFile(file, 'utf8');
      baseDir = path.dirname(path.resolve(file));
      stem = path.basename(file, path.extname(file));
    }
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      fail(`${file} is not valid JSON: ${err.message}`);
    }
    const list = Array.isArray(parsed) ? parsed : [parsed];
    list.forEach((spec, i) =>
      specs.push({ spec, baseDir, stem: list.length > 1 ? `${stem}-${i + 1}` : stem })
    );
  }
  return specs;
}

// WebM → MP4 with ffmpeg, for editors that want H.264. Only when asked for.
function toMp4(webmPath, mp4Path) {
  const r = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-loglevel',
      'error',
      '-i',
      webmPath,
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '18',
      '-c:a',
      'aac',
      '-b:a',
      '160k',
      '-movflags',
      '+faststart',
      mp4Path,
    ],
    { encoding: 'utf8' }
  );
  if (r.error || r.status !== 0) {
    throw new Error(`ffmpeg could not convert to MP4: ${r.error?.message || r.stderr}`);
  }
}

const HELP = `Usage: node render.mjs SPEC.json [SPEC2.json ...] [options]

  --out DIR        where clips are written (default ./chatbox-clips)
  --plan           print each clip's duration and frame count; render nothing
  --format F       auto (what the browser encodes: WebM here), webm, or mp4
                   (mp4 converts with ffmpeg, which must be on PATH)
  --chrome PATH    launch this Chrome/Chromium binary instead of Playwright's
  --channel NAME   launch an installed browser channel, e.g. chrome (has H.264)
`;

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) return void process.stdout.write(HELP);
  if (!['auto', 'webm', 'mp4'].includes(opts.format)) fail('--format must be auto, webm or mp4.');
  const items = await readSpecs(opts.files);

  const playwright = await loadPlaywright();
  const chromium = playwright.chromium || playwright.default?.chromium;
  const browser = await chromium.launch({
    headless: true,
    ...(opts.chrome ? { executablePath: opts.chrome } : {}),
    ...(opts.channel ? { channel: opts.channel } : {}),
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
  });

  const results = [];
  let failed = false;
  try {
    const page = await browser.newPage();
    page.on('pageerror', (err) => console.error(`page error: ${err.message}`));
    await page.goto(pathToFileURL(path.join(here, 'renderer.html')).href);
    await page.waitForFunction(() => window.karmalabChatBox);
    if (!opts.plan) await mkdir(opts.out, { recursive: true });

    const used = new Set();
    for (const { spec, baseDir, stem } of items) {
      const label = spec?.name || stem;
      try {
        const resolved = { ...spec };
        if (Array.isArray(spec.images)) {
          resolved.images = await Promise.all(
            spec.images.map((s) => toDataUri(String(s), baseDir))
          );
        }

        if (opts.plan) {
          const plan = await page.evaluate((s) => window.karmalabChatBox.plan(s), resolved);
          results.push({ name: label, ...plan });
          continue;
        }

        console.error(`rendering ${label} ...`);
        const r = await page.evaluate((s) => window.karmalabChatBox.render(s), resolved);

        let base = slug(spec.name || stem) || 'clip';
        for (let n = 2; used.has(base); n++) base = `${slug(spec.name || stem) || 'clip'}-${n}`;
        used.add(base);

        let file = path.join(opts.out, `${base}.${r.extension}`);
        await writeFile(file, Buffer.from(r.base64, 'base64'));
        let { label: codec } = r;
        if (opts.format === 'mp4' && r.extension !== 'mp4') {
          const mp4 = path.join(opts.out, `${base}.mp4`);
          toMp4(file, mp4);
          file = mp4;
          codec = `${codec} → MP4 · H.264 (ffmpeg)`;
        } else if (opts.format === 'webm' && r.extension !== 'webm') {
          throw new Error('This browser only encodes MP4; use --format auto or mp4.');
        }
        results.push({
          name: label,
          file: path.resolve(file),
          durationMs: r.durationMs,
          frameCount: r.frameCount,
          width: r.width,
          height: r.height,
          codec,
          sound: r.audio ? (r.audio.played ? 'typing' : 'dropped (no audio encoder)') : 'off',
        });
      } catch (err) {
        failed = true;
        // Playwright wraps what the page threw; the page's own message is the useful part.
        const message = err.message.split('\n')[0].replace(/^page\.evaluate: (Error: )?/, '');
        console.error(`${label}: ${message}`);
        results.push({ name: label, error: message });
      }
    }
  } finally {
    await browser.close();
  }
  process.stdout.write(`${JSON.stringify(results, null, 2)}\n`);
  if (failed) process.exitCode = 1;
}

main().catch((err) => fail(err.stack || err.message));
