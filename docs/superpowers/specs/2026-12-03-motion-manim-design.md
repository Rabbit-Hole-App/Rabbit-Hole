# /motion Manim style: design

Ledger: parent `72cd2981-c841-4eee-95ba-39b8f3f4934c`; MVP1 `df125660-c4a6-4fe2-8301-84da8638b2dd`; MVP2
`4e1b6ec7-98d1-4eda-99cf-3a3ecf543e9d`. Branch `feature-motion` (worktree `C:/s/feature-motion`), base main `95e62082a`.
Written 2026-12-03.

## 1. Intent

`/motion` becomes a command with several ways of making a video. A request such as "/motion create a Manim style video
of ..." goes to a Manim pipeline; "/motion create an animated video of ..." and any request that names no style keep the
current animated pipeline. Manim is the first new style. Manim videos are 5 to 30 seconds, voiced, made by Google
Gemini 4 Hydrogen at high reasoning, and every stage is timed so the owner can see where the time goes and optimise it
later.

Delivery is in two steps, in this order (owner, 2026-12-03):

- **MVP1:** a voiced Manim video made by the new pipeline, placed on a canvas and shown to the owner, with the time each
  stage took.
- **MVP2:** the same pipeline inside `/motion`: router, placeholder card with progress, repair, billing, production renderer (D10).

## 2. Owner decisions (2026-12-02 and 2026-12-03)

