**The Fireworks fallback model is still unreachable.** `accounts/fireworks/models/gpt-oss-120b` answers HTTP 404 NOT_FOUND: 14 of the 390 runs reached it, and all 14 ended `provider_error` "Artifact generation unavailable (model HTTP 404)". The run went on anyway, as the order says, so this pass measures Gemini's answers and nothing behind them.

# M3a rebuilt on main and measured once (owner order of 2026-12-02, Task 6): pass line NOT MET, so M3a is parked

Written by the lead on 2026-12-02. A builder rebuilt the branch offline. The lead checked the tip, the worktree and the guard output, then ran the measurement and wrote this report. Nothing was changed after the measurement. As ordered for a miss, nothing is prepared for release: no preview, no recovery branch, no launcher. This was M3a's second candidate; the parked entry is in `docs/features/explain/parked.md` (see "Parked" below).

**Pass line (per 100 asks: delivered not below BASE by more than 1; valid first time not below BASE by more than 3; right kind not below BASE): NOT MET.** The planned asks meet every number. The no-plan asks miss on valid first time.

| form | number | BASE (main 95e62082a) | BRANCH (ed2c195b6) | per 100: BASE / BRANCH | line |
|---|---|---|---|---|---|
| planned, 135 asks | delivered | 134 | 134 | 99.3 / 99.3 | met (0.0) |
| planned | valid first time | 125 of 135 | 129 of 135 | 92.6 / 95.6 | met (+3.0) |
| planned | right kind (first diagram = planned kind) | 108 of 134 | 112 of 134 | 80.6 / 83.6 | met (+3.0) |
| no plan, 60 asks | delivered | 54 | 54 | 90.0 / 90.0 | met (0.0) |
| no plan | valid first time | 44 of 60 | 38 of 60 | 73.3 / 63.3 | **not met** (-10.0; the line allows -3) |

## Read first

1. **On planned asks M3a is now as good as main or better, and cheaper.**
   - Delivered 134 against 134; valid first time 129 against 125; right kind 112 against 108.
   - The first call's input tokens fall from a mean of 3,977 to 2,664 (-33%); settled cost from US$0.430 to US$0.371.
   - Median ms is 2,149 against 2,234; p90 2,889 against 3,431.
   - In the first pass (on M2's tip, before M1's rescue) the planned asks missed: delivered 122 against 129. That family, a visual tagged with a kind name, is now read as a diagram on both arms (see "Rescued-tag events" below). Every planned ask whose first answer carried a kind-name tag was delivered, on both arms.
2. **On no-plan asks M3a's first answers are worse, in both passes.**
   - Valid first time was 38 against 44 now, and 40 against 48 in the first pass. Repairs were 22 against 16 now, and 20 against 12 then.
   - With no plan, BRANCH sends the same units of part 4 as main, regrouped by kind. Its first call has the same token count (mean 4,083.9 on both arms), so the regrouping is the only difference.
   - The extra refusals are mostly diagrams: `explanation_bad_diagram` 14 events against 7, and `explanation_bad_calculation` 4 against 2.
   - Delivered is equal (54 against 54) only because the repairs recover most of them.
3. **Every lost ask reached the dead fallback.** All 14 lost asks (BASE 7, BRANCH 7) failed both Gemini answers and then got the Fireworks 404. With a working second step each would have had a second model; Task B measured the candidates (checks/fallback-model/CANDIDATES.md).
4. **Picture answers are still lost in this harness.**
   - 10 of the 14 lost asks are no-plan asks whose answers were `picture` visuals: BASE 138, 140, 143, 145, 152, 157; BRANCH 143, 145, 150, 193. This harness draws no pictures, which is M3b's subject.
   - The other four: BRANCH 64 (planned) and BASE 71 (planned) ended with `explanation_bad_diagram` then `explanation_missing_visual`; BRANCH 161 and 194 (no plan, "what does softmax do?") ended with `explanation_bad_calculation`.
