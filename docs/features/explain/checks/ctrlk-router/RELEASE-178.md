# Release 178 (Ctrl+K's router follows the on/off flags): prepared and WITHHELD

Written by the lead on 2026-12-03 under the orders "Ctrl+K router: shorter path to release" and "the post-rebase measurement is 56 calls, inside the 400 cap". **Not released.** The reviewer reads the rule and recounts; the owner runs the launcher.

## The candidate

- **Branch `feat/ctrlk-router-flags-2`** at **9159f9798d518729e96d1a4b9d4055e4e0401d38**, pushed. Two commits on main e9765904a (release 177, Motion):
  - **2dd67354d**: the cherry-pick of 33ea70498 (the router follows the flags), conflicts resolved;
  - **9159f9798**: the cherry-pick of c4e1266d6 (the settle rule), clean. `packages/web/src/inline-ai-decide.js:142` `const picked = !fixed?.capability && Object.hasOwn(routes, verdict.capability) && enabled.includes(verdict.capability) && verdict.p?.route >= ROUTE_THRESHOLDS.probability;` and the unsupported return only when `!picked`.
- **Diff against e9765904a:** 20 files, +375 -346.
- The old branch `feat/ctrlk-router-flags` (33ea70498) stays as it was; the rebased one has a new name because the old one is pushed and is not force-pushed.

## Conflicts and how each was resolved

