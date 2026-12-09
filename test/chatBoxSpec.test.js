import { describe, expect, it } from 'vitest';
import {
  MAX_IMAGES,
  SPEC_KEYS,
  normalizeSpec,
  planSpec,
  summarizePlan,
} from '../src/apps/chatBox/spec.js';
import { resolveDesign } from '../src/apps/chatBox/design.js';
import { MAX_DURATION_MS } from '../src/apps/chatBox/timeline.js';

describe('the clip spec the chatbox-clip skill takes', () => {
  it('needs a message and fills in the rest', () => {
    const spec = normalizeSpec({ text: 'Hello' });
    expect(spec).toMatchObject({
      design: 'karma',
      width: 1080,
      height: 1920,
      fps: 30,
      sound: 'builtin',
      showIcon: false,
      images: [],
    });
    expect(() => normalizeSpec({})).toThrow(/text/);
    expect(() => normalizeSpec({ text: '   ' })).toThrow(/text/);
    expect(() => normalizeSpec([])).toThrow(/object/);
  });

  it('refuses a key it does not know rather than ignoring a typo', () => {
    expect(() => normalizeSpec({ text: 'x', colour: 'red' })).toThrow(/colour/);
    for (const key of SPEC_KEYS)
      expect(() =>
        normalizeSpec({
          text: 'x',
          ...{ [key]: undefined },
          ...(key === 'text' ? { text: 'x' } : {}),
        })
      ).not.toThrow();
  });

  it('clamps every number the way the studio does', () => {
    const spec = normalizeSpec({
      text: 'x',
      width: 99999,
      height: 3,
      cps: 500,
      fps: 1,
      boxWidthPct: 5,
      layoutWidth: 'abc',
      attachIntervalMs: 0,
    });
    expect(spec).toMatchObject({
      width: 2560,
      height: 240,
      cps: 60,
      fps: 10,
      boxWidthPct: 40,
      layoutWidth: 400,
      attachIntervalMs: 120,
    });
  });

  it('takes the design backdrop unless a background is given', () => {
    expect(normalizeSpec({ text: 'x', design: 'claude' }).background).toBe(
      resolveDesign('claude').colors.bg
    );
    expect(normalizeSpec({ text: 'x', design: 'claude', background: '#123456' }).background).toBe(
      '#123456'
    );
    expect(normalizeSpec({ text: 'x', design: 'nope' }).design).toBe('karma');
  });

  it('caps the images, and only "off" turns the sound off', () => {
    const many = Array.from({ length: MAX_IMAGES + 1 }, () => 'a.png');
    expect(() => normalizeSpec({ text: 'x', images: many })).toThrow(/images/);
    expect(normalizeSpec({ text: 'x', sound: 'off' }).sound).toBe('off');
    expect(normalizeSpec({ text: 'x', sound: false }).sound).toBe('off');
    expect(normalizeSpec({ text: 'x', sound: 'whatever' }).sound).toBe('builtin');
  });

  it('plans the same clip for the same spec, and a different one for another seed', () => {
    const a = normalizeSpec({ text: 'Make me a logo, please.', seed: 3 });
    const b = normalizeSpec({ text: 'Make me a logo, please.', seed: 3 });
    const c = normalizeSpec({ text: 'Make me a logo, please.', seed: 4 });
    expect(planSpec(a).plan.times).toEqual(planSpec(b).plan.times);
    expect(planSpec(a).plan.times).not.toEqual(planSpec(c).plan.times);
  });

  it('reports the length, counts images in it and flags one that is too long', () => {
    const none = summarizePlan(normalizeSpec({ text: 'Hi' }));
    const two = summarizePlan(normalizeSpec({ text: 'Hi', images: ['a', 'b'] }));
    expect(two.durationMs).toBeGreaterThan(none.durationMs);
    expect(none.frameCount).toBe(Math.round((none.durationMs / 1000) * 30));
    expect(none.tooLong).toBe(false);
    const long = summarizePlan(normalizeSpec({ text: 'word '.repeat(2000), cps: 5 }));
    expect(long.tooLong).toBe(true);
    expect(long.maxDurationMs).toBe(MAX_DURATION_MS);
  });
});
