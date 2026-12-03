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