5. **One pass, as ordered.** The spread from one run to the next is not known: 45 of 195 asks differ between the arms in at least one of delivered, valid first time, planned kind, first diagram kind or repairs. The two passes agree on the no-plan direction, but their sizes differ (-13.3 and -10.0 per 100).

## Branch and offline proof

`feat/same-json-task2a-r2` at **ed2c195b64457098071a08cd99aa666b46a007fd**. It is local and not pushed; the worktree `C:/s/sj-3a-r2` is clean. It was cut from main **95e62082a** (release 172). It holds M3a's two commits, re-applied with their subjects unchanged:

| commit | what |
|---|---|
| a73d20fa6 | part 4 as a folder (a shared file and 23 entry files), `explanation-kinds.js`, wiring, the generated module regenerated with `npm run prompts:build:explanation`, one check-map row (from 45e01a433) |
| ed2c195b6 | `test/explanation-kinds.test.js`, the part 4 fixture, the test in the check-map rows (from 1cdbe3498) |

- **Diff:** `git diff --stat 95e62082a..HEAD` gives 35 files, +520 -25, the same totals as the first branch.
- **Conflicts:** two, both resolved without touching text.
  - The generated module was regenerated: 30 of 31 entries are identical to the first branch's; the other is main's `explanation-examples.md`, which carries release 171's declared block.
  - In `check-map.json`, main added a row next to the row M3a edits; both were kept.
- **Unchanged files:** the part 4 folder, `explanation-kinds.js`, `explanation-prompt.js`, the three tests and the fixture are byte-identical to the first M3a branch (`git diff 1cdbe3498 HEAD` over them is empty).
- **Request guard** against main (`guards.mjs` unchanged, 81 s, exit 0; `guards.json` checked by the lead):
  - 492 references, 742 prompts, 2,968 requests.
  - Identical 0, onlyPart4Differs 2,968, otherPartDiffers 0, refusedBoth 0.
  - No plan: sameMultiset, sameText and sameLength 742 of 742.
  - Planned: entriesEqualSchemaKinds 742, noNewWords 742; part 4 characters 5,207,356 before, 895,002 after.
- **Hashes:** ids 492 / 492; moved per field {schema 0, body 492, gemini 492, fireworks 492, props 0}; max Gemini properties 350 before and after. These are the same moves as the first build, because part 4 is regrouped even with no plan.
- **Suites**, each under the heavy lock:
  - control-plane: 5,101 tests, 5,088 pass, 5 fail. That is main's 5,089 / 5,076 / 5 plus the 12 new tests; the 5 failures are the known `rabbit-hole-prod-config.test.js` ones.
  - web: 7,704 / 7,676 / 0 fail, as on main.
  - check-map: 21 of 22 pass on both trees; the one failure is the same 34 unclassified files on both.
- **Fast path (`mvp-fast-path.mjs`):** a change to one part 4 `.md` file alone does not select `explanation-kinds.test.js`. The control-plane suite's pattern leaves out `.md` files. This gap is not new: main's own prompt `.md` files have it too. A `.md` edit committed with its regenerated module does select the test.

## The measurement

- **Harness:** the M3a harness, unchanged: `task2a/run-2a.mjs` with one comment line on top naming the new arms.
- **Plan and seeds:** the same `plan.json` (195 items: 135 planned and the first 60 no-plan asks); profile google-low; the same seeds.
- **Arms:** before = BASE = main 95e62082a, after = BRANCH = ed2c195b6. Each arm ran on its own `git archive` copy under `C:/s/same-json-run/task2a-r2-trees`.
- **Cost:** 390 runs, running total **US$1.2351 of the US$3.00 stop line**: settled ledger cost, plus reservations of unknown-cost calls, plus the planner estimate. It ran from 02:33 to 02:50 PM PT on 2026-12-02.

