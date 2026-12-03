# Plain arithmetic by relation type: a design note (owner order of 2026-12-03, Stage 3; no code)

Written by the lead on 2026-12-03 from a read-only research lane that read main f9d50be5e. No code was changed, and no provider was called. Measurements are from scratch copies (`C:/s/relations-out`). **Stop for the owner.**

**The idea.** The author model states, on the card, that a number follows from other numbers of the same diagram by one relation of a closed list: **sum, difference, product, ratio (or share), mean**. The server computes and checks it, as `derived.js` does for its rows. This needs no reference, so it works on any card.

## Where the declaration sits

One optional list per diagram, `relations`, beside `variables`, in the shared `titled` part of the schema (`spec.js:56`). Each entry is `{ "op": "sum" | "difference" | "product" | "ratio" | "mean", "of": [path, ...], "at": path }`.
- **The paths are today's dot paths.** `variablePath` (`spec.js:50`) defines them and `readAt` (`calculation.js:17-29`) reads them, so one schema shape serves every kind.
- **Order.** Relations run in dependency order, so a sum may feed another sum.

Two examples:
```json
{"kind":"bar-chart","bars":[{"label":"Mean baseline","value":6},{"label":"Remaining error","value":2.4},{"label":"Explained reduction","value":3.6}],
 "relations":[{"op":"difference","of":["bars.0.value","bars.1.value"],"at":"bars.2.value"}]}
```
```json
{"kind":"tree","nodes":[{"id":"r","count":100},{"id":"a","parent":"r","count":60},{"id":"s","parent":"r","count":40},{"id":"b","parent":"s","count":37},{"id":"c","parent":"s","count":3}],
 "relations":[{"op":"sum","of":["nodes.3.count","nodes.4.count"],"at":"nodes.2.count"},{"op":"sum","of":["nodes.1.count","nodes.2.count"],"at":"nodes.0.count"}]}
```
- **Matrix cells are text.** Their operands are parsed as `listNumber` does (`derived.js:125-131`), and a result written as a fraction or percentage needs a format.
- **No element-wise relations.** `writeAt` refuses `*` paths (`calculation.js:33`), so element-wise relations on lists are not in this design.

## The Gemini answer schema: property count

Counted with the repository's own `schemaProperties` (`explanation-fast-chain.js:104-107`). The population: every library reference no-plan, every reference planned with its own kind, all 24 kinds alone, all 276 pairs, and the steered requests. **Today: maximum 350** (ml-transformer-vocabulary-softmax and four block-stack references). The limit is 362.

| variant | largest bundle after the field is added | fits? |
|---|---|---|
| object form on every kind (+4 properties a diagram branch) | 422 before the size fallback; 295 of 492 bundles over 362 | no |
| string form on every kind (`"relations": ["bars.2.value = difference(...)"]`, +1 a branch) | 368; the fallback then drops block-stack, the reference's own kind for 4 of the 5 largest | no, in effect |
| string form on 5 kinds (matrix, tree, bar-chart, coordinate-plot, transformation) | 355 | yes, 7 to spare |
| **object form on planned (narrowed) bundles only** | **no-plan unchanged at 350 (all 492 no-plan Gemini and Fireworks schemas byte-identical); planned maximum 120, pair maximum 154** | **yes** |

**The proposal: the object form, offered to Gemini on narrowed (planned) bundles only**, as `derive`, `op` and `t` are today (`explanation-fast-chain.js:80-98`). `withoutDerived` (`:84-89`) must drop `relations` too, so the over-limit recheck still works. **The cost:** a card with no plan cannot declare relations to Gemini. The Fireworks step, which takes the full schema, can.

## How a wrong declaration is caught

