# Plot annotations written with `derive` (owner order of 2026-12-03, Stage 2a: data only)

Written by the lead on 2026-12-03 from a builder lane's report; the lead checked the commit and the snapshot file. No renderer or validator change and no model-facing text change. Nothing is pushed or released.

**Branch:** `feat/explain-derive-annotations` at **7727c12b80c0763201da25f7251602f79aeae6d8**, one commit on main f9d50be5e (local; worktree `C:/s/derive-int`); 27 files, +142 -125.

**The proof:** `svg-snapshots.json` is byte-identical to main (`git diff` empty), and `svg-snapshots.test.mjs` passes 1 of 1. Every computed number equals the typed one, so every rendered SVG is the same.

## How the candidates were found

Two scripts produced the candidates: `shortlist.mjs` and `labels.mjs`, in `C:/s/derive-out/`.
- **The value scan** walks every coordinate-plot in the library (spec, depths, detailSpec, panels, and kind-gallery.json). It lists annotations whose typed number equals a series' on-series, centroid, mean, median, min or max value.
- **The label scan** lists annotations whose label names a statistic.

Every hit was read. An annotation was converted only where it **means** that statistic, not where it merely equals one.

## Converted: 38 annotations in 30 references

Each converted annotation keeps its label and any typed x. Its typed y, value or point is replaced by `derive`. All paths are under `packages/web/src/tutor-diagrams/`.

| file | reference | annotation(s), now derived |
|---|---|---|
| ml-plot-references.js:28 | nearest-centroid-boundary | Centroid A `series.0:centroid`; Centroid B `series.1:centroid` |
| ml-plot-references.js:94 | svm-margin-support-slack | the two support vectors, `series.0:on` and `series.1:on` |
| ml-plot-references.js:129 | knn-k-validation | Lowest validation error `series.1:on` |
| ml-plot-references.js:135 | kmeans-centroid-update | New mean `series.0:centroid` |
| ml-plot-references.js:138 | clustering-elbow-silhouette | `series.0:on` |
| ml-plot-references.js:141 | clustering-inertia-elbow | `series.0:on` |
| ml-plot-references.js:160 | roc-threshold-curve | `series.0:on` |
| ml-plot-references.js:201 | bayesian-search-surrogate | `series.0:on` (x = 2 is one of its own points) |
| ml-plot-references.js:234 | forecast-horizon-uncertainty | Forecast origin line `series.0:max` on x (the last observed time; **a judgement call**, easy to revert) |
| ml-plot-references.js:240 | contextual-time-anomaly | `series.1:on` |
| ml-plot-references.js:244 | smote-interpolation | segment ends `series.0:on` |
| ml-plot-references.js:266 | persistent-drift-alerts | `series.0:on` |
| ml-batch3b-anomaly-density-references.js:46-49 | ml-local-outlier-factor | two segments and two points, `series.0:on` / `series.1:on` |
| ml-batch3b-anomaly-decisions-references.js:21 | ml-collective-anomaly-run | `series.0:on` |
| d2l-figure-references.js:68 | d2l-complexity-heldout-error | `series.1:on` |
| d2l-vision-references.js:258 | d2l-ordered-sequence-readings | First peak `series.0:on` |
| d2l-vision-references.js:294 | d2l-lag-regression-training-examples | First target `series.0:on` |
| d2l-vision-references.js:620 | d2l-translation-train-validation-loss | `series.1:on` |
| lesson-decision-trees-references.js:191 | ml-trees-depth-overfit | Lowest held-out error `series.1:on` |
| lesson-decision-trees-analytic-demos.js:26-27 | ml-trees-gini-vs-entropy | Gini peak `series.0:on`; Entropy peak `series.1:on` |
| lesson-decision-trees-analytic-demos.js:47 | ml-trees-bootstrap-coverage (deep only) | `series.0:on` |
| topic-what-is-machine-learning-references.js:231 | bias-variance | Sweet spot `series.3:on` |
| topic-what-is-machine-learning-references.js:315 | class-centroids | Mean 0 and Mean 1 `series.i:centroid` |
| topic-what-is-machine-learning-references.js:361 | nearest-centroid-predict (detailSpec) | Midpoint `series.0:centroid` |
| topic-linear-regression-references.js:77 | cost-bowl | Minimum `series.0:on` |
| topic-linear-regression-references.js:116 | first-gradient-step | Update vector `series.0:on` (standard and deep; the overview plots only the updated state, so its arrow stays typed, with a one-line comment) |
| topic-linear-regression-references.js:258 | ridge-shrinkage | No penalty `series.0:on` |
| topic-logistic-regression-references.js:79 | sigmoid-derivative | Peak `series.1:on` |
| topic-logistic-regression-references.js:306 | threshold-tradeoff | Equal metrics `series.0:on` |
| composition-time-series-references.js:18 | ml-time-series-recursive-rollout | Mean line `series.0:mean` (in the overview, standard panel and deep detailSpec) |

