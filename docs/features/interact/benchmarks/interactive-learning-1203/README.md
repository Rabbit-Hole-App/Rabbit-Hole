# /interactive candidate 88f8486f4 on 8879 (2026-12-03)

Candidate: `feat/interactive-learning` at `88f8486f4` = Codex `0296c1165` + merge of main `e9765904a` (`f3cf82593`) + the
`breaks` list builder in `kind-limits.test.mjs`. 8879 ran it with production's `INTERACT_*` settings and a browser bundle
built with `VITE_INTERACT_BLUEPRINT_LIMITS=off`. Depth Deep, owner account. Task 3d523d7f-30b6-44e9-8ed6-8b6afb1fca0a.

| Run | Job | Result | Seconds | Cost (record) |
|---|---|---|---|---|
| what changes a pendulum swing, 1 | ej_c4abd751c8324be2afc5ecbd4d632e6b | ready | 125.1 | US$0.228 (Design 0.110, Build 0.118) |
| how does a decision tree works?, 1 | ej_b617fe3f86de472da3134b404ed178fe | failed at Build's plan check | 142.3 | US$0.307 (Design 0.226, Build 0.081) |

Decision tree failure: Design kept a `select` control (`splitFeature`). `planFromBlueprint` gives every input a quantity
with `formula: input.id`, and the plan check reads only `t`, number inputs and fixed values, so the plan is refused:
`scene.quantities.1.formula: quantity "splitFeature" formula: unknown name "splitFeature"`. Replayed offline on the
candidate and on main `e9765904a`: the same refusal on both (main also refuses `time.mode: none`). With no formula on the
non-number quantity, the saved answer passes the plan check (0 problems). No code was changed.

Files: each run's blueprint record (`*-record.json`, from the stack log's `interact_blueprint` event), the pendulum job
(`pendulum-run-1-job.json`, sealed manifest with `pointerControls`), whole-card shots taken with a 1440 x 2600 viewport
(at rest, playing, and scrubbed to 0.55 s), the failed run's page, and the release-173 card `ej_220063c8` opened on the
candidate and played.

## Run 2, decision tree, candidate 2e17fa6d5 (2026-12-08)

Candidate `feat/interactive-learning` at `2e17fa6d5`: the plan-line fix `ae35a511e` (only number inputs get a quantity), a
merge of Codex's follow-up `fdb833fd2`, a merge of main `9159f9798`, and the removal of the unused `breaks` list builder.
Same 8879 settings as run 1 (production's `INTERACT_*`, including `INTERACT_BLUEPRINT_LIMITS=off`), Depth Deep, owner account.

| Run | Job | Result | Seconds | Cost (record) |
|---|---|---|---|---|
| how does a decision tree works?, 2 | ej_53eff97ea270410aa889eac4ce2da920 | failed at rendering (`template_error`) | 163.3 (Design 103.0, Build 60.3) | US$0.411 (Design 0.270, Build 0.141) |

The plan check now passes (the run-1 fault is gone). Design's first answer failed check 8 (claims 2 and 3: `leafCount` and
`treeAccuracy` do not rise as `maxDepth` goes 1.25 to 1.5, 4 to 4 and 95.833 to 95.833); the one correction passed. Build
passed its own test (6 of 6 frames), no layout repair ran, and its teaching review was `revise_design` (the card went on to
rendering; it is no longer ended by the review).

Cause: the headless run at rendering refused every case with `quantities: too many quantities`. The Design answer's math
function has 37 outputs. `INTERACT_BLUEPRINT_LIMITS=off` lets Design use up to 48 (`FORM_LIMITS_OFF`), but the Program's
result `quantities` is capped at `CONTRACT_LIMITS.quantities` = 32 (`explain-program/contract.js:30`, `Quantities` at `:434`),
and the switch does not raise it. Build's frame test does not parse the result with `Quantities`, so it passed. Replayed
offline (no model call): the saved answer yields 37 quantity keys and `Quantities.safeParse` fails; run 1's answer had 27 and
parses. No code was changed after the failure. Production sets the same switch (`wrangler.rabbit-hole-prod.jsonc:132`), so
a Design answer with 33 to 48 outputs fails the same way there.