- **Computed and checked as a derived row.** A `relationInstances(diagram)` returns `{ at, written, computed, problems }`, the shape of `numberInstance` (`derived.js:251-255`), and joins `instancesOf` (`derived.js:314`). `fillDerived`, `refreshDerived` (after `vary`) and `derivedPaths` (prose tokens) then pick it up for every kind. One new call is needed: `checkDerived` from `validateDiagram` (`spec.js:333-395`), because today only eight kinds' validators call it.
- **Rounding**, following `derived.js:9-11`. Sum and difference keep the most decimals among the operands, mean one more than the inputs (at most 3), ratio 2. The tolerance is half a unit of the written decimals.
- **A wrong number is an arithmetic issue.** It goes to the existing arithmetic repair, with up to 2 repairs on the same model (`learn-artifact.js:192-197`, `:390`), then `explanation_bad_numbers` and the next step. An example message: "bars.2.value is declared difference(bars.0.value, bars.1.value): 6 − 2.4 = 3.6, not 3.2. Fix the number or the relation."
- **A malformed declaration** gets the ordinary repair, and at the limit the diagram is dropped or simplified. Malformed means: a path not on the diagram, a word where a number is expected, a division by 0, two relations writing one path, a loop, or a path another row already computes.
- **Check and repair, not overwrite.** A wrong declaration paired with a right number cannot be told apart from a wrong number. Overwriting would silently make such a card wrong, while a repair message naming both lets the model fix the wrong half.
- **The limit:** a result the author leaves out cannot be checked. The server would fill a number that is consistent with the declaration and wrong for the figure. Most target fields are required in the schema, so this is rare.

## Which of the "plain arithmetic" references it would cover (by careful reading, not keywords)

The 229 `function` entries of `same-json/other-references.json`, re-read one by one (`relations/classification.json`):

| bin | this reading | the keyword pass |
|---|---|---|
| plain arithmetic | **86** | 92 |
| curve from a stated formula | 45 | 46 |
| algorithm or iterated procedure | 31 | 35 |
| softmax or normalise | 25 | 22 |
| counting, binning, indicator, shift or copy | 31 | 22 |
| minimum, maximum, argmax | 9 | 11 |
| other (unit length, LayerNorm) | 2 | 1 |

The two passes differ mainly in where they put copies and identities, the three Bayes matrices (here: normalise), and simple rules such as y = 2x (here: formula curves).

**Of the 86 plain-arithmetic references, a scalar closed list over drawn numbers would cover:**
- **10 fully**, on fields Gemini can write:
  - ml-clustering-dendrogram, ml-isolation-tree, ml-kd-tree, ml-tree-pruning (counts are sums of child counts);
  - time-series-components;
  - nearest-centroid-boundary;
  - kmeans-centroid-update;
  - d2l-convolution-window-arithmetic;
  - figure-vocabulary-interface-width;
  - target-encoding-out-of-fold.
- **5 more only on fields Gemini never writes** (comparison panels, visual-transformation states): ml-differencing-transformation, ml-feature-interaction, ml-imputation-transformation, ml-fit-quality-comparison, ml-time-series-additive-residuals.
- **3 more only if a relation may act on whole lists**: figure-gpt2-learned-position-decoder, ml-gpt2-learned-position-lookup, figure-retro-chunk-embedding.
- **7 more only if a constant may be an operand** (for example "×0.5", "±1", a TTL of 4 written only in a title): as-of-join-ttl-window, class-weighted-loss, cosine-vector-directions, ml-label-prior-drift-comparison, svm-margin-support-slack, svr-epsilon-tube, tree-impurity-mixtures.
- **11 partly.** For example, ml-linear-regression-r-squared's difference bar is covered but its R² sits only in the caption.
- **50 not.** The main reasons:
  - operands not drawn, 21 (the 12 pool-* references among them);
  - weighted sums or chains with constant coefficients, 8;
  - sums of products or matrix products, 4;
  - the result only in a caption or label, 7;
  - operands inside one text cell or among words, 6;
  - percent or fraction text in panels, 3;
  - 1 other.

**In short: 10 of 86 fully as proposed; 18 if relations act on lists and panels and states become writable; 25 if constants may be operands; 11 more partly.**

## Not checked

- The classification is one reader's (the research lane's). The keyword pass's exact membership is unknown, so only the counts are compared.
- No validator, schema or prompt was built. The property counts come from scratch copies whose no-field variant reproduces main exactly.
- Whether the author model would write relations correctly is unmeasured. That needs a build and a paid run.

**Decisions for the owner:**
1. Object form on planned bundles only, or the string form on 5 kinds for every card.
2. Whether constants may be operands.
3. Whether this is worth building for 10 to 25 references.
