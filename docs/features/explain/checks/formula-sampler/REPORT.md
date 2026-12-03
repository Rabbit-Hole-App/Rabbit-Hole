# The formula sampler, on against off (owner order of 2026-12-03, Stage 2b): measure only

Written by the lead on 2026-12-03. **No code change, no config change, no release preparation**: the owner decides from these numbers.

**What was run.** Main f9d50be5e on both arms. The only difference is the server setting `EXPLANATION_FORMULA_SAMPLER`:
- **OFF:** unset, as in every config file on main.
- **ON:** set to `on`.

With it on, the author's schema also offers a coordinate-plot line as `{label, kind:"line", formula, xMin, xMax, samples}`, and the guidance sentence `FORMULA_SERIES_GUIDANCE` is added (`learn-artifact.js:51`, `:125`). The server then samples the formula into points before the card is parsed (`:266`, `explanation-formula-series.js`). A formula it cannot sample is left as written, and the one repair runs.

Everything else is as in the M3a bench harness (`run-2b.mjs` = `task2a/run-2a.mjs` with that one line): google-low, planner on, seed `bench-<idx>-<rep>`, the arms alternating who goes first.

**The asks: 116 per arm.**
- **21 gate asks.** These are the asks of the gate list whose recorded planned kind was coordinate-plot (task2a-r2 BASE: idx 15, 16, 33, 37, 39, 43, 57, 58, 60, 61, 62, 67, 96, 97, 105, 106, 108, 109, 111, 112, 126), with their recorded prompt and depth.
- **95 reference prompts.** The first prompt of each coordinate-plot reference classed `function` in `same-json/other-references.json`, balanced depth, one ask each.

232 runs, **US$0.677 of the US$3.00 stop line**.

## Read first

1. **The author almost never uses the formula form.** With the sampler on, 2 of 116 first answers wrote a formula series, and none of the 95 reference asks whose relation is a function in x did so on its own. The sampler therefore changed almost nothing: delivered 116 of 116 on both arms.
2. **Both formula series failed their first answer**, and both were repaired and delivered:
   - **Ask 57** (knn-k-validation): the sampler refused `0.16 + 0.05 * (x - 5)^2` on x 1..9 because a sample fell outside the y axis. The series also carried the kind "validation".
   - **Ask 41** (d2l-momentum-gradient-memory): the formula `0.5^x` sampled fine, but the series kind was "short memory". The validator accepts only line, scatter, step or stem.
   - So the formula form costs a repair when the author also invents a kind name.
3. **Valid first time: ON 111 of 116 against OFF 114.**
   - On the 95 reference asks it is 91 against 95. Of the four ON first-answer failures there, two are the formula series above. The other two (ask 37 points outside the axis bounds; ask 116 a band with a decreasing interval) are the ordinary kinds of failure.
   - On the 21 gate asks it is 20 against 19.
   - This is one pass: the spread from run to run is not known.
4. **Points against the stated formula: almost nothing to compare.** Only one delivered series came from a formula (ON). Its points equal the formula, as they must, since the server sampled them. No OFF card states its function as "y = ..." or "f(x) = ..." in a series label or, for a single-series card, in its prose. So the hand-written points of the OFF arm could not be checked against a stated formula this way. This harness does not show whether the hand-typed curves are right; a check against each reference's own relation would be a separate piece of work.

## Results

| arm | asks | delivered | valid first time | median ms | p90 ms | settled cost | first answers with a formula series | formula series in first answers | in any answer | refused by the sampler (any answer) | delivered cards with a coordinate-plot | of them: series checked against a stated formula | series whose points differ |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| OFF | 116 | 116 | 114 | 2485 | 2826 | US$0.341 | 0 | 0 | 0 | 0 | 116 | 0 | 0 |
| ON | 116 | 116 | 111 | 2398 | 3013 | US$0.335 | 2 | 2 | 2 | 1 | 116 | 1 | 0 |

Per set (delivered / valid first time, OFF then ON):

| set | asks | OFF delivered | ON delivered | OFF valid first | ON valid first |
|---|---|---|---|---|---|
| gate-coordinate-plot | 21 | 21 | 21 | 19 | 20 |
| cp-function | 95 | 95 | 95 | 95 | 91 |

### Series the sampler refused, verbatim

```
ON ask 57 (How does the choice of K change KNN training and validation error?): formula "0.16 + 0.05 * (x - 5)^2" x 1..9: Formula sample 1 is outside the y axis bounds
```

### Delivered series whose points differ from the stated formula

```
none
```

### Every lost ask, verbatim (error code, failure message, refusal events)

```
```

## Not checked

- **One pass per arm**, so the spread from run to run is not known.
- **Other profiles and depths.** The fallback step and the no-plan form were not measured, and the reference asks ran at balanced depth only.
- **The correctness of hand-typed curves.** It is not measured (see "Read first" 4).
- **The sampler with stronger guidance.** Only the guidance sentence on main was used; text is not reworded under this order.

## Files beside this report

`results.jsonl` (232 runs, with raw answers), `plan.json`, `run-2b.mjs`, `analyze-2b.mjs` and `run.log`.