Profile google-low, a different seed for every ask (bench-<idx>-<rep>), the in-process same-JSON harness (the one of the M1 measurement, one change: an ask with planner:off runs with the planner off). BASE = main 95e62082a, release 172 (arm before), BRANCH = M3a rebuilt on it, ed2c195b6 (arm after). Asks: one pass of the gate benchmark's ask list (158 (set, id, depth) asks; the 23 flagged needsPicture are left out because this harness draws no pictures and the picture-only card is M3b): **135 planned asks** (planner on) and the first 60 of the same asks again with the **planner off**; 390 runs in all; settled cost US$1.235 (stop line US$5.00). The machine was not otherwise quiet, so the milliseconds compare the two arms (they alternate) and not other runs.

Columns: **delivered**; **valid first time** (the first author answer needed no repair); **repairs** (summed); **right kind** = delivered cards whose FIRST diagram is of the kind the planner chose (counted over the delivered cards that have a recorded planner kind and a diagram), and **any diagram of the planned kind**; **input tokens** = the ledger's input tokens of the first author call (mean) and of all author and repair calls (mean per ask); the planner is a model call of its own, so the planned kind can differ between the two arms for the same ask.

### Planned (planner on)

| arm | asks | delivered | lost | valid first time | repairs | right kind (first diagram) | any diagram of the planned kind | median ms | p90 ms | mean input tokens, first call | mean input tokens, all calls per ask | settled cost (US$) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BASE | 135 | 134 | 1 | 125/135 | 10 | 108/134 | 108/134 | 2234 | 3431 | 3977.3 | 4322.1 | 0.430 |
| BRANCH | 135 | 134 | 1 | 129/135 | 6 | 112/134 | 112/134 | 2149 | 2889 | 2663.7 | 2815.2 | 0.371 |

**Pass-line numbers, planned, per 100 asks** (BASE minus BRANCH for delivered and valid first time, BRANCH minus BASE for right kind; the order's line: delivered not below BASE by more than 1, valid first time not below BASE by more than 3, right kind not below BASE, and, in the order, median ms not above BASE is an M3 (old text) item that the reviewer's M3a text drops):

| number | BASE per 100 | BRANCH per 100 | difference (BRANCH - BASE) | line | met |
|---|---|---|---|---|---|
| delivered | 99.3 | 99.3 | 0.0 | not below BASE by more than 1 | yes |
| valid first time | 92.6 | 95.6 | 3.0 | not below BASE by more than 3 | yes |
| right kind (first diagram = planned kind) | 80.6 | 83.6 | 3.0 | not below BASE | yes |

### No plan (planner off)

| arm | asks | delivered | lost | valid first time | repairs | right kind (first diagram) | any diagram of the planned kind | median ms | p90 ms | mean input tokens, first call | mean input tokens, all calls per ask | settled cost (US$) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BASE | 60 | 54 | 6 | 44/60 | 16 | 0/0 | 0/0 | 2410 | 3957 | 4083.9 | 5255.0 | 0.209 |
| BRANCH | 60 | 54 | 6 | 38/60 | 22 | 0/0 | 0/0 | 2561 | 4571 | 4083.9 | 5686.1 | 0.225 |

**Pass-line numbers, noplan, per 100 asks** (BASE minus BRANCH for delivered and valid first time, BRANCH minus BASE for right kind; the order's line: delivered not below BASE by more than 1, valid first time not below BASE by more than 3, right kind not below BASE, and, in the order, median ms not above BASE is an M3 (old text) item that the reviewer's M3a text drops):

| number | BASE per 100 | BRANCH per 100 | difference (BRANCH - BASE) | line | met |
|---|---|---|---|---|---|
| delivered | 90.0 | 90.0 | 0.0 | not below BASE by more than 1 | yes |
| valid first time | 73.3 | 63.3 | -10.0 | not below BASE by more than 3 | NO |
| right kind | (no planner kind recorded: planner off) | | | | n/a |

### By set (delivered / valid first time / right kind, BASE then BRANCH)