| # | Decision |
|---|---|
| D1 | Our own router reads the `/motion` text and picks the pipeline. Not Math-To-Manim's Jev (a paid TypeSafe reviewer model). |
| D2 | Every `/motion` path runs on `gemini-4-hydrogen`, not Claude Opus: the plan at high reasoning, the scene and its repair at medium (owner 2026-12-03, to shorten the wait; the code step was about two thirds of it at high). |
| D3 | 5 to 30 second videos with a voiceover. |
| D4 | Approach C: the model writes Manim code through a house kit (section 4). |
| D5 | Voice is ElevenLabs, the existing narrator (`packages/control-plane/src/narration-voice.js`). |
| D6 | A `/motion` request that names no style uses the current animated pipeline. |
| D7 | A new Fly app for the Manim renderer, the same size as the Motion renderer, plus a dev copy. Proposed names `rabbit-hole-manim-renderer` and `rabbit-hole-manim-renderer-dev`. Creating each needs its own GO. |
| D8 | Time every part of the process. |
| D9 | MVP1 first (a voiced video on a canvas, shown to the owner), then MVP2 (inside `/motion`). |
| D10 | No proposal card (2026-12-03): `/motion ...` shows a placeholder card with a progress bar at once, then the video card. Nothing waits for an approval, so the recorded narration sets the length. |
| D11 | Length (2026-12-03, replaces D3's 30 s cap): no length asked, about 20 s, and the planner may go from 12 to 30 s as the idea needs; a stated length is the target, at most 60 s (a longer one is made at 60 s, with one line saying so). One storyline revision when the voice runs long. |
| D12 | Light or dark scenes, picked by the planner per topic; subtitles in a box that contrasts with the scene (black on light, white on dark) (2026-12-03). |
| D13 | Every video is 16:9, 1920x1080; the render fails anything else (2026-12-03). |
| D14 | MVP1 needs no build, smoke test or CI (2026-12-03). `MANIM_RENDERER_DEV_TOKEN` lives in `small-deploy/.env`. |

Verified facts behind them:

- Model id `models/gemini-4-hydrogen` is listed for our `GEMINI_API_KEY` (Google `v1beta/models`, 2026-12-02): 1,048,576
  input tokens, 65,536 output tokens, thinking supported. Price from third-party listings only: US$1.50 per million
  input tokens and US$7.50 per million output tokens (thinking counts as output). Confirm on Google's pricing page before
  adding the price row.
- Nothing local can render Manim: this machine has no Docker, no ffmpeg, no LaTeX and no `manim`. Every render runs on
  Fly, so MVP1 needs the dev Fly app.

## 3. Goals, non-goals, anti-goals

**Goals**

- A voiced 5 to 30 s Manim explainer from one request, with narration and picture in sync.
- Per-stage timings, model tokens and cost for every run, in a form we can compare between runs.
- The same render lockdown as today's Motion renderer; model-written Python never runs outside it.
- MVP1 code is the code MVP2 uses: no throwaway pipeline.

**Non-goals**

- Videos longer than 30 s, multi-scene films, 3D scenes (`ThreeDScene`), external images or icons, Manim plugins.
- Any other new style (for example a code-walkthrough style from gitdiagram) in this work.
- Changing Motion's billing numbers, spend ceilings or reservation (they keep their existing approvals).
- Turning `/motion` on for users (`SLASH_FLAGS.motion` is `false` since 2026-11-13; switching it is a separate owner decision).

**Anti-goals** (would make this a failure even if it works)

- Retry loops like Code2Video's (up to about 450 model calls and 108 renders per section). Motion's rule stays: one
  repair per stage, at most two per job (owner decision 2026-10-05).
- Picture and voice drifting apart, or a video whose length does not match its narration.
- Overlapping labels, text off screen, or colours outside the Theme 2 palette.
- A request naming no style suddenly producing a Manim video.

## 4. Approaches considered

| Approach | What it is | Trade-off | Outcome |
|---|---|---|---|
| A. Free Manim code | The model writes any Manim; we render it in the sandbox. | Most freedom, most failures: overlaps and LaTeX errors, which all three Manim repos fight with retry loops. | Rejected |
| B. Form only | Extend `packages/math-renderer`: the model fills a JSON form (4 step kinds), our compiler writes Manim. | Always renders, but does not look like "Manim style" and every new visual is our code. | Rejected |
| **C. Code through a kit** | The model writes Manim, but only with allowed imports, named positions, kit timing blocks and kit colours; a static check, a still probe and the sandbox follow. | Keeps Manim's freedom for shapes and maths; removes the main failure causes (raw coordinates, timing, imports). | **Chosen (D4)** |

Evidence for C: every repo read (2026-12-02) got its quality from limiting what the model controls, not from retries.
Code2Video positions everything on named grid anchors; gitdiagram's walkthrough videos went from 36% to 9% defective
beats after the model stopped writing coordinates (`experiments/video-hillclimb`); Math-To-Manim's only short-video path
(`src/mythos/motion`) enforces a beat timeline to within 0.1 s.

## 5. Design

### 5.1 Pipeline (MVP1 and MVP2 share it)

| # | Stage | What happens | Reuses |
|---|---|---|---|
| 1 | Router (MVP2 only) | Picks `manim` or the current renderer from the request text (5.9). | new |
| 2 | Director | Brief from the request, on Hydrogen, high reasoning. | `motion/director.js` `runDirector` |
| 3 | Storyboard | Timed beats, each with a `narration_line` (required for the voiced Manim path). | `motion/storyboard.js` `runStoryboard` |
| 4 | Voice | One ElevenLabs request per beat; beat length = measured audio length + a short pad. Total must be 5 to 30 s, checked before any code is written. | `narration-voice.js` `speakNarration`, `whiteboard-mp3.js` `mp3Duration`, the retry rule of `whiteboard-tts.js` |
| 5 | Manim Author | One scene class written with the kit, one `beat(i)` block per beat (5.3). | new, shaped like `motion/author.js` |
| 6 | Static check | Python AST allowlist in the render container (5.4). Failure goes to the Author repair. | port of Math-To-Manim `src/astra/rendering.py:18-39` |
| 7 | Still probe | Render one frame at low resolution to catch LaTeX and runtime errors cheaply. Failure goes to the Author repair. | idea from Math-To-Manim `src/astra/rendering.py:125-141` |
| 8 | Preview render (MVP2) | 480p with audio, for the reviewers. | `review-job.mjs` |
| 9 | Review (MVP2) | Visual and teaching review on Hydrogen; at most one Author repair. | `review-job.mjs` |
| 10 | Final render | 1080p, 30 fps, silent, through the host-owned entry (5.5); delivery check: size, fps, duration equal to the beat total within 0.1 s. | port of Math-To-Manim `src/astra/render_worker.py` |
| 11 | Audio mux | Beat audio files with their pads joined into one track, muxed with ffmpeg into H.264/AAC MP4. | new, in the container |
| 12 | Delivery | MVP1: MP4 placed on a canvas (5.8). MVP2: the existing Motion video block. | `motion/video-block.js` `motionVideoBlock` (MVP2) |

Repairs: the Author has one repair for the whole job, used by the first failure among static check, still probe, render
error and (MVP2) blocking review. A storyboard that fails its checks keeps its existing one Director revision. Schema-only
re-asks and the one transport retry keep their existing rules (`motion/contracts.js`, `motion/pipeline.mjs:9-13`).

### 5.2 Voice first

Voice comes before code so that the beat lengths are facts, not guesses:

1. For each beat, `speakNarration(env, beat.narration_line)` returns MP3 bytes; `mp3Duration(bytes)` gives seconds.
2. `beat_seconds = audio_seconds + pad` (pad chosen by the builder, about 0.3 s).
3. If the sum is outside 5 to 30 s, the job stops before the Author with a one-line reason (MVP1). MVP2 may use the
   storyboard's existing revision for it.
4. The Author receives the beat lengths; the kit enforces them (5.3); the mux uses the same lengths (stage 11).

The voiced path needs narration on every beat. Today the Director sets `narration_policy` from the duration (`none` for
5-second videos, `motion/director.js:73`); the Manim path requires `one_line` or `concise`. The builder decides whether
that is a Director prompt line for this renderer or a check after the Director.

### 5.3 The kit (`rh_kit`, a Python module baked into the image, read-only)

The model writes:

```python
from rh_kit import *

class RHMotion(RHScene):
    def construct(self):
        with self.beat(0):
            eq = formula(r"\sigma(z)_i = \frac{e^{z_i}}{\sum_j e^{z_j}}")
            self.place(eq, "B3")
            self.play(Write(eq))
        with self.beat(1):
            ...
```

What the kit provides:

- `RHScene(Scene)` with the Theme 2 cream background and the frame safe margins.
- **Named anchors:** a grid over the picture area (the builder picks the size; Code2Video uses 6×6 A1-F6), `place(m, "B3",
  scale=...)` and `place_in(m, "A1", "C4")`, which really fits the object to the area (Code2Video's `place_in_area` only
  moved it). `next_to`, `arrange` and placement relative to another object stay allowed.
- **Timing:** `with self.beat(i):` starts beat i at its planned time, measures what the block used, raises if it used more
  than the beat's length plus a small tolerance, and pads with `wait` up to the exact length. Beat lengths come from a
  manifest the render service writes, never from the model.
- **Colours:** named colours generated at image build from `packages/web/src/tutor-diagrams/theme/palette.js` (cream
  ground, ink, the eight series fills and inks). The model never writes hex values (owner rule, 2026-11-17).
- **Text helpers:** `title()`, `label()`, `formula()` with fixed sizes (TheoremExplainAgent: titles 28, labels and
  formulas 24, longer text split over lines) and a word limit on on-screen text.
- **Captions:** each beat's narration line drawn by the kit in a caption band at the bottom, on by default for
  accessibility (5.10 lists this as a call the owner can reverse).

### 5.4 Static check (in the container, before any render)

Port of Math-To-Manim's Astra allowlist (`src/astra/rendering.py:18-39`), extended for the kit:

- `ast.parse` and `compile`.
- Imports only `rh_kit`, `manim`, `numpy`, `math`.
- No dunder attribute access; no calls to `open`, `eval`, `exec`, `compile`, `__import__`, `getattr`, `setattr`,
  `globals`, `locals`, `vars`, `input`, `breakpoint`; no numpy file input/output (`load`, `save`, `fromfile`, `tofile`,
  `memmap`).
- Exactly one class `RHMotion(RHScene)` with `construct`.
- `self.beat(i)` used for every beat 0..n-1, once each, in order.
- No writes to `config`, no hex colour strings, no raw numeric coordinates passed to `move_to` or `shift`.

The output is a list of findings with line numbers; it goes verbatim into the Author repair.

### 5.5 Render service

The existing Motion render service already branches on the renderer (`motion/service/child.mjs:121`). Manim becomes one
more branch, in its own image:

- `Dockerfile.manim`: the service's Node runtime plus Python, a pinned Manim Community version (the builder pins the
  current stable release; the repos use 0.18.1 and 0.19.0), the LaTeX subset `packages/math-renderer/Dockerfile` installs,
  ffmpeg and the kit.
