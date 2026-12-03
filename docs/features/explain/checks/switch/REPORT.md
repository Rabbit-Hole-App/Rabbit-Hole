# The switch: declared references (owner order of 2026-12-03, Stages 1 and 2c)

Written by the lead on 2026-12-03. **Stage 1 missed its pass line on valid first time (-6.6 per 100 against a line of -3), so nothing is prepared.** Stage 2c (report only) follows it. The second switch batch from Stage 2a came out empty (no measurement; checks/derive-annotations/REPORT.md and below).

## Stage 1: the switch, measured. Pass line NOT MET: nothing is prepared

**Branch:** `feat/explain-switch-1` at **735efd40f06a412ec7034c1936d30148688716ab**, local, on main f9d50be5e. It holds two commits:
- **cf0701407:** wraps 31 references with `needsNoCalculation` and removes them from `calculation-undeclared.json` (308 to 277), with the exact list in `calculation-declarations.test.mjs`.
- **735efd40f:** a batch3b test reads the declared form of `ml-ranked-anomaly-scores`.

**The result.** MAIN f9d50be5e against BRANCH, 121 asks per arm (`run-sw1.mjs` = `four/run-four.mjs`, unchanged; google-low, planner on), **US$0.678 of the US$3.00 stop line**.
- **Delivered: met** (120 of 121 against 121, -0.8 per 100).
- **Valid first time: missed** (102 against 110, **-6.6 per 100**; the line allows -3).
- The numbers do vary now: on BRANCH almost every reference's delivered cards carry as many different number sets as there are cards, while on MAIN many carry one.
- No code was changed after the measurement, as the order says.

**Where the first-answer refusals come from:**

| first refusal | MAIN | BRANCH |
|---|---|---|
| `explanation_bad_numbers` (numbers that do not agree) | 0 | 5 |
| `explanation_bad_diagram` | 2 | 8 |
| `explanation_bad_token` (`{{d:...}}` tokens) | 9 | 6 |

Two families of reference carry the drop:
- **The two box-plot references.** pool-sunflower-tray-heights went from 6 to 2 valid first answers of 7, with the one lost ask; pool-fired-tile-widths from 3 to 2. With their numbers masked, the model writes quartiles and fences that do not agree ("Fences must be Q1 - 1.5 x IQR ... not 4 and 45"), and prose quartiles that differ from the drawn ones.
- **The attention token-links references.** ml-transformer-cross-attention went from 2 to 0 valid first answers of 3. The model writes weight lists that do not fit the tokens, or `{{d:...}}` tokens naming numbers the figure does not have.

Smaller drops: repeated-fit-uncertainty (3 to 1, uncertainty outside the axis), classification-cost-matrix, forecast-horizon-uncertainty, class-conditional-densities. Some references improved: ml-transformer-attention-softmax 0 to 1, across-distance 4 to 5, retro-chunk 5 to 6, word2vec tables 2 to 3.

**Per the order:** this is the switch's first miss. A stage that misses twice is parked. The owner's order of 2026-12-03 also says nothing further starts on this line after these reports. **So no second candidate was built, and nothing is prepared.** The obvious second candidate, unbuilt, is the same batch without the two box-plot and the attention token-links references.

### Declared (31) and left out (39)

**Declared** (illustrative numbers): aligned-distribution-drift, bayes-additive-log-scores, bayesian-search-surrogate, class-conditional-densities, classification-cost-matrix, clustering-inertia-elbow, contextual-time-anomaly, d2l-schedule-heldout-training-outcome, double-descent-curve, event-created-label-time, figure-gallery-depth-attention, figure-retro-chunk-attention, forecast-horizon-uncertainty, general-t-account-9, general-waterfall-10, gmm-elliptical-components, label-delay-monitoring, ml-clustering-comparison, ml-ranked-anomaly-scores, ml-transformer-attention-across-distance, ml-transformer-attention-softmax, ml-transformer-cross-attention, ml-word2vec-centre-and-context-tables, ml-word2vec-signed-embedding-heatmap, nested-cross-validation-folds, point-in-time-created-time, pool-fired-tile-widths, pool-sunflower-tray-heights, precision-recall-thresholds, repeated-fit-uncertainty, weighted-training-examples. 14 of them are of class kind-derived.

