# The switch: declared references (owner order of 2026-12-03, Stages 1 and 2c)

Written by the lead on 2026-12-03. **Stage 1 (the switch) is in progress**: its lists, measurement and lost asks will be added to this file when they are measured. Stage 2c (report only) is complete and comes first.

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
