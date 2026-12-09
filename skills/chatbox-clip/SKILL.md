---
name: chatbox-clip
description: Render a short vertical video of a chat box being used — images dropping into the box, a message typed at a human speed with real keyboard sound, then sent. Use when the user wants a clip of a prompt being typed into an AI chat box (a reel/TikTok/Shorts intro, a "type the prompt" shot, a product demo cut) to drop into a video edit, at any resolution. Runs offline from one JSON spec; no API key and no app to run.
---

# chatbox-clip

Turns a JSON spec into a video file of a chat composer in use: an empty box, the
images landing in it one by one, the message typed, a pause, the send (the button
spins). It paints every frame on a canvas in a headless Chromium and encodes with
WebCodecs, so it renders faster than real time and the text is crisp at any
size. Nothing is uploaded and nothing needs an API key.

Everything it needs — the renderer, the typing sounds, the icons and the fonts —
is in this folder. It is the Chat Box Studio of
[KarmaLab Tools](https://github.com/karmalab-tech/karmalab-tools) with the UI
taken off, and a clip made here is the clip the studio makes from the same
settings.

## Run it

Needs Node ≥ 18 and the `playwright` package with a Chromium
(`npm i playwright && npx playwright install chromium`, once). Paths below are
relative to this folder.

```bash
# What would this take? (instant; renders nothing)
node render.mjs clip.json --plan

# Render. Writes the files, prints a JSON array of what it wrote on stdout.
node render.mjs clip.json --out ./clips

# Specs can come from stdin, and a file may hold an array of clips
echo '{"text":"Make me a logo for a surf shop"}' | node render.mjs - --out ./clips
```

`--format mp4` converts to H.264/AAC with ffmpeg (which must be on PATH) when the
browser produced WebM. `--channel chrome` or `--chrome /path/to/chrome` launches
a real Chrome instead of Playwright's Chromium.

Read stdout, not stderr: it is a JSON array with `file`, `durationMs`,
`frameCount`, `width`, `height`, `codec` and `sound` per clip, or an `error`
string for one that failed (exit code 1, the others still render).

## The spec

Only `text` is required. Everything else has the default shown.

| key                 | default                       | what it does                                                                                                                             |
| ------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `text`              | — (required)                  | The message the box types. A newline is a line break.                                                                                    |
| `name`              | spec file's name              | Output file name (slugged) and the label in the report.                                                                                  |
| `images`            | `[]`                          | Images that drop into the box first, one per `attachIntervalMs`. Paths (relative to the spec file), `http(s)` URLs or data URIs. Max 24. |
| `design`            | `"karma"`                     | `"karma"` (pink accent, black), `"claude"` (warm grey, serif title) or `"chatgpt"` (charcoal pill).                                      |
| `showIcon`          | `false`                       | The app's logo above the title. Claude and ChatGPT designs only.                                                                         |
| `width`, `height`   | `1080`, `1920`                | Frame size in px, 240–2560, rounded to even. 1080×1920 reel, 1080×1350 post, 1920×1080 landscape.                                        |
| `layoutWidth`       | `400`                         | The screen width the box is laid out at, 240–1400. 400 is a phone; larger reads as a shrunken desktop.                                   |
| `boxWidthPct`       | `90`                          | The box's width as a share of that screen, 40–100.                                                                                       |
| `background`        | the design's own              | Any CSS colour.                                                                                                                          |
| `headline`          | `"Hi Karma!"`                 | The title above the box.                                                                                                                 |
| `placeholder`       | `"How can I help you today?"` | Grey text shown in the empty box.                                                                                                        |
| `modelChip`         | `"Labrador 4.6"`              | The label on the model picker chip.                                                                                                      |
| `cps`               | `14`                          | Typing speed, characters a second (1–60). It pauses at punctuation, so a sentence takes longer.                                          |
| `startDelayMs`      | `700`                         | Empty box before anything happens.                                                                                                       |
| `attachIntervalMs`  | `550`                         | Gap between images landing. Typing starts one gap after the last.                                                                        |
| `pauseBeforeSendMs` | `600`                         | The message sitting there before the send.                                                                                               |
| `waitAfterSendMs`   | `2500`                        | The spinner after the send — the tail of the clip.                                                                                       |
| `fps`               | `30`                          | 10–60.                                                                                                                                   |
| `seed`              | `1`                           | Same spec + same seed = same clip, typing rhythm and sound included. Change it for a variation.                                          |
| `sound`             | `"builtin"`                   | `"builtin"` for the keyboard, `"off"` for silence.                                                                                       |

An unknown key is an error rather than ignored, so a typo does not silently
render the default.

Example — a reel intro with two reference images:

```json
{
  "name": "surf-intro",
  "text": "Make me a video of a golden retriever surfing at sunset",
  "images": ["dog.jpg", "beach.jpg"],
  "design": "claude",
  "showIcon": true,
  "headline": "What are we making?",
  "waitAfterSendMs": 1500
}
```

## Working with it

- **Budget the length first** with `--plan`: `durationMs` is exactly the length of
  the finished clip. Longer than 120 s is refused. To fit a clip to a voiceover
  or a beat, change `cps` (faster typing, shorter clip) or `waitAfterSendMs`.
- **Several clips for one video**: put them in one array (or several files); they
  render in one browser session and come out as separate files, named after
  `name`. Keep `width`, `height`, `design` and `layoutWidth` the same across them
  so they cut together.
- **Cutting it in**: the last frame is the box mid-send with the spinner. The clip
  has no transparency; set `background` to match the video it sits in.

## Know the edges

- **Codec**: with sound on, Playwright's Chromium has no AAC encoder, so it
  produces **WebM (VP9 + Opus)**. With `sound: "off"` it may get H.264 MP4. Most
  editors take WebM; for MP4 use `--format mp4` (ffmpeg) or `--channel chrome`.
  The `codec` field says what you got.
- **Sound is the built-in keyboard only.** One of eight typing bursts is picked per
  run of typing (seeded), and it stays silent between runs and after the send.
- **Fonts are bundled** (Space Grotesk, JetBrains Mono, Anthropic Sans/Serif), so
  it renders the same offline. The `chatgpt` design is set in the system UI font,
  which varies by machine.
- **The renderer is a build artefact**: `renderer.html` is generated from the app
  by `yarn build:skill` in the repository. Do not edit it by hand; if a setting
  you need is missing, it has to be added to the app's recorder and rebuilt.