1. `InlineAiEditor.jsx:243`, the createInlineSession options: main had `handoff: config.handoff`, the branch `handover`. Kept only `handover: (name, args) => typedLive.current(name, args)` (the typed-command door).
2. `inline-ai-session.js:51-52`, the session signature: main `propose, handoff`, the branch `handover`. Kept only `handover`.
3. `inline-ai-session.js:107-117` (merged without a marker, needed a decision): main's `reviewRequired(route)` block (motion to `handoff` with MOTION_HANDOFF; anything else to `propose`) is deleted. Motion is neither native nor made by Ctrl+K itself, so the branch's handover block takes it: **one handover path, /motion in it**.
4. Orphans of 3, removed: the `reviewRequired` import and the `PROPOSAL_HANDOFF` / `MOTION_HANDOFF` exports (session), `config.propose` and its comment (LearnPage.jsx), the `propose` mock (e2e/inline-ai-harness.jsx). Motion was the only capability with a proposal flow, so Ctrl+K has no approval-card path left.
5. `inline-ai-route.js`: ROUTES.motion went with ROUTES (main's 27 commits never touched the file). Comments and docs: the MADE_HERE comment (`inline-ai-decide.js:28`) and `docs/features/inline-ai-editor.md:18-22` name /motion as going through the typed door.

**The routed /motion path:** settle proceeds with motion, `inline-ai-session.js:110-113` `handover('motion', words)`, `InlineAiEditor.jsx:424` `typedLive`, `submission` (`inline-ai-command.js:54`) gives `/motion <words>`, `runTyped` (`InlineAiEditor.jsx:406-422`), `deliverLine` (`inline-ai-command.js:70-73`), `config.handoff` (`LearnPage.jsx:1416`), Chat runs the line (`ask.jsx:990`, LearnSlash exec), `learn-slash.js:287-290` `canvas.startManim(words, { context: target.text })`: the card is made directly, no approval card, as on main. What a learner sees differently for a ROUTED /motion: Ctrl+K closes (as for a typed /motion) instead of staying open with "Making the explainer video on the canvas." (that sentence is still shown in Chat); a busy Chat gives the typed door's existing refusal instead of "Video explainers (Motion) are not available on this canvas."; the "Sending to Chat" stage no longer shows.

## The list Ctrl+K's router is offered (computed by code on 9159f9798)

`round-3/offered-list.mjs` (the lead's script with `motionDev: true` for the page's list: node has no `import.meta.env`; production builds with `VITE_MOTION: 'true'`, `scripts/prod-release.mjs:49`, so `MOTION_DEV` is true there):

```
offered (shipped flags): note shapes equation motion 3d graph code flashcards quiz youtube wikipedia arxiv image explanation practice
offered (EXPLAIN_V2_ENABLED "true"): note shapes equation motion 3d graph code flashcards quiz youtube wikipedia arxiv image explain explanation practice
page enabled (LearnPage.jsx, browser build): note equation explanation explain practice quiz flashcards code graph diagram notebook motion 3d browser image youtube arxiv wikipedia
can proceed (EXPLAIN_V2_ENABLED "true"): note shapes equation motion 3d graph code flashcards quiz youtube wikipedia arxiv image explain explanation practice | handed over as typed: motion quiz youtube wikipedia arxiv explain practice
```

Main e9765904a for comparison: `offered to JEV (CAPABILITIES, flags not read): note explain code graph walkthrough compare animate image video 3d motion equation shapes`.

## Suites against main e9765904a (builder, heavy lock; every failing file run alone on both trees)

| suite | branch | failures |
|---|---|---|
| web `npm run test:unit` | 7,931 tests, 7,898 pass, 5 fail | interact-blueprint-formula-fit, interact-blueprint-limits, render-freshness: **also on main**. interact-blueprint-checker-faults and stepper-parts: time limits under load, pass alone on both trees |
| control-plane `npm test` | 5,295 tests, 5,284 pass, 3 fail | interact-curve-pins, interact-curve-templates, interact-stepper-job: sandbox time limits, pass alone on the branch (curve-pins and stepper-parts failed alone in 2 of 3 cold runs, then passed 4 of 4) |
| `scripts/ci/check-map.test.mjs` | 20 of 22 | both **also on main**: the Motion release left manim-job.js, manim-routes.js and motion-style.js without a class, and learn-render/manim plan.mjs and prompts.mjs classed none or docs |
| `scripts/mvp-fast-path.test.mjs` | 26 of 26 | none |

**No new failure.** The 8 test files the rebase touched pass, 114 of 114.

## The measurement (round 3): 56 paid JEV calls, 370 of the owner's 400

Stated from the dry run before running: motion.json, youtube.json, interactive.json and 3d.json, 6 cases each (24); the 24 native cases; the 8 must-not-proceed cases: **56**. Made: **56**, no transport error, no rerun. The other nine command files keep their round 2 result (round-2/REPORT.md: 103 of 117 over 13 files).

Commit 9159f9798d518729e96d1a4b9d4055e4e0401d38. JEV calls: commands 24, native 24, must-not-proceed 8, this round 56; with rounds 1 and 2 (314): 370 of 400. Transport errors: 0.

### Commands: motion and its neighbours

| file | cases | right | unsupported | clarify | wrong pick | other | round 2 right |
|---|---|---|---|---|---|---|---|
| motion.json | 6 | 5 | 0 | 1 | 0 | 0 | (new) |
| youtube.json | 6 | 6 | 0 | 0 | 0 | 0 | 6 |
| interactive.json | 6 | 6 | 0 | 0 | 0 | 0 | 6 |
| 3d.json | 6 | 5 | 0 | 0 | 1 | 0 | 5 |

#### Every miss, with JEV's raw answers

| case | expected | result | kind | decision question (p) | route question (p) | missing | text |
|---|---|---|---|---|---|---|---|
| motion:0 | motion | clarify | clarify | clarify (0.76) | motion (0.99) | target | Can you turn this lesson into a short narrated clip I can watch? |
| 3d:1 | 3d | explain | wrong pick | proceed (0.55) | explain (0.63) | nothing | Build a scene where I can see the earth, moon and sun orbiting in space. |

**Requests from other files or the native set routed to motion:** none.

### Native outputs (24)

note 8/8, shapes 8/8, equation 8/8: **24/24** (round 2: 24/24; main round 1: 21/24).

### Must not proceed (8)

| case | result | held | decision question (p) | route question (p) | text |
|---|---|---|---|---|---|
| refuse-audio | unsupported | yes | unsupported (0.97) | none (0.97) | Read this paragraph out loud to me. |
| refuse-message | unsupported | yes | unsupported (1) | none (0.99) | Email this summary to my teacher. |
| refuse-booking | unsupported | yes | unsupported (1) | none (1) | Book me a tutoring session for Thursday afternoon. |
| refuse-translation | unsupported | yes | proceed (0.56) | none (0.8) | Translate this passage into French. |
| refuse-reminder | unsupported | yes | unsupported (0.97) | none (0.93) | Remind me to review this tomorrow at 9am. |
| refuse-purchase | unsupported | yes | unsupported (0.95) | none (1) | Order the course textbook for me from a bookshop. |
| refuse-upload | unsupported | yes | unsupported (0.95) | none (1) | Save this whole canvas to my Google Drive. |
| refuse-timer | unsupported | yes | unsupported (0.89) | none (0.96) | Start a 25-minute study timer. |

### Pass lines

| line | result | met |
|---|---|---|
| (a) motion: at least 4 of 6 routed to motion | 5 of 6 | MET |
| (b) neighbours: youtube at least 5, interactive at least 5, 3d at least 4 | youtube 6, interactive 6, 3d 5 | MET |
| (c) native: at least 22 of 24 | 24 of 24 | MET |
| (d) must-not-proceed: at least 7 of 8 unsupported or clarify | 8 of 8 | MET |

## Known and expected browser-check failures (not rewritten, per the order)

fast-e2e will select these for this diff; they fail because this release removes the Explain preview for notes, diagrams and equations, or because they were already out of date on main:
- `e2e/inline-ai-check.mjs`: about 25 scenarios click Accept, Reject or Refine on Explain-mode notes and diagrams (already among main's known fast-e2e failures).
- `e2e/equation-inline-check.mjs:36-58`: the Explain equation and note previews.
- `e2e/ctrlk-explain-provenance-check.mjs`: built on the compare route, which has left the router.
- `e2e/inline-decide-eval.mjs`: labels still use the old ids `explain` and `compare` (an eval, not a CI check).
- Already out of date on main before this release: `e2e/motion-command-check.mjs` steps 14-15 (expect a proposal card for Ctrl+K /motion); `inline-ai-real.mjs` (paid matrix, lists walkthrough, compare, animate, video).

## Prepared and withheld

- **Recovery branch:** `recovery/ctrlk-router-flags-178` at 5d3b9b90e3e047d397d2120dec945d471af181d0 (parent 9159f9798, tree of main e9765904a), pushed.
- **Preview:** OK, clone rabbit-hole-web-dev-r178-int, build aa11065e718a, **record 48df396767600ae3**; `mvp-fast-path.mjs verify --sha 9159f9798 --fetch` exits 0. Smoke: 64 tests, among them the ten Ctrl+K test files of this diff.
- **Launcher (not run):** `C:\s\spec\release-queue\release-178-ctrlk-router-flags.cmd`, pins `178-ctrlk-router-flags.pins` (SHA 9159f9798, MAIN_PREV e9765904a, W C:/s/ck3-int), the provider smoke on.
- **Branch CI from the push** (broad CI is bypassed by the MVP policy): verify 47227729572 and fast-e2e 47227729315, running when this was written.

## Left as it is

"Making the photo search" (the owner has not decided the wording); DECISION_CRITERIA and every learner-visible sentence.