## Considered, not converted

**Not converted, because it would change a drawn number or break a pin:**
- **d2l-gradient-descent-local-basin:** both numbers matched, but its deep spec would grow from 300 to 302 tokens, over the 300 cap in `figure-chapter-token-budgets.json`. Reverted.
- **ml-trees-threshold-search:** Lowest Gini is typed 0.1875; `derive` keeps at most 3 decimals and would print 0.188.
- **ml-mle-bernoulli-likelihood:** Best bias is typed 0.2668 and Fair coin 0.1172; `derive` would print 0.267 and 0.117.

**Not converted, because the number equals a statistic without meaning it:**
- **regression-mean-baseline:** the mean prediction 3 is already written by its declared calculation.
- **ml-linear-regression-rate-comparison:** Initial cost 17.2 means "first value".
- **svm-margin-support-slack:** its margins are model lines.
- **precision-recall-thresholds:** the prevalence 0.2.
- **Thresholds and asymptotes that equal a mean by symmetry:** sigmoid-threshold, ml-logistic-regression-sigmoid-shape, ml-model-evaluation-schedule-run-diagnostics.
- **Other coincidences:** regularization-coefficient-path (0), ml-trees-cost-complexity-pruning (0.01 = median x), and two values in the rollout detailSpec.

**Not converted, because no single `derive` fits:**
- **No series statistic matches:** early-stopping, double-descent, additive-residuals, token-embeddings, svm-hinge, d2l-minibatch, ridge zero limit, ml-logistic-decision-boundary.
- **The segment's two ends sit on different series:** regression-residuals, ks-empirical-cdfs, svr-epsilon-tube, the svm margin violation.
- **The point is not on a series:** the kmeans old centroid, first-gradient-step's least squares point and its overview arrow.

## Pins and tests updated in the same commit

None of these changes touches the renderer or model-facing text.
- **Token-budget pins re-measured** (sha256 and cl100k, `rebudget.mjs`): figure-chapter 9 entries, lesson-decision-trees 7, set3 1, and the four topic budget files. All stay at or under 300; the highest is 297.
- **Tests that read a converted number from the raw reference** now read it from `parseTutorDiagram`, which gives the drawn numbers. Their assertions are unchanged.
- **The two round-trip tests** now expect parse = spec plus `fillDerived`.
- **`ml-plot.test.mjs`** calls `fillDerived` before layout, as `parseTutorDiagram` does.

## Suites on 7727c12b8 (heavy lock)

- **web:** 7,925 tests, 7,894 pass, 3 fail. These are main's three: interact-blueprint-formula-fit:36, interact-blueprint-limits:115, render-freshness:34.
- **control-plane:** 5,285 tests, 5,275 pass, 2 fail: `interact-bench-design-mvp.test.js:86` and `interact-curve-templates.test.js:44`. Both run the interact curve sandbox, and no file of this diff touches interact. Both pass when run alone (17 of 17). Lane A saw the same kind of failure under load (`interact-stepper-templates`).
- **Also passing:** set3-bench, the topic-pipeline reference linter and author-batch (40 of 40).

## Next (the owner's order)

The converted references join a second switch batch. A builder is declaring the ones whose remaining numbers are all illustrative. Four of the 30 are already in batch 1 (bayesian-search-surrogate, clustering-inertia-elbow, contextual-time-anomaly, forecast-horizon-uncertainty). Then a measurement with the Stage 1 harness and pass line, stop line US$1.00, reported in checks/switch/REPORT.md.

## Not checked

- **Tests not run:** no browser test, build or deploy; `make test-unit` was not run.
- **The two interact failures** were not re-run against main under the same load.
- **The forecast-origin conversion** is a judgement call.
- **Two rejected cases need a decision the lane did not ask for:** a `derive` with more decimals, or a higher token cap. Either would be a renderer, validator or budget change, out of this stage's scope.