**Left out:**
- **`vary` (12):** log-feature-scale, learning-curves, acf-pacf-stems, ml-stable-diffusion-encoder-evaluation, d2l-dropout-validation-metrics, d2l-cnn-loss-and-accuracy, d2l-lag-regression-training-loss, ensemble-votes, bias-variance-decomposition, boosting-signed-corrections, permutation-feature-importance, feature-selection-stability. None of the other 58 carries `vary`.
- **A fact of the subject (11):**
  - ml-gemma-decoder-stack (62 layers, "5,376");
  - ml-llama-decoder-block (32, d=4096);
  - ml-transformer-encoder-stack (6, d_model=512);
  - ml-transformer-original-decoder-sublayers (6);
  - ml-gpt2-music-event-tokens (C4/E4/G4 at 60/64/67);
  - iqr-fences-and-outliers (1.5 IQR);
  - d2l-weight-decay-heldout-loss (the squared L2 norm);
  - d2l-recurrent-next-character-targets (t+1);
  - distance-concentration (farthest / farthest = 1);
  - general-number-line-8 (the origin at 0);
  - regularization-coefficient-path (the zero line).
- **A layout count (16):**
  - block repeats: figure-gallery-dense-to-expert-depth, figure-retro-layer-placement, ml-architecture-hybrid-routing, ml-bert-encoder-depth, ml-gpt2-context-architecture, raschka-indexed-attention-only-diff, raschka-uneven-mixer-macroblocks, figure-decoder-depth-and-width-knobs;
  - tensor shapes: figure-gallery-latent-query-and-kv, figure-retro-encoded-neighbor-rows, ml-word2vec-word-lookup, ml-bert-contextual-vectors;
  - steps and ids that the mask would turn into "?": d2l-cnn-rnn-attention-path-length, ml-recursive-feature-elimination, ml-stacking-oof-predictions, ml-distribution-shift-input-distribution-shift.

The builder's rule was that a repeat, a tensor shape or a step number counts as layout even when the reference calls it toy. 7 "toy" repeat counts and 4 anchor values could be flipped if the owner prefers.

### Offline proof

- **Request guard** (`guards-sw1.mjs`, classifying each request by the references it shows). Every one of the 31 is shown by at least one request:
  `492 references, 742 prompts x 4 requests = 2968: identical and showing no newly declared reference 2846, differing and showing one 122, identical but showing one 0, VIOLATIONS (differ, show none) 0`
- **Snapshots:** `svg-snapshots.json` is unchanged.
- **Suites:**
  - control-plane: 5,285 tests, 5,277 pass, 0 fail.
  - web: 7,925 tests, 7,894 pass, 3 fail (main's three).
  - mvp-fast-path: 26 of 26. check-map: 22 of 22.
  - One interact timing test failed once under load and passed when re-run.
- **`ml-clustering-comparison` is declared in only one of its two forms.** Its single-diagram variant, sent when the plan is not comparison or transformation, carries no calculation, so on BRANCH that reference was shown in 0 of its 3 asks.

### Does a production request carry a request seed?

Yes, on the written chain: `learn-artifact.js:490` mints `requestSeed = crypto.randomUUID()` per request and passes it to `selectForAuthor` (`vary`) and `diagramReferenceContext`. Typed `/explain` takes that route.
- **Typed `/explain` in the Chat composer runs the written chain** and uses the reference library, its masks, `vary` and the derived rows. Its command id is `explanation` (`packages/web/src/agent/slash.js:49-57`, the split of 7 Nov, 7022ccaa9), and `runLearnCommand` posts it to `/api/learn/artifact` with `command: explanation`.
- **Typed `/interactive` runs the v2 job** (Anthropic, no reference library). Its command id is `explain`, the id that `learn-slash.js:329` tests before calling `canvas.startExplain`.
- **Ctrl+K:** `/explain` with words and Explain selection run the v2 job while `EXPLAIN_V2_ENABLED` is `"true"` (`inline-ai-command.js:70-74` `deliverLine`, then `LearnPage.jsx:1386` `startExplain`). A bare `/explain` there goes to Chat.
- **Also on the written chain**, as stated before and not re-checked: the Explanation cards that Ctrl+K's inline route makes (`learn-inline.js:208-214`), and roadmap cards (`roadmap-generate.js:135-136`). (Corrected on 2026-12-03 after the reviewer's check: an earlier version of these lines said typed `/explain` runs the v2 job. That is `/interactive`; the lead read the test at `learn-slash.js:329` as the typed `/explain`.)

### Results

