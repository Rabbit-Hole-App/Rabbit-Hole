# /explain: parked work

Work the owner stopped on purpose. Each entry says why, where the evidence is and what un-parks it.

## Top-k (`ml-sampling-top-k`): its function and the server step

- Parked by the owner on 2026-11-24, after its two builds. Its reference and data files are main's; `ml-sampling-top-k` is on the frozen list `calculation-undeclared.json` (added once, 2026-11-24).
- Evidence: `docs/features/explain/checks/same-json/full/REPORT.md` on `film/evidence`.
- Build 2, top-k, 15 asks: why they were refused.
  - Its own percentages written in the prose: 5 asks.
  - k not below the number of weights: 2 asks.
  - A visual mis-tagged with a kind name instead of "diagram": 2 asks.
  - `{{v:weights}}` used for a list: 1 ask.
  - "result full cannot be written at series.0.values": 1 ask.
- To un-park: the owner's decision. The code and tests of both builds stay in git (`feat/same-json` at 953a9ea55).

## M3a: a planned card is sent only its kinds' entries of part 4 (same-JSON spec task 2)

- Released for planned requests only, in release 175 (owner decision 2026-12-02; re-cut on main f5d497ee5 after another lane took release 173). A card whose answer schema a plan narrowed is sent the shared lines and the entries of its kinds (`prompts/explanation/explanation-diagram-kinds/`). A card with no plan is sent main's part 4, `explanation-diagram-kinds.md`, unchanged.
  - Planned met the pass line on the second pass: delivered 134 against 134, valid first time 129 against 125, right kind 112 against 108.
  - On a planned card the first call's input tokens fall by a third (2,664 against 3,977 on average) and the cost by about 14%.
- Parked: the no-plan half, which sends the same part 4 sentences regrouped by kind. It missed the pass line (per 100 asks: delivered not below main by more than 1, valid first time not below by more than 3, right kind not below) on the no-plan asks in both passes.
  - Pass 1, on M2's tip 547ac84d8 (2026-11-30): valid first time 40 of 60 against 48.
  - Pass 2, rebuilt on main 95e62082a (release 172) as `feat/same-json-task2a-r2` ed2c195b6 (2026-12-02): valid first time 38 of 60 against 44.
- Why it missed: with no plan, Gemini's first answers to the regrouped text needed more repairs (20 against 12, then 22 against 16), mostly `explanation_bad_diagram`.
- Evidence: `docs/features/explain/checks/same-json/task-2a/REPORT.md` and `REPORT-2.md` on `film/evidence`.
- The code: `explanationKindsText()` in `explanation-kinds.js` still builds the regrouped text, and no request is sent it. `feat/same-json-task2a-r2` at ed2c195b6 (local, not pushed) is the build that sends it to a card with no plan.
- M3b and M3c are parked.
- To un-park: the owner's decision.

## A heatmap row for shares per row (a later candidate, not started)

- Noted by the owner on 2026-12-03, Stage 2c of the order "numbers that differ on every ask, without a function per reference". No new derived row is built now.
- The candidate: one `DERIVED_ROWS` row (`packages/web/src/tutor-diagrams/derived.js`) for a heatmap whose cells are shares per row over its non-null cells, computed by the server like token-links' `normalized`.
- It would cover 11 of the 25 share-normalisation references: d2l-attention-additive-score-projection, d2l-attention-bandwidth-weight-spread, d2l-attention-pooling-neighbor-weight-grid, d2l-attention-valid-length-padding, d2l-bahdanau-changing-decoder-context, d2l-bahdanau-read-translation-alignment, d2l-transformer-cross-attention-grid-padding, d2l-transformer-encoder-head-weight-grids, figure-gallery-learned-sink-weight, ml-transformer-batched-attention, ml-transformer-causal-mask.
- Open point: 8 of the 25 write 3 decimals, while today's rows fix shares at 2 (`derived.js:9-10`).
- Evidence: `docs/features/explain/checks/switch/REPORT.md` (Stage 2c section) on `film/evidence`.
- To start: the owner's decision.