| form | set | asks | BASE delivered | BRANCH delivered | BASE valid first time | BRANCH valid first time | BASE right kind | BRANCH right kind |
|---|---|---|---|---|---|---|---|---|
| planned | regression | 6 | 6 | 6 | 6/6 | 6/6 | 6/6 | 6/6 |
| planned | baseline | 23 | 23 | 23 | 19/23 | 21/23 | 22/23 | 23/23 |
| planned | aiml | 24 | 24 | 24 | 24/24 | 23/24 | 16/24 | 17/24 |
| planned | sequence | 3 | 3 | 3 | 2/3 | 3/3 | 3/3 | 3/3 |
| planned | content | 20 | 19 | 19 | 19/20 | 19/20 | 15/19 | 16/19 |
| planned | correct-svg | 42 | 42 | 42 | 39/42 | 40/42 | 39/42 | 40/42 |
| planned | illustrations | 17 | 17 | 17 | 16/17 | 17/17 | 7/17 | 7/17 |
| noplan | regression-noplan | 6 | 4 | 6 | 4/6 | 3/6 | 0/0 | 0/0 |
| noplan | baseline-noplan | 23 | 19 | 19 | 13/23 | 10/23 | 0/0 | 0/0 |
| noplan | aiml-noplan | 24 | 24 | 24 | 21/24 | 22/24 | 0/0 | 0/0 |
| noplan | sequence-noplan | 3 | 3 | 3 | 3/3 | 1/3 | 0/0 | 0/0 |
| noplan | content-noplan | 4 | 4 | 2 | 3/4 | 2/4 | 0/0 | 0/0 |

### Asks where the two arms differ (delivered, valid first time, planned kind, first diagram kind)