| arm | asks | delivered | valid first time | the reference shown | median ms | p90 ms | settled cost |
|---|---|---|---|---|---|---|---|
| MAIN | 121 | 121 | 110 | 118 | 2136 | 3221 | US$0.325 |
| BRANCH | 121 | 120 | 102 | 118 | 2134 | 4063 | US$0.353 |

**Pass line per 100 asks** (delivered not below MAIN by more than 1; valid first time not below MAIN by more than 3):

| number | MAIN per 100 | BRANCH per 100 | BRANCH - MAIN | line | met |
|---|---|---|---|---|---|
| delivered | 100.0 | 99.2 | -0.8 | not below by more than 1 | yes |
| valid first time | 90.9 | 84.3 | -6.6 | not below by more than 3 | NO |

### Per reference

Delivered and valid first time are counted over all asks of the reference (3 balanced, plus 2 brief and 2 detailed for every fourth). Distinct number sets: how many different sets of numbers the delivered cards carry (1 = every card has the same numbers).

| reference | kind-derived | asks per arm | MAIN delivered | BRANCH delivered | MAIN valid first | BRANCH valid first | MAIN distinct number sets | BRANCH distinct number sets | BRANCH shown |
|---|---|---|---|---|---|---|---|---|---|
| aligned-distribution-drift | yes | 3 | 3 | 3 | 3 | 3 | 2 | 3 | 3 |
| bayes-additive-log-scores |  | 3 | 3 | 3 | 3 | 3 | 1 | 3 | 3 |
| bayesian-search-surrogate | yes | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 |
| class-conditional-densities | yes | 7 | 7 | 7 | 7 | 6 | 1 | 7 | 7 |
| classification-cost-matrix | yes | 3 | 3 | 3 | 3 | 2 | 2 | 3 | 3 |
| clustering-inertia-elbow | yes | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 |
| contextual-time-anomaly | yes | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 |
| d2l-schedule-heldout-training-outcome |  | 7 | 7 | 7 | 7 | 7 | 4 | 7 | 7 |
| double-descent-curve |  | 3 | 3 | 3 | 3 | 3 | 2 | 3 | 3 |
| event-created-label-time |  | 3 | 3 | 3 | 3 | 3 | 1 | 3 | 3 |
| figure-gallery-depth-attention | yes | 3 | 3 | 3 | 3 | 3 | 1 | 3 | 3 |
| figure-retro-chunk-attention | yes | 7 | 7 | 7 | 5 | 6 | 5 | 7 | 7 |
| forecast-horizon-uncertainty | yes | 3 | 3 | 3 | 3 | 2 | 1 | 3 | 3 |
| general-t-account-9 |  | 3 | 3 | 3 | 3 | 3 | 1 | 3 | 3 |
| general-waterfall-10 |  | 3 | 3 | 3 | 3 | 3 | 1 | 3 | 3 |
| gmm-elliptical-components |  | 7 | 7 | 7 | 7 | 7 | 4 | 7 | 7 |
| label-delay-monitoring |  | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 |
| ml-clustering-comparison |  | 3 | 3 | 3 | 3 | 3 | 1 | 1 | 0 |
| ml-ranked-anomaly-scores |  | 3 | 3 | 3 | 3 | 3 | 2 | 3 | 3 |
| ml-transformer-attention-across-distance | yes | 7 | 7 | 7 | 4 | 5 | 4 | 7 | 7 |
| ml-transformer-attention-softmax | yes | 3 | 3 | 3 | 0 | 1 | 3 | 3 | 3 |
| ml-transformer-cross-attention | yes | 3 | 3 | 3 | 2 | 0 | 1 | 3 | 3 |
| ml-word2vec-centre-and-context-tables |  | 3 | 3 | 3 | 2 | 3 | 3 | 3 | 3 |
| ml-word2vec-signed-embedding-heatmap |  | 7 | 7 | 7 | 7 | 7 | 5 | 7 | 7 |
| nested-cross-validation-folds |  | 3 | 3 | 3 | 3 | 3 | 2 | 3 | 3 |
| point-in-time-created-time |  | 3 | 3 | 3 | 3 | 3 | 1 | 3 | 3 |
| pool-fired-tile-widths | yes | 3 | 3 | 3 | 3 | 2 | 2 | 3 | 3 |
| pool-sunflower-tray-heights | yes | 7 | 7 | 6 | 6 | 2 | 4 | 6 | 7 |
| precision-recall-thresholds |  | 3 | 3 | 3 | 3 | 3 | 2 | 1 | 3 |
| repeated-fit-uncertainty |  | 3 | 3 | 3 | 3 | 1 | 1 | 3 | 3 |
| weighted-training-examples |  | 3 | 3 | 3 | 3 | 3 | 2 | 3 | 3 |

