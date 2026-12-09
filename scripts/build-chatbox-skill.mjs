// Builds skills/chatbox-clip/renderer.html: the Chat Box Studio's recorder
// (src/apps/chatBox/headless.js) with everything it needs inlined — the code,
// the typing sounds, the app icons and the fonts — so it opens from disk in a
// headless browser with no server, no network and no copy of the app.
//
//   yarn build:skill
//
// Run it after changing anything under src/apps/chatBox/ (or the encoder in
// src/shared/videoEncode.js) and commit the result; the skill is only as
// current as its last build.

import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'skills/chatbox-clip/renderer.html');

// Every face the designs can ask for. The latin-ext files carry the accented
// letters a message might have; unicode-range keeps the browser from loading a
// file it has no use for.
const LATIN =
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const LATIN_EXT =
  'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF';
const FONTS = [
  ['Space Grotesk', 'SpaceGrotesk-Regular-latin.woff2', 'woff2', LATIN],
  ['Space Grotesk', 'SpaceGrotesk-Regular-latin-ext.woff2', 'woff2', LATIN_EXT],
  ['JetBrains Mono', 'JetBrainsMono-Regular-latin.woff2', 'woff2', LATIN],
  ['JetBrains Mono', 'JetBrainsMono-Regular-latin-ext.woff2', 'woff2', LATIN_EXT],
  ['Anthropic Sans', 'AnthropicSans-Regular.otf', 'opentype'],
  ['Anthropic Serif', 'AnthropicSerif-Regular.otf', 'opentype'],
];

async function fontFaces() {
  const rules = [];
  for (const [family, file, format, range] of FONTS) {
    const data = await readFile(path.join(root, 'src/shared/fonts', file));
    const mime = format === 'woff2' ? 'font/woff2' : 'font/otf';
    rules.push(
      `@font-face{font-family:'${family}';font-weight:400;font-style:normal;` +
        `src:url(data:${mime};base64,${data.toString('base64')}) format('${format}');` +
        `${range ? `unicode-range:${range};` : ''}}`
    );
  }
  return rules.join('\n');
}

const result = await build({
  root,
  configFile: false,
  logLevel: 'warn',
  build: {
    write: false,
    // Typing sounds and icons are imported as URLs; at this limit they become
    // data URIs inside the script instead of files beside it.
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    minify: true,
    lib: {
      entry: 'src/apps/chatBox/headless.js',
      formats: ['iife'],
      name: 'karmalabChatBoxBundle',
    },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});

const bundle = (Array.isArray(result) ? result[0] : result).output.find((o) => o.type === 'chunk');
if (!bundle) throw new Error('The build produced no script.');

const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>KarmaLab chat box renderer</title>
    <style>
${await fontFaces()}
    </style>
  </head>
  <body>
    <script>
${bundle.code.replaceAll('</script', '<\\/script')}
    </script>
  </body>
</html>
`;
await writeFile(out, html);
console.log(`${path.relative(root, out)}  ${(html.length / 1024).toFixed(0)} kB`);