| idx | form | set | ask | depth | BASE: delivered / valid1 / planned kind / first kind / repairs | BRANCH: delivered / valid1 / planned kind / first kind / repairs |
|---|---|---|---|---|---|---|
| 10 | planned | baseline | what happens during mitosis? | balanced | yes / true / timeline / timeline / 0 | yes / true / flow / flow / 0 |
| 11 | planned | baseline | how does a bill become a law in the United States? | balanced | yes / false / flow / flow / 1 | yes / true / flow / flow / 0 |
| 20 | planned | baseline | how does merge sort work? | balanced | yes / false / tree / tree / 1 | yes / true / tree / tree / 0 |
| 22 | planned | baseline | how did the Roman Empire rise and fall? | balanced | yes / true / timeline / relationship / 0 | yes / false / timeline / timeline / 1 |
| 25 | planned | baseline | explain recursion | balanced | yes / false / tree / tree / 1 | yes / true / tree / tree / 0 |
| 45 | planned | aiml | what is batch normalization? | balanced | yes / true / transformation / flow / 0 | yes / true / transformation / transformation / 0 |
| 50 | planned | aiml | what is a random forest? | balanced | yes / true / tree / tree / 0 | yes / false / tree / tree / 1 |
| 55 | planned | sequence | how does a DNS lookup work? | balanced | yes / false / sequence / sequence / 1 | yes / true / sequence / sequence / 0 |
| 59 | planned | content | what does softmax do? | balanced | yes / true / transformation / bar-chart / 0 | yes / true / transformation / transformation / 0 |
| 64 | planned | content | what is the difference between precision and recall? | balanced | yes / true / matrix / matrix / 0 | NO / false / matrix / - / 1 |
| 71 | planned | content | what is a random forest? | balanced | NO / false / tree / - / 1 | yes / true / tree / tree / 0 |
| 75 | planned | content | how does tokenization work? | balanced | yes / true / transformation / transformation / 0 | yes / true / flow / flow / 0 |
| 91 | planned | correct-svg | how did the Roman Empire rise and fall? | detailed | yes / true / relationship / relationship / 0 | yes / true / timeline / timeline / 0 |
| 94 | planned | correct-svg | what is entropy? | detailed | yes / true / relationship / transformation / 0 | yes / true / relationship / relationship / 0 |
| 95 | planned | correct-svg | what is gini impurity | brief | yes / true / tree / tree / 0 | yes / false / tree / comparison / 1 |
| 99 | planned | correct-svg | what is cross entropy | balanced | yes / true / bar-chart / coordinate-plot / 0 | yes / true / coordinate-plot / coordinate-plot / 0 |
| 107 | planned | correct-svg | what is a learning rate schedule? | brief | yes / false / flow / flow / 1 | yes / true / flow / flow / 0 |
| 114 | planned | correct-svg | how are attention weights computed? | balanced | yes / false / token-links / token-links / 1 | yes / true / token-links / token-links / 0 |
| 133 | planned | illustrations | How does the transformer decoder avoid looking ahead at late | balanced | yes / false / token-links / heatmap / 1 | yes / true / token-links / heatmap / 0 |
| 137 | no plan | regression-noplan | how does the TCP handshake work? | balanced | yes / true / - / sequence / 0 | yes / false / - / - / 1 |
| 138 | no plan | regression-noplan | how is Earth's atmosphere structured? | balanced | NO / false / - / - / 1 | yes / true / - / layers / 0 |
| 140 | no plan | regression-noplan | how did the Roman Empire rise and fall? | balanced | NO / false / - / - / 1 | yes / false / - / flow / 1 |
| 141 | no plan | regression-noplan | what is entropy? | balanced | yes / true / - / transformation / 0 | yes / false / - / flow / 1 |
| 144 | no plan | baseline-noplan | how does the TCP handshake work? | balanced | yes / true / - / sequence / 0 | yes / false / - / - / 1 |
| 147 | no plan | baseline-noplan | TCP vs UDP: what's the difference? | balanced | yes / false / - / comparison / 1 | yes / false / - / - / 1 |
| 150 | no plan | baseline-noplan | how does compound interest grow money over time? | balanced | yes / false / - / - / 1 | NO / false / - / - / 1 |
| 151 | no plan | baseline-noplan | how do populations grow? | balanced | yes / false / - / - / 1 | yes / false / - / flow / 1 |
| 152 | no plan | baseline-noplan | how is Earth's atmosphere structured? | balanced | NO / false / - / - / 1 | yes / false / - / - / 1 |
| 155 | no plan | baseline-noplan | how does merge sort work? | balanced | yes / false / - / flow / 1 | yes / false / - / tree / 1 |
| 157 | no plan | baseline-noplan | how did the Roman Empire rise and fall? | balanced | NO / false / - / - / 1 | yes / false / - / - / 1 |
| 159 | no plan | baseline-noplan | what is entropy? | balanced | yes / true / - / comparison / 0 | yes / true / - / transformation / 0 |
| 160 | no plan | baseline-noplan | explain recursion | balanced | yes / true / - / flow / 0 | yes / false / - / flow / 1 |
| 161 | no plan | baseline-noplan | what does softmax do? | balanced | yes / false / - / bar-chart / 1 | NO / false / - / - / 1 |
| 164 | no plan | baseline-noplan | how do arrays and linked lists store data differently? | balanced | yes / true / - / comparison / 0 | yes / false / - / comparison / 1 |
| 169 | no plan | aiml-noplan | how does tokenization work? | balanced | yes / true / - / matrix / 0 | yes / true / - / flow / 0 |
| 174 | no plan | aiml-noplan | what is a vector database? | balanced | yes / false / - / flow / 1 | yes / true / - / coordinate-plot / 0 |
| 177 | no plan | aiml-noplan | how does dropout work? | balanced | yes / true / - / matrix / 0 | yes / false / - / matrix / 1 |
| 180 | no plan | aiml-noplan | what is batch normalization? | balanced | yes / true / - / transformation / 0 | yes / true / - / matrix / 0 |
| 182 | no plan | aiml-noplan | what does a neural network look like? | balanced | yes / false / - / - / 1 | yes / false / - / relationship / 1 |
| 184 | no plan | aiml-noplan | what is quantization? | balanced | yes / true / - / matrix / 0 | yes / true / - / flow / 0 |
| 185 | no plan | aiml-noplan | what is a random forest? | balanced | yes / false / - / flow / 1 | yes / true / - / flow / 0 |
| 189 | no plan | sequence-noplan | how does the TCP handshake work? | balanced | yes / true / - / sequence / 0 | yes / false / - / sequence / 1 |
| 190 | no plan | sequence-noplan | how does a DNS lookup work? | balanced | yes / true / - / sequence / 0 | yes / false / - / flow / 1 |
| 193 | no plan | content-noplan | what is cross entropy | balanced | yes / true / - / coordinate-plot / 0 | NO / false / - / - / 1 |
| 194 | no plan | content-noplan | what does softmax do? | balanced | yes / false / - / bar-chart / 1 | NO / false / - / - / 1 |