**References with 0 of their 3 balanced asks delivered on BRANCH** (taken out of the batch): none.

**Kind-derived references:** 60 delivered BRANCH diagrams checked with derived.js; **0 differ** (expected 0).

### Every lost ask, verbatim

```
BRANCH ask 84 (pool-sunflower-tray-heights; balanced): validation_error: The artifact was cut off before it was complete
  attempt 0: explanation_bad_numbers: the rh-diagram spec states wrong numbers (diagram.boxes.1.fences: Fences must be Q1 - 1.5 x IQR and Q3 + 1.5 x IQR: with Q1 17 and Q3 32 that is -5.5 and 54.5, not 4 and 45.; diagram.boxes.0.outliers.0.value: An outlier must lie strictly outside the fences, or whiskers when 
  attempt 1: explanation_missing_visual: the card must keep one to three visuals; every diagram was invalid and none could be rebuilt in its own kind from its labels.
  attempt 0: The artifact was cut off before it was complete
  attempt 1: The artifact was cut off before it was complete
```

## The second switch batch (from Stage 2a): empty, nothing measured

A builder read the 26 references Stage 2a converted that are not already in batch 1. **None qualifies.** Every one is classed `function`, and each keeps at least one number that depends on others by a relation `derive` does not cover. Some of those numbers:
- the x of a lowest or highest point: knn-k-validation, clustering-elbow-silhouette, d2l-complexity-heldout-error, d2l-ordered-sequence-readings;
- a midpoint (nearest-centroid-boundary);
- an interpolation weight (smote-interpolation);
- run detection (persistent-drift-alerts, ml-collective-anomaly-run);
- formula curves: Gini and entropy, (1-1/n)^n, the cost bowl, ridge shrinkage, the sigmoid derivative;
- a fact (the ROC chance diagonal).

Nothing was declared or committed, and the US$1.00 stop line was not used. The cheapest unlock for the first four would be a `derive` mode that sets both x and y at a series' argmin or argmax. That is a renderer and validator change, out of this order's scope, and it was not built. Guard on the Stage 2a tree, for the record: 2,968 requests, 0 violations; the 30 converted references are the only ones that differ.

## Stage 2c: the softmax and normalisation references (report only)

The research lane re-read every `function` entry of `same-json/other-references.json` and opened each candidate reference: spec, detailSpec, every depth and panel. It found **25 share-normalisations** (softmax, or shares of a total), against the keyword pass's 22.
- **Not share-normalisations (3 keyword hits):** a kernel-weighted mean, an L2 unit length, and a token-links field that is already derived.
- **Missed by the keywords (11):** the three Bayes matrices, two Gaussian-kernel grids, and others written as "shares" or "e^z / Σ e^z".

**None of the 25 is covered by a DERIVED_ROWS row** (`derived.js:303-312`). The lane ran the repository's own `derivedPaths` and `checkDerived` over all 123 diagrams of the 25 references, and no row fires; a positive control does fire. Two notes on the rows that come closest:
- **The bar-chart softmax row checks a grouped logit/probability pair; it never computes** (`derived.js:291-300`).
- **The transformation softmax row needs plain numeric before-items** (`derived.js:141`).