- The same lockdown as today: `motion-sandbox`, `sandbox-init`, `resource-control.mjs`. The child refuses to render when
  the boundary is missing (network reachable, root, service files visible), as `child.mjs` already does. TeX runs with
  shell escape off.
- A host-owned render entry, port of `src/astra/render_worker.py`: load the scene with `runpy`, then force width, height,
  frame rate, `renderer: cairo`, `disable_caching` and the output path through `tempconfig`, so the scene cannot change
  delivery settings.
- Per job: static check, still probe, render, delivery check, mux. Each step is timed and its log kept with the job.
- Fly config files modelled on `motion/service/fly.dev.toml` and `fly.prod.toml`: `performance` CPU, 2 CPUs, 4 GB,
  `auto_stop_machines = "stop"`, `min_machines_running = 0`. Dev app `rabbit-hole-manim-renderer-dev` (MVP1); production
  app `rabbit-hole-manim-renderer` (MVP2). If the dev app reuses the dev job store, it needs the same Fly volume as the
  Motion dev renderer.

### 5.6 Gemini for every Motion role

Today Motion calls Anthropic directly (`motion/orchestrator-main.mjs:28`, `apiCall`) and every role defaults to
`claude-opus-5-5` (`motion/model-config.js`).

- The control plane already sends Anthropic-shaped requests to Gemini's OpenAI-compatible endpoint (`ask.js` `geminiChat`,
  `toOpenAI`/`fromOpenAI`), but only for the chat model `gemini-3.5-flash-lite` at `medium` reasoning. Move that request
  and response mapping into a small module both `ask.js` and the orchestrator can import (the orchestrator deliberately
  does not import `ask.js`), taking the model id and the reasoning effort, and route `gemini-*` model ids to it.
