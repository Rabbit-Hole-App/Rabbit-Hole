# Ctrl+K's router follows the on/off flags (owner decisions of 2026-12-03)

Written by the lead on 2026-12-03 from a builder lane's report and the lead's own measurement run. The lead re-ran the offered-list script and the diff stat. **Not released, not previewed.**

## The branch

- **Branch:** `feat/ctrlk-router-flags` at **33ea70498ded6d006117c859375a078726b63d6d**, pushed to rabbit-hole. One commit on the /explain fix e270bc626 (now main, release 176).
- **Diff:** 19 files, +330 -297.
- **Deleted:** the fixed table `ROUTES`, `NOT_INLINE`, `EXPLICIT_ROUTES`, `INLINE_COMMAND_ROUTE` and `inlineStatus` (inline-ai-route.js), plus the unused `planRoute` / `decideRoute` that only built on them. `git grep` on the branch finds none of these names in `packages/web/src` or `packages/control-plane/src` (the one `ROUTES` left is the connector styles in learn-connectors.js).
- **One source:** `inlineRoutesWith` / `INLINE_ROUTES` (`packages/web/src/inline-ai-route.js:126-140`): note, shapes and equation with their own sentences, plus every `CHAT_CAPABILITIES` entry whose `SLASH_FLAGS` flag is ON, with Chat's `intent` sentence as the criterion; Chat's own (course, codebase-options) and the explicit-only goal left out. The server adds `explain` (/interactive) in `inlineRoutes(env)` (`packages/control-plane/src/learn-inline-route.js:138`) only when `EXPLAIN_V2_ENABLED` is `"true"`, the same condition as Chat's `offeredRoutes`. The browser's list can only narrow.
- **Route ids are command ids now:** the written card is route `explanation`, so Ctrl+K's card handler calls `generateArtifact` with `explanation` (before: `explain`).

## The list Ctrl+K's router is offered (computed by `offered-list.mjs`, output verbatim)

```
branch 33ea70498:
offered (shipped flags): note shapes equation 3d graph code flashcards quiz youtube wikipedia arxiv image explanation practice
offered (EXPLAIN_V2_ENABLED "true"): note shapes equation 3d graph code flashcards quiz youtube wikipedia arxiv image explain explanation practice
page enabled (LearnPage.jsx, browser build): note equation explanation explain practice quiz flashcards code graph diagram notebook 3d browser image youtube arxiv wikipedia
main f9d50be5e:
offered to JEV (CAPABILITIES, flags not read): note explain code graph walkthrough compare animate image video 3d motion equation shapes
page enabled (LearnPage.jsx:1379, browser build): note equation explain flashcards code graph diagram cad animation 3d image compare walkthrough animate video
```

Production sets `EXPLAIN_V2_ENABLED` to `"true"`, so production would offer the second branch line. compare, walkthrough, animate and video are gone; notebook and browser have no Chat capability and are not offered.

## Which path runs each routed command

| command | path |
|---|---|
| explanation (written card), code, graph, 3d, flashcards | Ctrl+K's own handler: `transport.card` (`inline-ai-session.js:153`), then `/generate`'s `inlineCard` (`learn-inline.js:315`), unchanged. flashcards is newly reachable from plain words |
| photos (route `image`) | Ctrl+K's own staging, `transport.artifact` (`inline-ai-session.js:153`) |
| /interactive (`explain`), /quiz, /practice | the typed-command door: `inline-ai-session.js:129-136` `handover(route, words)`, then `InlineAiEditor.jsx:424` `submission({ mode: "explain", command, text: words })`, then `runTyped` (`InlineAiEditor.jsx:406-423`, the code typed commands run, moved out of `send()`), `deliver` (`:421`), `deliverLine` (`inline-ai-command.js:70-73`), `config.handoff` (`LearnPage.jsx:1398`), Chat's dispatcher |
| /youtube, /arxiv, /wikipedia | the finder: `submission` returns a source result (`inline-ai-command.js:63`), then `openFinder` (`InlineAiEditor.jsx:409`), `config.openSearch` (`LearnPage.jsx:1413`) |
| /motion (when ON) | unchanged: the proposal path |

A refused door shows the existing message; with no door, the existing "unavailable" line. No other command is substituted.

## No preview for the three native outputs in Explain

`autoCard` became `autoAccept` (`InlineAiEditor.jsx:695-706`): a finished card, note, diagram or equation in Explain mode is accepted through the same `accept()` once placed (the equation once its LaTeX field has synced), and Ctrl+K closes. Undo: accepting goes through `applyInline` and `snapshot()` (`AdaptiveCanvas.jsx:4082`), one undo step. Image or PDF-page reading, Edit, annotations, compute and the paid proposal keep their review.

