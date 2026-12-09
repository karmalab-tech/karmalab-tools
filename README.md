# KarmaLab Tools

Browser-based tools for generating images and video with
[Replicate](https://replicate.com) models. Built with **React + Vite** and served
by a tiny Node server that also proxies the Replicate API.

Built for [KarmaLab](https://www.karmalab.tech) and open-sourced because the
tools are generally useful: if you work with Replicate models in bulk, or want to
chain video clips into a continuous shot, these do that without a signup.

![The Batch Image Studio, with four prompts queued](docs/screenshot-batch-image-studio.png)

## You bring your own keys — and pay for your own generations

There is no account and no server-side API key. You paste your own Replicate API
token into the app; it stays in your browser's `localStorage` and is sent with
each request. **Every generation is billed to your own Replicate account.** A few
models (the OpenAI GPT Image ones) additionally bill through your own OpenAI
account and need an OpenAI key too.

Nothing is stored server-side — no accounts, no tokens, no prompts, no outputs.
Your generations and their history live in that browser's `localStorage`, and
the results themselves are cached in that browser's IndexedDB (see below). All
of it is on your machine; clearing the history deletes the cached results with
it.

## Closing the tab doesn't lose a generation

A Replicate prediction keeps running after the tab is gone, so every tool
persist the generation in progress as it goes:

- Closing or reloading the tab mid-generation asks you to confirm first.
- Reopening the tool picks up whatever was still running, refreshes it from
  Replicate and carries on tracking it.
- Finished generations go to **History** in the top bar (it appears once there is
  something in it). Opening one loads it back into the tool and refreshes its
  status — result links expire after a while, so an older one may no longer play.
- The browser tab shows the progress (`⏳ 2/6`) and how it ended (`✅` / `⚠️`), so
  a long batch can be left in a background tab.

**Results are kept in the browser, because Replicate doesn't keep them.**
Replicate deletes an API prediction's output files an hour after it ran, so a
long batch can finish with its first results already gone, and yesterday's run
would have nothing left to download. Every result is therefore copied into
IndexedDB as it arrives, and the cards, the downloads, the zips and the video
all read that copy first. The store is capped at 500 MB and drops the oldest
first; clearing the history clears the copies of those runs.

Only what is needed to rebuild a card is stored in `localStorage` — prompts,
prediction ids and result URLs; the result files themselves go to IndexedDB. Uploaded start frames and the video chain's extracted frames stay in
memory: they are far too big for the `localStorage` quota, so a recovered card
has no thumbnail, and a recovered video chain can be watched but not continued.
An image chain is the exception: each step's reference is the previous step's
result URL, which _is_ stored, so a recovered image chain carries on from where
it stopped (until those links expire).

## The tools

- **Batch Image Studio** (`/`) — paste a list of prompts, one per line, pick a
  model, generate them all. Runs three at a time, with an optional shared prompt
  suffix and reference image. Downloads one at a time from its card, or the whole
  run at once — either as one **video**, every image held for a duration you
  choose (200ms by default) and optionally playing back down the run so it loops
  without a jump, or as the **images** in a zip. The video is encoded in your
  browser with WebCodecs — nothing is uploaded. It also remembers in-flight
  generations, so closing the tab and coming back resumes them.
  Models: GPT Image 1 and 2, Flux 1.1 Pro, Flux Kontext Pro, Ideogram v3 Turbo,
  Recraft v3, Stable Diffusion 3.5 Large.
- **Image Chain Studio** (`/image-chain`) — chains images instead of batching
  them: the first step is generated from your prompt (and an optional reference
  image), and every step after it is generated from the image the step before it
  produced. Pick how many steps to run; each one shows up as its own card.
  Running it again adds more steps to the same chain, always carrying on from the
  last step that produced an image — including after a reload, since what links
  two steps is a result URL rather than an in-memory frame. A step that fails
  gets **Retry** (generate it again in place, from the same image it was given)
  and **Delete** (take it out of the chain), so one bad step doesn't cost you the
  run. The finished chain downloads either as one **video**, every image held for
  a duration you choose (200ms by default) and optionally looping back down the
  chain so it repeats without a jump, or as the **images** in a zip — the same
  download modal the Batch Image Studio has.
  Models: the image models that take a reference image.
- **Batch Video Studio** (`/batch-videos`) — the same idea for video, in two
  modes: one video per prompt line (with an optional shared start frame), or one
  video per uploaded start frame from a single prompt.
- **Continuous Video Studio** (`/video-chain`) — chains clips into one continuous
  shot: each clip is generated from the **last frame of the previous one**,
  extracted in the browser with an off-screen `<video>` and a canvas. Auto-run a
  set number of clips, or review each and continue, retry or stop.
  Both video tools share a model catalogue: Veo 3.1 and 3.1 Fast, Kling v3,
  Seedance 2.0, Hailuo 2.3 Fast, Wan 2.7 i2v.
- **Video Effects** (`/video-effects`) — applies real-time WebGL effects to an
  uploaded video, 100% in the browser: no Replicate, no API key, nothing
  uploaded. Original and processed video side by side, playing in sync from one
  set of controls. Twenty effects (dither, halftone, pixel sort, VHS, CRT,
  reaction-diffusion, particles…), each with four tweakable parameters, and they
  combine — enable several and each feeds into the next. Clicking the processed
  side exports a full-resolution MP4, faster than realtime, with WebCodecs
  (audio passed through, phone-footage rotation handled); browsers without
  WebCodecs fall back to a realtime WebM recording.
- **Chat Box Studio** (`/prompt`) — the one tool that asks nothing of Replicate.
  It records the chat box being used, as a video file at whatever resolution a
  reel or a post wants: images dropping into the box one by one, the message
  typed at a human speed, the pause, the send. Set the frame, the screen width it is laid
  out at (400px — a phone — so a 1080×1920 reel is drawn at 2.7× and reads like
  a phone rather than a shrunken desktop), the title above the box, the
  placeholder, the speed and every pause; it comes with the sound of a real
  keyboard — eight separate bursts of typing, one picked at random per run,
  played from its first keystroke and cut when the typing stops, so the sound
  starts and ends with the characters and no two recordings sound alike (or use
  a clip of your own, or none). Every frame is painted on a canvas at full
  resolution and encoded in the browser (WebCodecs — Chrome or Edge). Not in the
  tools sidebar; it lives at its URL.

## Skills

Some tools are also packaged as **skills** for AI agents ([Claude Code](https://claude.com/claude-code)
and anything else that reads a `SKILL.md`): a folder under [`skills/`](skills)
that is fully self-contained, so an agent can use the tool without cloning this
repo, running the app or holding an API key.

| Skill                                 | What it does                                                                                                                             |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| [`chatbox-clip`](skills/chatbox-clip) | The Chat Box Studio as a command: a JSON spec in, a video of a chat box being typed into (images dropping in, keyboard sound, send) out. |

To install one, copy its folder into your skills directory — for a single skill,
no clone needed:

```bash
npx degit karmalab-tech/karmalab-tools/skills/chatbox-clip ~/.claude/skills/chatbox-clip
```

(Or `.claude/skills/` inside a project to scope it to that project.) Each skill's
`SKILL.md` says what it needs; `chatbox-clip` needs Node and `playwright`.
The skills run the same code as the tools — the app's recorder is bundled into the
skill by `yarn build:skill`, and the built file is committed, so rebuild and commit
it after changing the recorder.

## Running it locally

Needs **Node ≥ 18.11** (`.nvmrc` pins 20) and **yarn** — the lockfile is
`yarn.lock`, so npm will resolve a different tree.

```bash
yarn install
yarn dev      # http://localhost:5173, with HMR
```

Then click **API keys** in the top bar and paste a token from
[replicate.com/account/api-tokens](https://replicate.com/account/api-tokens).

For the production setup — the built app served by the Node server — use
`yarn build && yarn start` (http://localhost:8787). `yarn lint`,
`yarn format`, and `yarn test` are the other scripts; CI runs lint, format check,
test and build on every pull request.

## How it works

Each tool is a separate Vite HTML entry with its own bundle, so there is no
client-side router and the heavy Batch Studio JavaScript never loads on the
Chat Box Studio. Routing lives on the server: `server/routes.js` maps clean
routes to built HTML files.

`api.replicate.com` sends no CORS headers, so the browser cannot call it
directly. Both the Vite dev server and the Node server forward `/v1/...` to
Replicate, keeping every call same-origin.

[AGENTS.md](AGENTS.md) has the fuller architecture notes.

## A note on the Replicate proxy

Because the token comes from the browser, the `/v1` proxy is usable by anyone who
can reach a deployed instance. It exposes no credentials — callers supply their
own token and none is stored — but your host does relay their traffic. So the
proxy forwards only the two request shapes the app itself makes, only the headers
Replicate needs, and only within a per-client rate limit. See `server/proxy.js`,
which documents the `PROXY_*` environment variables that tune it.

**If you deploy this publicly, understand that tradeoff first.** The stronger
setup is to hold a Replicate token server-side and authenticate your own users
instead of accepting one from the browser. Found a hole? See
[SECURITY.md](SECURITY.md).

## Deploying

There's a `Dockerfile` (multi-stage: build, then run the server) and a `fly.toml`
for [fly.io](https://fly.io). `.github/workflows/deploy.yml` deploys on every
push to `main`, authenticated with a `FLY_API_TOKEN` repo secret (a deploy
token scoped to that app — see `fly tokens create deploy`); the app name
itself is passed in via a `FLY_APP_NAME` repo secret rather than committed to
`fly.toml`. A fork needs its own app: run `fly apps create` (fly.io app names
are globally unique) and set your own `FLY_API_TOKEN` and `FLY_APP_NAME`
secrets. To deploy locally, pass the name yourself: `fly deploy --app <name>`.
Any host that can run a Node container works; the runtime needs no
`node_modules`, since the server uses only Node core modules. Set `PORT` to
choose the port (`fly.toml` uses 8080).

## Contributing

Welcome — adding a model is one entry in a config file, and adding a whole tool
is four. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE).