- First check, with one small call, that Hydrogen at `high` handles the Director's tool or JSON-schema output through
  that endpoint. If it does not, write a native Gemini (`generateContent`) client instead. Never fall back to Claude.
- `ROLE_DEFAULTS` move to `gemini-4-hydrogen` with `high` reasoning for the Director, the Author and both reviewers. The
  MVP1 harness uses Hydrogen from day one; switching the existing Remotion and HyperFrames paths is part of MVP2.
- A `gemini-4-hydrogen` price row in `packages/control-plane/src/pricing-registry.js`, so the spend guard can admit and
  settle the calls (unknown prices fail closed today).

### 5.7 Timings (D8)

Motion already records seconds per stage (`motion/pipeline.mjs:76`, `out.timings[stage]`, plus `total`). Extend the
same record rather than adding a second one:

- **Pipeline stages:** router, director, storyboard, voice (per beat and total), author, static check, still probe,
  preview render, review, repair, final render, mux, delivery.
- **Inside a render job:** queue wait, container start, static check, probe, render, delivery check, mux, artifact upload.
- **Per model call:** stage, model, wall time, input, output and thinking tokens, cost.
- **Per voice call:** characters, wall time, cost.

Every run writes `timings.json` and prints one table (stage, seconds, share of total, tokens, cost). MVP2 keeps the same
data on the Motion job record. A small script compares the `timings.json` of several runs.

### 5.8 MVP1 delivery: a voiced video on a canvas

- A Node harness, `packages/learn-render/motion/manim/` (the builder names the files), runs stages 2 to 7 and 10 to 11
  for one request. It reads `GEMINI_API_KEY` and the ElevenLabs key by name from `small-deploy/.env` (never printed), and
  sends the render job to `rabbit-hole-manim-renderer-dev`.
