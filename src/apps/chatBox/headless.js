// The Chat Box Studio's recorder with the studio taken off: one function on
// `window`, taking a clip spec and resolving to the encoded video.
//
// This is the entry the chatbox-clip skill bundles (scripts/build-chatbox-skill.mjs
// builds it, with the typing sounds, icons and fonts inlined, into one HTML
// file), so an agent can render clips with a headless browser and no copy of
// the app. It calls the same recordChatBox the studio does, so a clip made here
// is the clip the studio would make from the same settings.
//
// Browser only, and unverifiable in node — see the testing notes in AGENTS.md.

import { appIconFor } from './appIcons.js';
import { AUDIO_SAMPLE_RATE, recordChatBox, videoSupport } from './record.js';
import { loadSequences } from './sequences.js';
import { mulberry32 } from './timeline.js';
import { normalizeSpec, planSpec, summarizePlan } from './spec.js';

let sequences = null;
const builtinClips = () => (sequences ||= loadSequences(AUDIO_SAMPLE_RATE));

// Every image reaches the page as a data URI: the CLI reads local files and
// downloads URLs itself, because a page opened from disk cannot fetch across
// origins.
const toAttachment = (src) => ({ dataUri: src });

function toBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function render(rawSpec, onProgress = () => {}) {
  const spec = normalizeSpec(rawSpec);
  const { plan, tooLong } = planSpec(spec);
  if (tooLong) {
    throw new Error(
      `That comes to ${(plan.totalMs / 1000).toFixed(0)}s, over the limit — shorten the message or raise cps.`
    );
  }
  if (!videoSupport()) throw new Error('This browser has no WebCodecs video encoder.');

  const clips = spec.sound === 'off' ? [] : await builtinClips();
  const result = await recordChatBox({
    width: spec.width,
    height: spec.height,
    design: spec.design,
    layoutWidth: spec.layoutWidth,
    boxWidthPct: spec.boxWidthPct,
    background: spec.background,
    headline: spec.headline,
    placeholder: spec.placeholder,
    modelChip: spec.modelChip,
    appIconUrl: spec.showIcon ? appIconFor(spec.design) : null,
    attachments: spec.images.map(toAttachment),
    clips,
    random: mulberry32(spec.seed + 7919),
    plan,
    onProgress,
  });
  if (result.cancelled) throw new Error('The recording was cancelled.');

  return {
    base64: await toBase64(result.blob),
    extension: result.extension,
    label: result.label,
    durationMs: result.durationMs,
    frameCount: plan.frameCount,
    width: spec.width,
    height: spec.height,
    audio: result.audio,
    bytes: result.blob.size,
  };
}

window.karmalabChatBox = {
  // What the page can do, so a caller can tell a stale bundle from a good one.
  version: 1,
  support: () => ({ video: videoSupport(), audio: typeof AudioEncoder !== 'undefined' }),
  plan: (rawSpec) => summarizePlan(normalizeSpec(rawSpec)),
  render,
};
