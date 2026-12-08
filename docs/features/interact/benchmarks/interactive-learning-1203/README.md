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
