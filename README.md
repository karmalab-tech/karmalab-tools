# KarmaLab Tools

Tools for making images and video with [Replicate](https://replicate.com) models —
in batches, in chains, or typed out as a chat box on screen. No account, no
signup.

![The Batch Image Studio, with four prompts queued](docs/screenshot-batch-image-studio.png)

Built for [KarmaLab](https://www.karmalab.tech) and open-sourced. There are three
ways to use it:

|                                                   | You need                       | Best for                     |
| ------------------------------------------------- | ------------------------------ | ---------------------------- |
| [**1. Our hosted app**](#1-use-the-hosted-app)    | A Replicate API key            | Just trying it, no setup     |
| [**2. Run it yourself**](#2-run-it-yourself)      | Node + yarn                    | Your own copy, your own host |
| [**3. Agent skills**](#3-use-it-from-an-ai-agent) | An AI agent (e.g. Claude Code) | Automating it                |

## What's in it

- **Batch Image Studio** — one image per prompt, as many prompts as you like.
  Download the lot as a zip, or as one video with each image held for a moment.
- **Image Chain Studio** — each image is generated from the one before it, so a
  scene evolves step by step. Download as a zip or a video.
- **Batch Video Studio** — one video per prompt, or one per start frame.
- **Continuous Video Studio** — clips chained into one continuous shot, each
  starting from the last frame of the one before.
- **Video Effects** — twenty real-time effects (dither, VHS, CRT, particles…) on a
  video you upload, combinable, exported as an MP4. Runs entirely in your browser.
- **Chat Box Studio** (`/prompt`) — records a chat box having images dropped in
  and a message typed and sent, with keyboard sound, at any resolution. Also runs
  entirely in your browser.

## 1. Use the hosted app

Open [tools.karmalab.tech](https://tools.karmalab.tech), click **API keys** in the top bar and paste a token from
[replicate.com/account/api-tokens](https://replicate.com/account/api-tokens).

**You bring your own keys, and every generation is billed to your own Replicate
account.** (The OpenAI GPT Image models also need an OpenAI key.) Your keys, your
prompts and your results stay in your browser — nothing is stored on a server.
Video Effects and the Chat Box Studio need no key at all.

## 2. Run it yourself

Needs **Node 18.11+** and **yarn**.

```bash
yarn install
yarn dev                  # http://localhost:5173
```

For the production build, served by the bundled Node server:

```bash
yarn build && yarn start  # http://localhost:8787
```

Then add your Replicate token under **API keys**, as above. There's also a
`Dockerfile` if you'd rather run it as a container.

**If you put your copy on the public internet**, know that its `/v1` proxy relays
whatever token a visitor sends. It exposes no credentials of yours, and it only
forwards the two requests the app makes, within a rate limit — but your host
carries that traffic. See [SECURITY.md](SECURITY.md).

## 3. Use it from an AI agent

Some tools are also packaged as **skills**: self-contained folders in
[`skills/`](skills) that an AI agent can use directly, with no app to run and no
API key.

| Skill                                 | What it does                                                                                     |
| ------------------------------------- | ------------------------------------------------------------------------------------------------ |
| [`chatbox-clip`](skills/chatbox-clip) | Chat Box Studio as a command: a JSON description in, a video of a chat box being typed into out. |

Install one into [Claude Code](https://claude.com/claude-code) (or any agent that
reads `SKILL.md` files) by copying its folder:

```bash
npx degit karmalab-tech/karmalab-tools/skills/chatbox-clip ~/.claude/skills/chatbox-clip
```

Then ask your agent for what you want — _"make a reel intro of a chat box typing
'a golden retriever surfing at sunset', with these two images dropping in"_. Each
skill's `SKILL.md` lists what it needs (`chatbox-clip` needs Node and
[Playwright](https://playwright.dev)). More tools will follow as skills.

## Contributing

Welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). Architecture notes for
developers are in [AGENTS.md](AGENTS.md).

## License

[MIT](LICENSE).