## Run 3, decision tree, candidate f1d3c1751 (2026-12-08): ready

Candidate `f1d3c1751` (code identical to the release commit `27e5d5ce0`, which only changes a test): the plan-line fix `ae35a511e`, Codex's follow-up `fdb833fd2` (merge), main `bd02337e9` (merge), the Program's quantity cut with Build's frame test counting them (`interact-blueprint-build.js` `quantityIdsOf`,
`interact-build-frames.js`; a redo of `f40006933`), and check 8 allowing level stretches (`interact-blueprint-check.js`, the Design prompt in `agents/interactive-blueprint/schema.js`). 8879 settings as before, Depth Deep, owner account.

| Run | Job | Result | Seconds | Cost (record) |
|---|---|---|---|---|
| how does a decision tree works?, 3 | ej_ab15dc081b354b22acdd09aeae567cf2 | ready | 150.2 (Plan 24.0, Design 63.8, Build 60.7) | US$0.335 (Plan 0.046, Design 0.157, Build 0.133), 9 credits |

- Controls ranked and kept: Root split x1 (required), Child split x2 (useful), Test point x1 (useful); all number inputs. Time mode: none (no playback). `pointerControls`: no draggable dot; the graph is interactive over the root split (range 1 to 9).
- Design needed no correction (every check passed on the first answer). Build passed its frame test 6 of 6 on the first answer; no layout repair ran.
- Evidence comparisons (check passed): root split 6 to 4, weighted Gini at the root decreases (0.317 to 0.267); child split 2.5 to 5, final Gini decreases (0.252 to 0.167); test point 2 to 6.5, leaf A share decreases (83.3 to 14.3).
- Build's teaching review: `revise_design`: "Instructions claim Final Gini reaches 0 and Accuracy 100% (isOptimalTree), but measured ranges are 0.16-0.48 and 60-90%. Also missing a queryY input and 2D boundary map to trace how splitY classifies a point." The card is delivered. Its first reason is wrong: the saved function gives Final Gini 0 and Accuracy 100% at root split 4 and child split 5 (the minimum over the whole grid is 0, at 4 and 4), as the card's instructions say.
- Offline replays before paying (no model call): attempt 2's saved answer (37 outputs) passes Build's test, the plan check, the seal and the host's parse of the Program's result (32 quantities reported, 5 cut); attempts 1 and 2 first Design answers pass all checks including check 8 with the level-stretch rule.
- Screenshots (whole card, 1440 x 2600 viewport): `decision-tree-run-3-card-opening.png`; each control alone at another setting (reset between): root split 2, child split 8, test point 2. `decision-tree-run-3-card-view.json` has the controls and the card text at every state.

Faults seen on the card (author's list, nothing changed):
1. The tree draws no data. The instructions speak of twenty labeled points, but no point is drawn, so a learner cannot see what a split separates (Build's review says the same: no 2D boundary map).
2. The tree's title reads "Root: x1 < splitX": a variable name in the learner's view.
3. The graph's y axis ticks are 0.53, 0.4, 0.2 and -0.05: uneven steps, a negative impurity on the axis, and the x axis crosses at -0.05.
4. Two unlabeled markers sit at the ends of the curves (a circle at x = 1, a square at x = 9). They do not move with any control and nothing says what they are.
5. The path arrow does not follow the tree: at child split 8 and test point 6.5 it starts at the root and ends in empty space between the left leaf and the right child, while the note says "Right-Bottom"; at the opening state no arrow is drawn although the note says "Right-Top".
6. The chips beside the readouts reuse the graph's colours: Accuracy has the Root Gini blue dot and Leaf A share a colour no line uses, but the graph draws only Root Gini and Final Gini.
7. No draggable dot; the test point is shown only as a highlighted leaf.
8. Build's review verdict is wrong on its first reason (above); the verdict itself did not stop the card.