| # | id | kind (where the numbers sit) | covered? | what a new row would need to know |
|---|---|---|---|---|
| 1 | bayes-class-token-counts | matrix | no | inputs: count columns `cells[0]`, `cells[2]`. Outputs: `cells[1]`, `cells[3]` = count ÷ column total, down the rows. Results are fraction text ("$3/4$"), so the row needs a text format |
| 2 | bayes-laplace-smoothing | matrix | no | `cells[1]` = (c+α)/(N+αV) down the column. α = 1 is only in the caption, and V = the row count. Fraction text |
| 3 | bayes-log-score-table | matrix | no | `cells[2]` = `cells[0]` × `cells[1]`; `cells[3]` = `cells[2]` ÷ Σ `cells[2]`. Fraction text |
| 4 | d2l-attention-additive-score-projection | matrix; the numbers are in a detailSpec heatmap | no | heatmap per-row shares over non-null cells (null = padding); raw scores undrawn (raw-to-shares, like token-links); 3 decimals |
| 5 | d2l-attention-bandwidth-weight-spread | heatmap | no | per-row normalised Gaussian kernel. Positions are in the row and column labels, and the width only in the deep caption. Or plain per-row shares. 3 decimals |
| 6 | d2l-attention-pooling-local-prediction | coordinate-plot; weights in a detailSpec matrix (text) | no | kernel weights for query x = 2 (caption) and an undrawn width; `cells[2]` = `cells[0]` × `cells[1]`; the plot's estimate = Σ, across visuals |
| 7 | d2l-attention-pooling-neighbor-weight-grid | heatmap | no | as #5; the width (about 1.15) is stated nowhere |
| 8 | d2l-attention-valid-length-padding | heatmap; scores and weights in different visuals | no | per-row softmax over non-null slots. Its input is another visual's cells, which a per-diagram row cannot read (`instancesOf`, `derived.js:314`). 3 decimals |
| 9 | d2l-bahdanau-changing-decoder-context | relationship; numbers in a detailSpec heatmap | no | heatmap per-row shares of undrawn raw weights; 2 decimals |
| 10 | d2l-bahdanau-read-translation-alignment | heatmap | no | per-row shares; 2 decimals |
| 11 | d2l-transformer-cross-attention-grid-padding | heatmap | no | per-row shares over non-null cells; 3 decimals |
| 12 | d2l-transformer-encoder-head-weight-grids | heatmap (two heads) | no | as #11 |
| 13 | figure-gallery-learned-sink-weight | heatmap | no | per-row softmax over non-null cells; the logits only in the deep caption; or per-row shares |
| 14 | ml-attention-scaled-score-normalization | panels of 3 bar-charts | no | panels are never in the author schema (`explanation-references.js:158`). A row would follow `links[].operation`: ÷ √dk (dk = 2, caption), then softmax. 3 decimals |
| 15 | ml-bert-cls-readout | transformation (list) | no | after-items are labelled text ("Wildlife 70%"), and the logits are undrawn. At most a "sums to 100%" check |
| 16 | ml-bert-masked-token | relationship; numbers in a detailSpec bar-chart | no | `bars[].value` raw to shares; 2 decimals |
| 17 | ml-gpt2-continue-prefix | timeline; numbers in a detailSpec bar-chart | no | `bars[].value` shares; 3 decimals |
| 18 | ml-gpt2-tied-output-weights | matrix | no | softmax down the rows: input `cells[0]`, output `cells[1]` (text, 3 decimals). The cumulative intervals sit in another visual |
| 19 | ml-logistic-regression-softmax | panels of 3 bar-charts | no | panels kind. exp, then ÷ sum. The sum (11.21) is also written as text in a caption and a link; 2 decimals |
| 20 | ml-sampling-top-k (parked) | grouped bar-chart | no (no logit series) | percent shares (scale 100) of undrawn weights, renormalised over the top k (k = 2, in a label) |
| 21 | ml-transformer-batched-attention | heatmap | no | per-row shares; 2 decimals |
| 22 | ml-transformer-causal-mask | heatmap; scores and weights in different visuals | no | per-row softmax over non-null cells (the nulls are the mask); its input is in another visual; 3 decimals |
| 23 | ml-transformer-vocabulary-softmax | bar-chart (logits) to a block-stack detailSpec | no | inputs `bars[].value`, outputs a tensor in another visual; 3 decimals by largest remainder |
| 24 | ml-trees-feature-importance | grouped bar-chart | no | each `series[].values` normalised to 100 (0 decimals); raw importances undrawn |
| 25 | ml-word2vec-prefix-guesses | bar-chart | no | `bars[].value` shares; 3 decimals |

**What new rows would need, by shape:**
- **Heatmap, per-row shares over the non-null cells: 11** (#4, 5, 7-13, 21, 22). One field like token-links' `normalized`. The heatmap reaches Gemini only on planned or named requests.
- **Bar-chart bars or series: 5** (#16, 17, 20, 24, 25).
- **Matrix columns with fraction or decimal text results: 5** (#1, 2, 3, 6, 18).
- **Panels chains: 2** (#14, 19).
- **Inputs in a different visual of the same card**, which a per-diagram row cannot express: #23, plus #6, 8, 18 and 22.
- **Transformation text items: 1** (#15).

**Decimals:** 8 of the references write 3 decimals, while `derived.js` fixes proportions at 2 (`derived.js:9-10`). A new row must keep the written decimals or take them as a parameter.

**So no switch batch gains a reference from 2c today.** Every one needs a new row first, and #14 and #19 need the panels kind in the author schema.