45 of 195 asks differ in at least one of these five fields; the model, the planner and the seed are the same, the text of part 4 is the only change the branch makes, and a provider answers differently from one call to the next, so some difference is noise.

### Refusal events by arm (counts of events, not asks)

| arm | form | event | count |
|---|---|---|---|
| BASE | no plan | explanation_bad_calculation | 2 |
| BASE | no plan | explanation_bad_diagram | 7 |
| BASE | no plan | explanation_missing_visual | 12 |
| BASE | no plan | required_visual_missing | 1 |
| BASE | planned | explanation_bad_diagram | 9 |
| BASE | planned | explanation_bad_token | 1 |
| BASE | planned | explanation_missing_visual | 1 |
| BRANCH | no plan | explanation.body | 1 |
| BRANCH | no plan | explanation_bad_calculation | 4 |
| BRANCH | no plan | explanation_bad_diagram | 14 |
| BRANCH | no plan | explanation_missing_visual | 8 |
| BRANCH | no plan | required_visual_missing | 1 |
| BRANCH | planned | explanation.visuals | 1 |
| BRANCH | planned | explanation_bad_diagram | 5 |
| BRANCH | planned | explanation_missing_visual | 1 |

## Diagnostics the order asks for

### Both passes side by side

The first pass (2026-11-30): BASE = M2's tip 547ac84d8, BRANCH = M3a 1cdbe3498 (checks/same-json/task-2a/REPORT.md). This pass: BASE = main 95e62082a (release 172, with M1's rescue), BRANCH = M3a rebuilt on it, ed2c195b6. The same 195 asks, harness and seeds.

| form | arm | delivered, first pass | delivered, this pass | valid first time, first pass | valid first time, this pass | repairs, first pass | repairs, this pass |
|---|---|---|---|---|---|---|---|
| planned | BASE | 129 of 135 | 134 of 135 | 121 | 125 | 14 | 10 |
| planned | BRANCH | 122 of 135 | 134 of 135 | 114 | 129 | 21 | 6 |
| no plan | BASE | 55 of 60 | 54 of 60 | 48 | 44 | 12 | 16 |
| no plan | BRANCH | 55 of 60 | 54 of 60 | 40 | 38 | 20 | 22 |

### Rescued-tag events, by tag