- Output folder: `final.mp4`, `scene.py`, brief and storyboard JSON, the beat audio, `timings.json`, the model calls.
- The MP4 goes onto a canvas as the existing video file card (`packages/web/src/file-capabilities.js:36`, H.264/AAC
  plays in the browser). Today a video card reaches a canvas only through the browser's drop route. The harness therefore
  creates a **new** canvas for the proof on the owner's local app and adds the card there through the existing upload
  route (`/api/learn/files`) and board save (`learn-boards.js` PUT). It never writes to an existing board, so it cannot
  overwrite one the owner has open. If those routes refuse a scripted card, the harness hands over the MP4 and the canvas
  link and the owner drops the file. No code change in `packages/web`. The owner receives the canvas URL.
- No review and no billing in MVP1 (they come with MVP2). ElevenLabs and Gemini are called directly by the harness
  without the spend guard; every call's cost is still recorded in `timings.json`. The one Author repair is in, so that a
  broken first version can still produce a video.

### 5.9 MVP2: inside `/motion`

Rewritten 2026-12-03 after MVP1, with D10 (no proposal card) and MVP1's measured timings. The Manim style does not go
through the Motion orchestrator: it is its own durable job, built on the `/whiteboard` job's shape, so Motion's measured
renderer, its readiness evidence and its route budget stay untouched.

- **Router:** superseded by the owner's later decision (2026-12-03, "we no longer have ANY approval card.. we create
  card directly"): **every** `/motion` is this job, whatever its wording; D6's split is retired for new requests.
  `control-plane/src/motion-style.js` `motionStyle(text)` still removes a style phrase ("manim", "3blue1brown", "3b1b",
  with "in (a/the)" before and "style(d)" after) from the request (`web/src/learn-slash.js`). Plain words Chat's router
  reads as a video run the `/motion` line directly (`web/src/generation-proposal-chat.js` `routeOutcome`), and Ctrl+K
  hands its `/motion` line to Chat (`web/src/inline-ai-session.js`, notice "Making the explainer video on the canvas.").
  The selected card's words go with the request as `context` and reach the plan prompt. The server's Motion proposal
  machinery is unchanged, so saved proposal cards still open and generate.
- **Job:** `control-plane/src/manim-job.js`, Durable Object `ManimJobs`, one per canvas, on the shape of
  `whiteboard-job.js` (request fence per card, locked mutations, alarm-driven stages, call ledger with leases, refund by
  action key). Stages: `queued`, `planning`, `narrating`, `revising` (one storyline revision when the narration is too
  long, then narrating again), `authoring`, `rendering`, `repairing` (one Author repair for a failure the scene caused,
  then rendering again), `ready` or `failed`. Every stage's wall time is recorded (D8) and returned in the result's
  `timings`.
- **Voice and scene together** (owner 2026-12-03, to shorten the wait). In `narrating` every beat is voiced at once (at
  most 4 narrator calls together, each MP3 checkpointed to R2 and measured) while the scene is written for beat lengths
  estimated from the words (`plan.mjs` `estimateSeconds`, 4 words a second, the fast end of the measured narrator). The
  render gives each beat the longer of its estimate and its measured narration plus the pad, so the scene always fits and
  only a beat spoken faster than estimated gains a short pause; each caption still ends with its narration. A revision
  discards the scene and it is written again (the Author ceiling is 3: scene, scene after a revision, one repair). A
  plan whose estimate is already too long is voiced first and its scene written after, in `authoring`, for the measured
  lengths. The card shows Voice while any narration runs and Code once only the scene is left. Calls in flight are a
  list, one lease per call; a restart with calls in flight fails the job once every lease has expired.
- **Too long before the voice** (owner 2026-12-08). A 60 s ask was planned at 195 words, ran past the 60 s limit once
  recorded and was rewritten after its voice and scene were paid for. The planner's and the revision's word budget is now
  at most 0.88 of the length limit (`plan.mjs` `lengthLimit`) at 3.4 words a second, what a slow narrator (3.2) with the
  0.3 s pause per beat still speaks within it: 179 words for 60 s, 91 for the 30 s upper bound with no length asked;
  other lengths keep `seconds x 3.4`. Before any voice, `narrating` estimates the plan at 3.4 words a second; past the
  limit, it goes to its one revision with nothing voiced or written.