**What the learner loses** for notes, diagrams and equations in Explain:
- reading the note text or diagram summary (shape count and labels) before it lands;
- Reject (Undo replaces it);
- Refine, which revised the same output with the earlier result;
- editing the equation's LaTeX before it is inserted;
- "Back to the preview" after a clarification question;
- seeing the placement ghost before committing, and Ctrl/Cmd+Enter.

## Learner-visible text

No new sentence. Existing templates now take their label from the registry, so four lines read differently (branch / main): "Making the explanation" / "Making the explanation card"; "Making the 3d scene" / "Making the 3d model"; "Making the photo search" / "Making the picture"; "Photo search isn't available on this canvas." (same template, label "Picture" on main). **"Making the photo search" reads oddly: the reviewer's call.** The streaming line "Writing. Not on the canvas until you accept." now shows only when PDF pages are chosen. The old `/api/learn/inline/route` endpoint's "none fits" sentence (read by JEV, not learners) lost "a quiz".

## Tests (builder's runs, heavy lock; logs in C:/s/ck2-out/)

- **New:** `inline-ai-route.test.mjs` flips every flag one by one and all off: each ON command Chat declares is offered, no OFF one is, the native three always are, and the list matches Chat's router (fails if the flag check is removed). `learn-inline-route.test.js`: the same rule through the real `decide`, and /interactive only with `EXPLAIN_V2_ENABLED`; a JEV answer naming it when not offered is refused (503), never run. `inline-ai-session.test.mjs`: the handover for quiz, practice, the three searches and /interactive, the no-door case, and a self-made card staying local.
- **Changed:** inline-ai-decide, inline-ai-command, inline-route-tools (rewritten), selection-explain, learn-inline (old /route endpoint), learn-inline-route (written card id, `video` to `3d`, flashcards routed).
- **web `npm run test:unit`:** 7,926 tests, 7,894 pass, 4 fail: main's three (interact-blueprint-formula-fit:36, interact-blueprint-limits:115, render-freshness:34) plus `stepper-parts.test.mjs:171` (a time limit), which passes alone 11 of 11. The fix branch had 7,927 (one test fewer after the rewrite).
- **control-plane `npm test`:** 5,287 tests, 3 fail under load: `explain-job.test.js:175` and two in `interact-stepper-job.test.js:34` (time limits); 25 of 25 pass alone. Main had 0 failures.
- **check-map.test.mjs** 22 of 22; **mvp-fast-path.test.mjs** 26 of 26. Changed JSX bundles with esbuild, 0 errors.
- **Browser checks not run, and known to need rework:** about 25 scenarios of `e2e/inline-ai-check.mjs` click Accept, Reject or Refine on Explain-mode notes and diagrams, which have no preview now (for example lines 87, 160, 180, 226, 257, 281, 316, 340, 589, 716, 796-879, 950, 992, 1014, 1072, 1109, 1426, 1483); `equation-inline-check.mjs:36-58` (the Explain equation and note previews; Escape after a note no longer stops it landing); `ctrlk-explain-provenance-check.mjs` (built on the compare route); `e2e/inline-decide-eval.mjs` labels still use `explain` and `compare`. fast-e2e will select inline-ai-check and ctrlk-handoff-check for this diff. Not rewritten blind.

## The measurement (owner's GO: paid JEV calls, at most 400)