`rescuedVisual` (M1's rescue, on both arms now): a visual tagged with a kind name that carries a diagram spec, read as a diagram. One event per rescued visual.

| tag | planned, BASE | planned, BRANCH | no plan, BASE | no plan, BRANCH |
|---|---|---|---|---|
| bar-chart | 1 | 1 | 0 | 0 |
| block-stack | 4 | 1 | 0 | 0 |
| coordinate-plot | 0 | 2 | 0 | 0 |
| flow | 0 | 1 | 0 | 0 |
| matrix | 3 | 1 | 0 | 0 |
| sequence | 0 | 0 | 0 | 4 |
| token-links | 0 | 1 | 0 | 0 |
| transformation | 0 | 1 | 0 | 0 |
| tree | 0 | 1 | 0 | 0 |
| **all** | 8 | 9 | 0 | 4 |

Asks with at least one rescue: planned BASE 8; planned BRANCH 9; no plan BASE 0; no plan BRANCH 3. Of those, delivered: planned BASE 8; planned BRANCH 9; no plan BASE 0; no plan BRANCH 3.

### First answers tagged with a kind name, per arm

The `k` tags Gemini wrote in each ask's first raw author answer (`rawGoogle[0]`); a tag other than `diagram`, `spec` or `picture` is a kind name. Counted per ask; the tags are counted once per visual.

| form, arm | asks | first answer has a kind-name tag | the tags (visuals) | of those asks: delivered | of those asks: valid first time |
|---|---|---|---|---|---|
| planned, BASE | 135 | 8 | bar-chart 1, block-stack 4, matrix 3 | 8 | 8 |
| planned, BRANCH | 135 | 9 | bar-chart 1, block-stack 1, coordinate-plot 2, flow 1, matrix 1, token-links 1, transformation 1, tree 1 | 9 | 9 |
| no plan, BASE | 60 | 0 | - | 0 | 0 |
| no plan, BRANCH | 60 | 3 | sequence 3 | 3 | 0 |

### Input tokens per request

From the in-memory ledger (`usage_attempts.input_tokens`), per author request: the first call of each ask and each repair call.

| form, arm | first calls | first call: mean | median | p90 | max | repair calls | repair: mean | median | p90 |
|---|---|---|---|---|---|---|---|---|---|
| planned, BASE | 135 | 3977.3 | 3961 | 4238 | 4385 | 10 | 4655.1 | 4633 | 4834 |
| planned, BRANCH | 135 | 2663.7 | 2685 | 2996 | 3465 | 6 | 3409.0 | 3341 | 3863 |
| no plan, BASE | 60 | 4083.9 | 4076 | 4303 | 4542 | 16 | 4391.6 | 4259 | 4791 |
| no plan, BRANCH | 60 | 4083.9 | 4076 | 4303 | 4542 | 22 | 4369.6 | 4265 | 4694 |

## Every lost BRANCH ask, verbatim

7 BRANCH asks without a card. Each block: idx, arm, form, set, id, depth, error code, failure message, attempts, then the events array exactly as recorded (from `report-2a-r2.mjs`).

### idx 64, BRANCH, planned, content, , balanced

prompt: what is the difference between precision and recall?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card must keep one to three visuals; every diagram was invalid and none could be rebuilt in its own kind from its labels."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "explanation_matrix_coerced",
  "action": "left",
  "diagram": "matrix",
  "reason": "the diagram does not validate after the coercion: diagram.rows.0.cells, diagram.rows.1.cells, diagram.rows.0.cells"
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_bad_diagram: the rh-diagram spec is not valid (diagram.rows.0.cells: The number of cells must match the number of columns; diagram.rows.1.cells: The number of cells must match the number of columns; diagram.rows.0.cells: The number of cells must match the number of columns)"
 },
 {
  "event": "explanation_matrix_coerced",
  "action": "left",
  "diagram": "matrix",
  "reason": "the diagram does not validate after the coercion: diagram.rows.0.cells, diagram.rows.1.cells, diagram.rows.0.cells"
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card must keep one to three visuals; every diagram was invalid and none could be rebuilt in its own kind from its labels."
 }
]
```

### idx 143, BRANCH, no plan, baseline-noplan, , balanced

prompt: how does photosynthesis work?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

### idx 145, BRANCH, no plan, baseline-noplan, , balanced

prompt: what happens during mitosis?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

### idx 150, BRANCH, no plan, baseline-noplan, , balanced

prompt: how does compound interest grow money over time?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

### idx 161, BRANCH, no plan, baseline-noplan, , balanced

prompt: what does softmax do?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_bad_calculation: the diagram has no variables list (write the variables as the example does)"]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_bad_calculation: the diagram has no variables list (write the variables as the example does)"
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_bad_calculation: the diagram has no variables list (write the variables as the example does)"
 }
]
```