- **Renderer woken at planning** (owner 2026-12-08). The renderer machine stops when idle (Fly `auto_stop`); started by
  the render's own request it took 37 s (image pulled again) and the request failed into two 30 s retries, 73 s before
  the render began. `planning` sends one short `GET /health` (`wakeRenderer`, no auth, 3 s timeout, never fails the job)
  beside the plan call, so the machine starts while the plan, voice and scene are made. It then idles until the render
  (about a minute, well under a cent at the performance-2x price).
- **Routes:** `control-plane/src/manim-routes.js`, owner-only, mounted in `web/dev-worker.js` (the production app Worker
  reuses it). `GET /api/learn/manim/jobs` answers `{ available }`; the rest answers 404 unless `MANIM_ENABLED` is
  `true`. `POST /api/learn/manim/jobs` `{ boardId, requestId, cardId, prompt, context?, threadId? }` answers 202 `{ job }`;
  `GET /api/learn/manim/jobs/<id>?board=` polls; `GET /api/learn/manim/assets` serves the MP4, poster and captions
  through `whiteboard-assets.js` `assetsRoute` (its binding and artifact id are parameters now). `MANIM_EXECUTION_KILL`
  stops new dispatch.
- **Renderer:** the Fly app's `/manim/*` routes (`learn-render/motion/service/manim-routes.mjs`), mounted through the
  whiteboard seam (`whiteboard-routes.mjs`, `whiteboard/render.mjs`) so Motion's hashed renderer files stay byte-identical
  to main. The Worker reads `MANIM_RENDERER_URL` and the bearer `MANIM_RENDERER_TOKEN`.
- **Card (D10):** no proposal card. `/motion` places a pending card at once; its progress bar is
  `StageProgress` with the steps Plan, Voice, Code, Render (the job's `step`, and `correcting` during a repair or
  revision). When the job is ready the same card becomes the existing whiteboard video card (`WhiteboardVideoCard`, block
  `whiteboardVideo` with `style: 'manim'`), with captions. A failure shows its one-line reason on the card.
- **Billing and spend:** every Gemini call is admitted on its own by `spendTransport` (provider `google`, category
  `motion`, `max_tokens` bounding it: plan 8192, scene 32768) and settled from its usage at the registry's Hydrogen
  rates; every narrator call goes through the narrator's own transport; all under the job's action key. A failed job is
  refunded by key; a ready video is charged. The render is platform-funded, as the whiteboard's. No new price numbers.
- **Not in MVP2's first slice:** the review stage (5.1 steps 8 and 9), moving the existing Remotion and HyperFrames roles
  to Hydrogen (D2, needs paid re-validation of their readiness evidence), and a render idempotency key (an eviction
  between the render POST and saving its id renders once more, platform-funded).
- **Configuration:** done 2026-12-03 (owner production GO): `MANIM_JOBS` and `manim-jobs-1` last on the app Worker and dev, `MANIM_ENABLED` true in both (production in its own revertable commit), production renderer `rabbit-hole-manim-renderer` (`fly.manim.toml`). Before that, the local stack config (`scripts/ci/config/integ-local.jsonc`) bound `MANIM_JOBS`. The dev and
  production configs get the binding, its migration tag and the variables together in the production step, because the
  config tests hold dev and production to the same Durable Object list.
- **Production:** the production Fly app `rabbit-hole-manim-renderer`, its secrets, the `MANIM_JOBS` binding and
  migration, and `MANIM_ENABLED`, each with the owner's GO.

### 5.10 Calls made in this design (not owner decisions; the owner can reverse them)

- The router uses rules only, no model call: the default is safe (D6), so a model adds cost and latency for little gain.
- Render silent, then mux audio with ffmpeg, instead of Manim's `add_sound` (no pydub dependency; the duration check is
  exact).
- Burned-in captions in a bottom band, on by default.
- No reviewers in MVP1.
- Final render at 1080p and 30 fps.
- Light theme: Theme 2 cream background, not the black background of all three Manim repos.

## 6. What is borrowed, from where

All four repos are MIT licensed. Ported code keeps its copyright notice in a third-party notice file next to it.