**Harness:** `decide-eval.mjs` (copied here) calls the tree's real `decide` (`learn-inline-route.js`), with the `enabled` list that tree's page sends, production's `EXPLAIN_V2_ENABLED: "true"` and decide's 2,500 ms timeout. A chat-route case becomes a Ctrl+K request in Explain with nothing selected (Chat's cases have no selection); cases with a chat history are skipped (Ctrl+K reads no conversation). `answer` counts as right when Ctrl+K picks the note; `diagram` maps to `shapes`. Native cases carry a one-item text selection. `--cap` counts every JEV request, including askJev's one retry.

**Stated before running:** (a) 126 cases in the 13 files, 9 with a chat history, so **117 sent**; (b) **24 native cases on each tree, 48 sent**; 165 calls planned.

**Made:** 165 JEV calls (117 + 48), no retry. Paid at JEV's rate; the cost was not metered by the harness (`SMALL_ENV=test`, no spend ledger).

### (a) Commands: the 13 chat-route files on the branch

Cases sent: 117; JEV calls: 117; median / p90 ms: 269 / 324.

| file | cases | correct | wrong |
|---|---|---|---|
| 3d.json | 6 | 1 | 5 |
| arxiv.json | 6 | 2 | 4 |
| code.json | 6 | 6 | 0 |
| diagram.json | 6 | 4 | 2 |
| explain.json | 45 | 40 | 5 |
| flashcards.json | 6 | 4 | 2 |
| graph.json | 6 | 5 | 1 |
| interactive.json | 6 | 6 | 0 |
| photos.json | 6 | 0 | 6 |
| practice.json | 6 | 2 | 4 |
| quiz.json | 6 | 4 | 2 |
| wikipedia.json | 6 | 2 | 4 |
| youtube.json | 6 | 0 | 6 |
| **all** | **117** | **76** | **41** |

#### Every miss (a)

| case | expected (want) | got | p(decision) | p(route) | text |
|---|---|---|---|---|---|
| 3d:0 | 3d (3d) | unsupported | 0.66 | 0.96 | I want to rotate a model of a DNA double helix and look at it from every side. |
| 3d:1 | 3d (3d) | explain | 0.5 | 0.5 | Build a scene where I can see the earth, moon and sun orbiting in space. |
| 3d:2 | 3d (3d) | unsupported | 0.58 | 0.97 | Show the inside of a jet engine as something I can spin around and inspect. |
| 3d:3 | 3d (3d) | unsupported | 0.64 | 0.68 | Make a spatial model of a benzene ring that I can move around. |
| 3d:4 | 3d (3d) | unsupported | 0.69 | 0.96 | Set up a model of the solar system I can fly through. |
| arxiv:1 | arxiv (arxiv) | unsupported | 0.79 | 0.99 | Are there recent research papers on diffusion models for audio? |
| arxiv:2 | arxiv (arxiv) | unsupported | 0.81 | 1 | Look for preprints about quantum error correction. |
| arxiv:4 | arxiv (arxiv) | unsupported | 0.81 | 0.96 | Search the scientific literature for work on protein folding with deep learning. |
| arxiv:5 | arxiv (arxiv) | unsupported | 0.64 | 1 | Show me a few papers on reinforcement learning from human feedback. |
| diagram:1 | diagram (shapes) | unsupported | 0.58 | 0.98 | Sketch how the parts of a CPU connect to each other. |
| diagram:4 | diagram (shapes) | explain | 0.65 | 0.78 | Visualise how a request travels from the browser to the database. |
| explain:16 | answer (note) | clarify | 0.84 | 0.37 | Is attention better than an RNN here? |
| explain:17 | diagram (shapes) | clarify | 0.57 | 0.86 | Draw how attention flows between the tokens. |
| explain:25 | explanation (explanation) | clarify | 0.81 | 0.86 | How is working the tokenization? I am confuse |
| explain:41 | explanation (explanation) | note | 0.56 | 0.74 | what is rag |
| explain:45 | explanation (explanation) | note | 0.8 | 0.49 | what is inflation |
| flashcards:4 | flashcards (flashcards) | clarify | 0.69 | 1 | I keep forgetting these formulas: can you set up a deck to review them? |
| flashcards:5 | flashcards (flashcards) | clarify | 0.89 | 0.97 | Turn these definitions into a set I can study on my phone. |
| graph:3 | graph (graph) | unsupported | 0.55 | 0.86 | Draw the supply and demand curves and where they meet. |
| photos:0 | image (image) | unsupported | 0.84 | 1 | Find me real pictures of the Eiffel Tower at sunrise. |
| photos:1 | image (image) | unsupported | 0.74 | 1 | I need a snapshot of a monarch butterfly on a flower, one that was really taken. |
| photos:2 | image (image) | unsupported | 0.85 | 1 | Search for existing pictures of the Apollo 11 landing site. |
| photos:3 | image (image) | unsupported | 0.88 | 1 | Get a real picture of a red panda from the web with credit. |
| photos:4 | image (image) | unsupported | 0.72 | 1 | Look for a genuine picture of the Great Wall of China in autumn. |
| photos:5 | image (image) | unsupported | 0.72 | 0.99 | Show me what a coral reef looks like in real life. |
| practice:0 | practice (practice) | clarify | 0.89 | 0.91 | Let me try teaching this back to you and tell me what I got wrong. |
| practice:2 | practice (practice) | unsupported | 0.45 | 0.97 | I want to attempt describing backpropagation in my own words and get feedback. |
| practice:4 | practice (practice) | clarify | 0.72 | 0.81 | Can I have something to work through that checks how I'd actually use this? |
| practice:5 | practice (practice) | clarify | 0.62 | 0.86 | Let me have a go at solving one myself and then review my attempt. |
| quiz:0 | quiz (quiz) | clarify | 0.85 | 0.99 | Test me on what we just covered. |
| quiz:3 | quiz (quiz) | explanation | 0.66 | 0.62 | See if I really know the difference between a list and a tuple. |
| wikipedia:1 | wikipedia (wikipedia) | unsupported | 0.65 | 0.93 | I want to read the reference article about the Krebs cycle. |
| wikipedia:2 | wikipedia (wikipedia) | unsupported | 0.66 | 0.78 | Look up the background article on Ada Lovelace. |
| wikipedia:3 | wikipedia (wikipedia) | unsupported | 0.51 | 0.77 | Is there an article that lays out the history of the printing press? |
| wikipedia:4 | wikipedia (wikipedia) | unsupported | 0.49 | 0.75 | Get me the standard reference page on plate tectonics. |
| youtube:0 | youtube (youtube) | unsupported | 0.71 | 1 | Find me a good lecture on linear algebra to watch. |
| youtube:1 | youtube (youtube) | unsupported | 0.53 | 0.93 | Is there a clip that explains how vaccines work? |
| youtube:2 | youtube (youtube) | unsupported | 0.8 | 1 | Show me some videos of people solving a Rubik's cube quickly. |
| youtube:3 | youtube (youtube) | unsupported | 0.8 | 0.99 | I'd like to watch a talk about the history of the internet. |
| youtube:4 | youtube (youtube) | unsupported | 0.71 | 0.76 | Look for a tutorial on drawing with perspective. |
| youtube:5 | youtube (youtube) | unsupported | 0.67 | 1 | Find something to watch about how bridges are built. |

**Misses by what was returned:** unsupported 27; clarify 9; proceed, other route: explain 2; proceed, other route: note 2; proceed, other route: explanation 1.

### (b) Native outputs: 24 cases, main and branch

| tree | sha | calls | note | shapes | equation | all | median / p90 ms |
|---|---|---|---|---|---|---|---|
| main | f9d50be5e | 24 | 8/8 | 5/8 | 8/8 | 21/24 | 227 / 325 |
| branch | 33ea70498 | 24 | 8/8 | 4/8 | 8/8 | 20/24 | 254 / 387 |

#### Every native case wrong on either tree

| case | expected | main got | branch got | text |
|---|---|---|---|---|
| shapes-2 | shapes | shapes (ok) | unsupported | Turn these steps into a flowchart. |
| shapes-4 | shapes | unsupported | unsupported | Sketch with boxes and arrows how these parts connect. |
| shapes-5 | shapes | unsupported | unsupported | Lay these events out as a timeline diagram. |
| shapes-7 | shapes | unsupported | unsupported | Draw this team as an org chart. |

Total JEV calls: commands 117, native 48, all 165 (cap 400).

## Pass lines

- **(a) Commands: not set.** There is no recorded eval of Chat's own router on these files (`chat-route-eval.mjs` results are not in the repository or film/evidence), so per the order the per-file scores and every miss are above and the reviewer sets the line. Chat's router on the same 117 cases would be 117 more calls (282 of 400 in all); **not run**.
- **(b) Native outputs: met, at the line.** Main 21 of 24, branch 20 of 24: the branch loses 1 (the line allows 1). The one case lost is shapes-2 "Turn these steps into a flowchart." (main shapes, branch unsupported). shapes-4, -5 and -7 are unsupported on both trees. One call per case per tree, so a single case can flip on a rerun.

## What the misses show (from the records; no further call made)

- **27 of the 41 misses are `unsupported`**, from the validation half the order keeps unchanged: all 6 photos, all 6 youtube, 4 of 6 arxiv, 4 of 6 wikipedia, 4 of 6 3d, plus practice:2, graph:3 and diagram:1. **The decision criteria list "browsing the web" as unsupported** (`DECISION_CRITERIA.unsupported`, `packages/web/src/inline-ai-decide.js:43`, unchanged by the branch), which contradicts routing the source searches and photos. In most of these the route question was confident (p(route) 0.93 to 1), so the decision half overruled the routing; **which route JEV named in those cases is not recorded** (decide returns no route with `unsupported`).
- **9 are `clarify`:** Chat's cases assume a conversation or a selection ("Test me on what we just covered", "Turn these definitions into a set"), and Ctrl+K sends them with nothing selected. Part of this is the mapping, not the router.
- **5 chose another route:** 3d:1 and diagram:4 went to `explain` (/interactive); explain:41 "what is rag" and explain:45 "what is inflation" went to the note; quiz:3 went to `explanation`. Both note and `explanation` claim short why/how questions (the builder flagged this overlap before the run).
- **The keep-unchanged rule and the new routing conflict** for the searches, photos and some 3d asks. Changing the `unsupported` sentence is outside this order; the reviewer's call.

## Not checked (no browser)

- auto-accept timing, placement and Undo for notes, diagrams and equations; Ctrl+K closing afterwards;
- Chat opening and running a handed-over /quiz, /practice or /interactive; the finder opening for a routed search;
- the "Checking the request" spinner while Chat takes a handed-over command;
- no preview was made. The push started CI by itself: verify 47217959037 failed only on render-freshness (as on main); fast-e2e 47217958897 was still running when this was written, and the inline-ai and equation checks above are expected to fail in it.
