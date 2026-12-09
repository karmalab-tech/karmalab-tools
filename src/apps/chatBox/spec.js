// A clip, as an agent (or a script) describes it: plain JSON in, the numbers the
// recorder wants out.
//
// The studio keeps its settings as text in number boxes and clamps them as it
// goes; this does the same job for a JSON spec, so the headless renderer
// (headless.js, driven by skills/chatbox-clip) and the UI agree on what a
// setting means and where its limits are. It is pure — no DOM — which is what
// lets `--plan` and the tests work out a clip's length without a browser.

import {
  DEFAULT_HEADLINE,
  DEFAULT_LAYOUT_WIDTH,
  DEFAULT_MODEL_CHIP,
  DEFAULT_PLACEHOLDER,
  LAYOUT_WIDTH_LIMITS,
  normalizeDesign,
  resolveDesign,
} from './design.js';
import { BOX_WIDTH_LIMITS, DEFAULT_BOX_WIDTH_PCT, parseSize } from './scene.js';
import { DEFAULTS, LIMITS, MAX_DURATION_MS, clampSetting, planRecording } from './timeline.js';

// The most images a box is asked to hold. The studio has no cap, but a spec
// written by a model deserves a sane one.
export const MAX_IMAGES = 24;

// Every key a spec may carry, for the skill's reference and for rejecting typos
// rather than silently ignoring them.
export const SPEC_KEYS = [
  'name',
  'text',
  'images',
  'design',
  'showIcon',
  'width',
  'height',
  'layoutWidth',
  'boxWidthPct',
  'background',
  'headline',
  'placeholder',
  'modelChip',
  'cps',
  'startDelayMs',
  'attachIntervalMs',
  'pauseBeforeSendMs',
  'waitAfterSendMs',
  'fps',
  'seed',
  'sound',
];

// Turn a raw spec into a resolved one: every field present, clamped, defaulted.
// Throws on what cannot be rendered at all (no message, a key nobody knows).
export function normalizeSpec(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('A clip spec must be a JSON object.');
  }
  const unknown = Object.keys(raw).filter((k) => !SPEC_KEYS.includes(k));
  if (unknown.length) {
    throw new Error(`Unknown spec key${unknown.length > 1 ? 's' : ''}: ${unknown.join(', ')}.`);
  }
  const text = typeof raw.text === 'string' ? raw.text : '';
  if (!text.trim()) throw new Error('A clip spec needs a "text": the message the box types.');

  const images = Array.isArray(raw.images) ? raw.images.filter((s) => typeof s === 'string') : [];
  if (images.length > MAX_IMAGES) throw new Error(`At most ${MAX_IMAGES} images per clip.`);

  const design = normalizeDesign(raw.design);
  const num = (key, limits, fallback) => clampSetting(raw[key], limits, fallback);
  const sound = raw.sound === 'off' || raw.sound === false ? 'off' : 'builtin';

  return {
    name: typeof raw.name === 'string' ? raw.name : '',
    text,
    images,
    design,
    // The app's logo above the box: off unless asked for, and only a design that
    // has one shows it.
    showIcon: raw.showIcon === true || raw.showIcon === '1',
    width: parseSize(raw.width, 1080),
    height: parseSize(raw.height, 1920),
    layoutWidth: Math.round(num('layoutWidth', LAYOUT_WIDTH_LIMITS, DEFAULT_LAYOUT_WIDTH)),
    boxWidthPct: num('boxWidthPct', BOX_WIDTH_LIMITS, DEFAULT_BOX_WIDTH_PCT),
    // A design brings its own backdrop; a spec only overrides it on purpose.
    background:
      typeof raw.background === 'string' && raw.background.trim()
        ? raw.background.trim()
        : resolveDesign(design).colors.bg,
    headline: typeof raw.headline === 'string' ? raw.headline : DEFAULT_HEADLINE,
    placeholder: typeof raw.placeholder === 'string' ? raw.placeholder : DEFAULT_PLACEHOLDER,
    modelChip: typeof raw.modelChip === 'string' ? raw.modelChip : DEFAULT_MODEL_CHIP,
    cps: num('cps', LIMITS.cps, DEFAULTS.cps),
    startDelayMs: num('startDelayMs', LIMITS.startDelayMs, DEFAULTS.startDelayMs),
    attachIntervalMs: num('attachIntervalMs', LIMITS.attachIntervalMs, DEFAULTS.attachIntervalMs),
    pauseBeforeSendMs: num(
      'pauseBeforeSendMs',
      LIMITS.pauseBeforeSendMs,
      DEFAULTS.pauseBeforeSendMs
    ),
    waitAfterSendMs: num('waitAfterSendMs', LIMITS.waitAfterSendMs, DEFAULTS.waitAfterSendMs),
    fps: Math.round(num('fps', LIMITS.fps, DEFAULTS.fps)),
    // The seed drives the typing rhythm and which sound lands where, so the same
    // spec renders the same clip.
    seed: Number.isFinite(Number(raw.seed)) ? Math.trunc(Number(raw.seed)) : 1,
    sound,
  };
}

// The plan for a resolved spec — when each character and image lands, how long
// the clip is — and whether it is short enough to render.
export function planSpec(spec) {
  const plan = planRecording({
    text: spec.text,
    cps: spec.cps,
    startDelayMs: spec.startDelayMs,
    attachCount: spec.images.length,
    attachIntervalMs: spec.attachIntervalMs,
    pauseBeforeSendMs: spec.pauseBeforeSendMs,
    waitAfterSendMs: spec.waitAfterSendMs,
    fps: spec.fps,
    seed: spec.seed,
  });
  return { plan, tooLong: plan.totalMs > MAX_DURATION_MS };
}

// What a caller wants to know before paying for a render.
export function summarizePlan(spec) {
  const { plan, tooLong } = planSpec(spec);
  return {
    width: spec.width,
    height: spec.height,
    fps: spec.fps,
    durationMs: Math.round(plan.totalMs),
    frameCount: plan.frameCount,
    typingStartMs: Math.round(plan.typingStartMs),
    sendAtMs: Math.round(plan.sendAtMs),
    tooLong,
    maxDurationMs: MAX_DURATION_MS,
  };
}