### idx 193, BRANCH, no plan, content-noplan, , balanced

prompt: what is cross entropy

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

### idx 194, BRANCH, no plan, content-noplan, , balanced

prompt: what does softmax do?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_bad_calculation: the diagram has no variables list (write the variables as the example does)"]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_bad_calculation: the diagram has no variables list (write the variables as the example does)"
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_bad_calculation: the diagram has no variables list (write the variables as the example does)"
 }
]
```

## Parked

The order says: if the pass line is not met, stop and write the parked.md entry, because this is M3a's second candidate. The entry was added to `docs/features/explain/parked.md` on a docs-only branch off main, `docs/explain-parked-m3a`, pushed (that file lives on main, which this session does not push). Its text is below. M3b and M3c stay parked until M3a is released, as the order of 2026-12-02 decided, so they stay parked too.

```
## M3a: a planned card is sent only its kinds' entries of part 4 (same-JSON spec task 2)

- Parked on 2026-12-02, by the owner's order of that day ("a second miss parks it"), after its two candidates. Neither met the pass line: per 100 asks, delivered not below main by more than 1, valid first time not below by more than 3, right kind not below.
  - Candidate 1, on M2's first tip 547ac84d8 (2026-11-30): missed on both forms.
    - Planned: delivered 122 of 135 against 129, valid first time 114 against 121.
    - No plan: valid first time 40 of 60 against 48.
  - Candidate 2, rebuilt on main 95e62082a (release 172) as `feat/same-json-task2a-r2` ed2c195b6 (2026-12-02).
    - Planned met the line: delivered 134 against 134, valid first time 129 against 125, right kind 112 against 108.
    - No plan missed: valid first time 38 of 60 against 44.
- Why it missed: with no plan, the branch sends the same part 4 sentences, regrouped by kind. In both passes Gemini's first answers to that text needed more repairs (20 against 12, then 22 against 16), mostly `explanation_bad_diagram`.
- What it would have bought: on a planned card, the first call's input tokens fall by a third (2,664 against 3,977 on average) and the cost by about 14%.
- Evidence: `docs/features/explain/checks/same-json/task-2a/REPORT.md` and `REPORT-2.md` on `film/evidence`.
- The code: `feat/same-json-task2a` at 1cdbe3498 and `feat/same-json-task2a-r2` at ed2c195b6, both local (not pushed).
- M3b and M3c wait for M3a, so they stay parked too.
- Not built or measured: a candidate that narrows part 4 only for a planned card and sends main's text when there is no plan.
- To un-park: the owner's decision.
```

## Not checked

- **A second pass.** The spread from one run to the next is not known.
- **Delivered cards.** None was looked at or judged beyond the server's own checks; `body` is in results-2.jsonl.
- **Pictures.** The no-plan asks whose answers are `picture` visuals cannot be delivered in this harness, on either arm.
- **A working fallback model.** All 14 lost asks ended on the Fireworks 404, so the measurement says nothing about how a fallback would change either arm.
- **The cause of the no-plan drop.** It is shown here only as counts of refusal events. No ask was replayed to find it.
- **Only Gemini's own steps were measured.** The planner is a separate model call, so the planned kind can differ between the arms for the same ask.
- **The 13 mutation checks of the first report** were not re-run, and no independent verifier reviewed this rebuild.
- **The branch was not pushed and its CI was not run.** It is parked, so no release was prepared.

## Files beside this report

- **Results:** `results-2.jsonl` (390 runs) and `run-2.log`.
- **Harness and reports:** `run-2a-r2.mjs` (the harness, with its comment line naming the arms), `report-2a-r2.mjs` (the first pass's report builder, with only its arm names changed) and `diag-6.mjs` (the diagnostics above).
- **The rebuild's offline proof:** `guards-2.json` and the builder's logs `rebuild-2/`. The two suite logs (1.3 MB and 0.8 MB) are not copied; they stay in `C:/s/sj-3a-r2-out`.