| From | What | Not taken |
|---|---|---|
| Code2Video (`showlab/Code2Video`) | Named grid anchors and the locked base class (`prompts/base_class.py`, `src/utils.py:91-128`); stage 3 prompt rules (`prompts/stage3.py`); the critic's answer shape for MVP2 (`prompts/stage4.py`); error-scoped repair (`src/scope_refine.py`), using the traceback frame of the scene file. | Retry budgets, outline and storyboard stages, icon downloads, its model client. |
| TheoremExplainAgent (`TIGER-AI-Lab/TheoremExplainAgent`) | The per-block voice timing idea, rewritten as `beat(i)`; layout and text rules (0.5 safe margin, 0.3 spacing, MathTex only for maths, Polygon instead of Triangle); the fix-error prompt shape; `prompt_best_practices`. | `src/utils/kokoro_voiceover.py` (header says "All rights reserved"), manim-voiceover, RAG, long-lecture planning. |
| Math-To-Manim (`HarleyCoops/Math-To-Manim`) | Host-owned render entry (`src/astra/render_worker.py`); allowlist check (`src/astra/rendering.py:18-39`); still probe; beat timeline rule (`src/mythos/motion/contracts.py:264-287`); charter rules ("headlines come before notation", "every formula has a plain-language caption"). | The six-stage chain, Jev, the Codex bridge, renders without a timeout. |
| gitdiagram (`ahmedkhaleel2004/gitdiagram`) | No coordinates from the model; every visual cue tied to a word of its beat's narration; story written before visuals. | Everything else for now. Its JSON-to-Mermaid compiler and its walkthrough-video pipeline are candidates for `/diagram` and a later `/motion` style, outside this work. |

## 7. Costs and approvals

| Item | Cost basis | Approval |
|---|---|---|
| `rabbit-hole-manim-renderer-dev` (MVP1) | Fly performance 2 CPUs, 4 GB, billed while running, stops when idle; plus a volume if the dev job store is reused. Exact price read from Fly before creating. | GO to create |
| `rabbit-hole-manim-renderer` (MVP2) | Same size. | GO to create |
| Hydrogen calls per video | Judgment, to be replaced by the first measured run: about US$0.50 for the Director, storyboard, Author and one repair at high reasoning. | GO before the first paid run |
| ElevenLabs per video | 5 to 30 s of narration, a few hundred characters; priced by `narrationMicros`. | Same GO |
| Real-model runs while building | Each run is reported with its measured cost. | Per batch |

## 8. Verification

- **Unit, no network:** router rules; voice timing arithmetic (pads, 5 to 30 s bounds); the timings record and the
  comparison script; the Gemini adapter (request shape, model id, reasoning effort, usage mapping) with test doubles. The
  static check gets Python tests run in the image build: allowed scene, each banned construct, wrong beat order.
- **Container:** a fixture scene (no model call) renders through static check, probe, render, delivery check and mux on
  the dev app; the MP4 duration equals the beat total within 0.1 s and has an audio stream.
- **MVP1 acceptance:** one real request end to end, with the owner's GO for the paid run; the owner watches the voiced
  video on a canvas; `timings.json` is reported with the stage table.
- **MVP2 acceptance:** on a preview, a Manim request through `/motion` (router choice visible on the card) and a request
  with no style, which still uses the current animated pipeline.
- Claude runs no browser checks (CLAUDE.md, owner 2026-10-21); the owner checks the canvas.

## 9. Left to the builder

File and function names; grid size and anchor names; pad length and timing tolerance; font sizes beyond the ones given;
the exact router word list; the Manim version pin; probe resolution; whether the Manim image extends the existing service
image or starts from Debian; the job manifest format; which app hosts the MVP1 canvas.

## 10. Risks

- Gemini through the OpenAI-compatible endpoint: tool use or JSON-schema output with Hydrogen at `high` is unverified.
  Check it with one small call before building on it.
- Render time for a 30 s video at 1080p is unknown. The timings will show it; the probe and the low-resolution preview
  exist to keep failures cheap.
- High reasoning everywhere may cost more for no gain: gitdiagram measured `low` beating `medium` on narrow tasks (faster,
  fewer repairs). The timings and cost per call make that visible.
- LaTeX inside the sandbox: the probe catches failures, and only the LaTeX packages from `math-renderer` are installed.
