# M3a (spec task 2, rules 1 to 5, no new text): only the chosen kinds' entries of part 4 (feat/same-json-task2a)

Written by the lead on 2026-11-30 from the builder lane's report, an independent verifier's report, and the measurement run by the lead. Nothing is released and nothing was prepared for release.

**Pass line (per 100 asks: delivered not below BASE by more than 1; valid first time not below BASE by more than 3; right kind not below BASE): NOT MET.**

| form | number | BASE (M2 tip) | BRANCH (M3a tip) | per 100: BASE / BRANCH | line |
|---|---|---|---|---|---|
| planned, 135 asks | delivered | 129 | 122 | 95.6 / 90.4 | **not met** (-5.2; the line allows -1) |
| planned | valid first time | 121 of 135 | 114 of 135 | 89.6 / 84.4 | **not met** (-5.2; the line allows -3) |
| planned | right kind (first diagram = planned kind) | 108 of 129 | 104 of 122 | 83.7 / 85.2 | met (+1.5) |
| no plan, 60 asks | delivered | 55 | 55 | 91.7 / 91.7 | met |
| no plan | valid first time | 48 of 60 | 40 of 60 | 80.0 / 66.7 | **not met** (-13.3; the line allows -3) |

Per the reviewer's rule (never change code after a measurement to reach a pass line) nothing was changed after this run; the report stops here for the reviewer.

## Read first

1. **The main lost-ask family is a visual tagged with a kind name instead of "diagram".** Of the 29 lost asks (BASE 11, BRANCH 18), 28 end with `explanation_missing_visual` after two author answers (the 29th, BRANCH ask 120, with `explanation_bad_token`). In **19** of the 29 the visual's `k` tag is a kind name in both answers (BRANCH planned 11: asks 26, 27, 45, 64, 97, 109, 118, 119, 129, 131, 132; BASE planned 5: 94, 101, 117, 128, 131; BRANCH no plan 3: 176, 177, 189; the tags are `matrix`, `transformation`, `layers`, `coordinate-plot`, `block-stack`, `bar-chart`, `sequence`, `transform`); 7 are `picture` answers on planner-off asks (item 3); 3 carry the `diagram` tag and fail otherwise (BASE 64 and BRANCH 93 with `explanation_bad_diagram` then `explanation_missing_visual`, BRANCH 120 with `explanation_bad_token`). The same mis-tag family is what the M1 branch (`feat/same-json-four`, release 171) rescues. **It is more frequent on BRANCH:** first answers with a mis-tagged visual: planned 11 of 135 on BRANCH against 5 of 135 on BASE; no plan 5 of 60 against 0 of 60. That is a count, not an explanation; the text of part 4 is the only change the branch makes, and the reason for the rise (fewer kind entries in the request) is a hypothesis nobody tested.
2. **An offline count by rule, not a measurement.** Applying M1's rescue rule (`rescuedVisualTag` of feat/same-json-four at 08eab4313) to the recorded raw first answers (`inspect-rescue-sim.mjs`, no model call): of the 13 lost BRANCH planned asks, 11 hold a visual that rule reads as a diagram (BASE planned: 5 of 6 lost); of the 5 lost BRANCH no-plan asks, 3 (BASE no plan: 0 of 5; 2 delivered BRANCH no-plan cards also held one). If those visuals had been read as diagrams the other checks would still apply (a rescued diagram can still be refused), so this bounds what the rescue could change; it does not say what it would change. **Neither arm of this run contains the rescue.**
3. **The planner-off asks include `picture` answers that this harness cannot draw.** Of the 10 lost no-plan asks 7 are `picture`-tagged answers (BASE 5: asks 136, 138, 140, 145, 152; BRANCH 2: 143, 145; ask 145 is lost in both arms), the case the harness has no picture generator for and M3b is about. They fall on both arms; I did not remove them.
4. **The Fireworks fallback model is still not available** (NOT_FOUND on every call: see the M1 report, "Read first" item 1), so every ask that Gemini failed on twice ended without a card, in both arms. The run therefore measures Gemini's two answers per ask and nothing behind them.
5. **No repeat of this pass was made.** The run-to-run spread of this harness is not known (55 of 195 asks differ between the arms in at least one of delivered, valid first time, planned kind, first diagram kind or repairs, with the same model, planner and seed; some of that is the provider's own variation). A second pass of the same plan costs about US$1.3 and is inside the order's stop line (US$1.26 spent of US$5.00); I did not run it: the reviewer decides whether a repeat, a different base, or a stop is wanted.
6. **What the branch buys, measured.** Input tokens of the first author call, planned: BASE mean 3,969.2, BRANCH 2,657.8 (-1,311, -33%); all calls per ask 4,438.5 against 3,157.9; settled cost of the planned form US$0.437 against US$0.400 (-8.5%). On no plan the first call is the same size (4,074.6 on both: the text is regrouped, not shortened), and BRANCH made more repairs (20 against 12), so its all-calls figure rose (4,952.8 to 5,532.8). Median ms planned 2,239 against 2,247; p90 3,544 against 3,792; no plan 2,394 against 2,633.

## Branch and commits

`feat/same-json-task2a` at **1cdbe3498f18dcabaec98ce698ed0be98fe7bbbe** (local; **not pushed**), cut from M2's tip `547ac84d8` (spec task 1). Two commits, plain messages, no trailers; `git diff --stat 547ac84d8..HEAD`: 35 files, +520 -25.

| commit | what |
|---|---|
| 45e01a433 | part 4 is a folder: `explanation-kinds-shared.md` and 23 `explanation-kind-<kind>.md` files (24 files, 8,503 text characters in all), `src/explanation-kinds.js`, wiring in `explanation-prompt.js`, `explanation-references.js` (`allowedKinds`), `learn-artifact.js`, `learn-primitives.js`, the generated module, a check-map row |
| 1cdbe3498 | `test/explanation-kinds.test.js` (12 tests; about 70 s with the 742-prompt test, 27 s on the verifier's run), two M2 tests updated (`explanation-prompt-files.test.js`: the file list and heading owner; `explanation-token-links-contract.test.js`: reads `explanationKindsText`), the new test added to 7 check-map rows |

The old `explanation-diagram-kinds.md` is renamed to the oracle fixture `test/fixtures/explanation-part4-before-task2.txt` (7,018 characters, byte-identical to M2's assembled part 4, confirmed by the verifier).

## How it works

- **Files.** The folder holds exactly today's units, each once and verbatim. Shared blocks: heading, spec, kinds-lead, ids, labels, more-lead, several, schema. Entry blocks: `clause` (the kind's clause of a list, no closing punctuation) and `sentences` (whole sentences, one per line). Kinds with a file: the 17 of the Kinds list, the 4 of "Additional teaching layouts" (heatmap, sample-set, histogram, box-plot), plus block-stack and token-links (their one existing sentence each, no new text). **Tensor has no file and no entry** (the schema has 24 diagram kinds, not 25: the 23 plus tensor); a card that allows only tensor gets the shared lines (404 characters); a test pins `schema kinds minus files = ['tensor']`.
- **Splitter** (in the test: `splitUnits`, `serialize`). A text is cut into units: the heading line, a lead ("Kinds:" or "Additional teaching layouts:"), a clause of a list, a sentence. A sentence ends at a period, one space and a capital letter (`(?<=\.) (?=[A-Z])`) or at the end of the text. Separators belong to no unit ("\n" after the heading, " " between sentences and after a lead, ", " or "; " between clauses, "." after the last clause); they stay in code as joining characters, as in M2.
- **Mark syntax.** `{% when kind-a kind-b %}text{% endwhen %}` keeps the text when at least one named kind is allowed (or when there is no plan). It occurs nowhere else (`git grep '{% when'` and `endwhen` hit only `explanation-kinds.js`, `explanation-prompt.js`, the generated module, the 4 .md files that carry marks and the new test; today's text has no `{%`); a mark that names a non-kind throws at import; a mark never reaches a request.
- **Documented no-plan order** (`explanationKindsText()`): heading and one paragraph joined by single spaces; the spec sentence; "Kinds:" plus the clauses of the 17 list kinds in today's list order; the IDs sentence, then the Labels sentence; "Additional teaching layouts:" plus heatmap, sample-set, histogram, box-plot joined by "; "; the sentences of each entry in `KIND_ORDER` (flow 2, tree 3, relationship, coordinate-plot, bar-chart, block-stack, token-links); the 3 several-kind sentences in file order; the schema sentence. Today's order after the Kinds list was: the binary-tree sentence, Additional teaching layouts, coordinate-plot, bar-chart, timeline+matrix, tree layouts, tree operation, relationship, flow fork, block-stack, token-links, flow verbs, panels, compositions, schema. The no-plan text keeps the same 41 units and the same 7,018 characters; the verifier measured that the first 5,200 characters (74%) are identical to today's text and 6 of 41 units move (614 of 6,957 unit characters, 8.8%): Concurrent preprocessing (104), Start action labels (41), For a binary tree (81), Use coordinate-plot (174), Use grouped or stacked bar-chart (80), Use a scaled-lanes timeline (134); no wording differs. (The reviewer's order 5 says "no plan gets every entry in today's fixed order": the entries are in today's kind order and the sentences are regrouped by entry, as the spec allows: "apart from the order of its sentences".)
- **Wiring.** `EXPLANATION_GUIDANCE` ends with `explanationKindsText()` (every entry); `PHASE02_DIAGRAM_GUIDANCE` is gone (the closing block is inside the folder now). In `prepareArtifactAuthorRequest`, after the schema bundle is cut, `t.description = narrowKindsText(t.description, allowedKinds(t.input_schema))`; the text is replaced only if the whole part 4 occurs exactly once in the description. `allowedKinds(schema)` (explanation-references.js) returns the kinds of the narrowed union (`narrowedKinds`, the list Gemini already reads) plus the leaf kinds inside the comparison's panels and the transformation's states, and null if the schema was not narrowed (then every entry is sent). Text and schema cannot disagree: the text is read off the cut schema. The fallback step, the repair and Gemini build from the same body, so they carry the same part 4 (the verifier: 309 of 309 chains have the same part 4 in the first Gemini request, the repair, the fallback and the fallback repair).

## Offline proof (no provider call)

- **Request guard** against M2's tip (`guards.json`; builder's run, 214 s; re-run by the verifier, same counts verbatim): 492 references, 742 prompts, **2,968 requests** (Gemini and fallback, no plan and planned with seed bench-1-1, balanced depth): identical 0 (every request has a reordered part 4), **onlyPart4Differs 2,968**, otherPartDiffers 0, refusedBoth 0; partsThatDiffer {"diagram kinds": 2968}: parts 1 to 3, 5 to 8, the examples and the whole `response_format` are byte-identical on all 2,968. No plan: sameMultiset 742/742, sameText 742/742 (equals `explanationKindsText()`), sameLength 742/742. Planned: entriesEqualSchemaKinds 742/742, textEqualsKindsText 742/742, mismatch none. noNewWords 742/742. Planned part 4 characters: total 5,207,356 to 895,002 (per request min 404, p50 863, p90 1,562, max 3,628, mean 1,206); system characters over all 2,968 requests 52,043,658 to 43,418,950. 42 prompts belong to two-panel references (their own kind `panels`, which no plan can name): the guard and the 742-prompt test plan `comparison` for them.
- **Hashes** (`h-base.json`, `h-branch.json`; the verifier's own run is byte-identical): ids 492 / 492, moved per field {schema 0, body 492, gemini 492, fireworks 492, props 0}; max Gemini properties 350 before and after (body, Gemini and Fireworks hashes move on all 492 ids because part 4 is reordered even with no plan).
- **Suites** (builder's logs, each run alone under the heavy lock): control-plane 5,053 tests, 5,040 pass, 5 fail (the known five of `rabbit-hole-prod-config.test.js`, red on main), 8 skipped (that is M2's 5,041 + 12 new tests); web 7,659 tests, 7,631 pass, 0 fail, 27 skipped, 1 todo; `scripts/ci/check-map.test.mjs` 22 tests, 21 pass, the one red is the 34 unmapped files of main, none new (the verifier's own computation: 34 at M2's tip and at HEAD, the same set; the diff adds one row and the test to six rows); `inline-ai-annotation` 4/4; the 14 explanation test files that touch part 4 153/153. The verifier could not reproduce the suite counts on its partial copy (so they rest on the builder's logs); it ran `explanation-kinds.test.js` 12 of 12, `explanation-prompt-files.test.js` 6 of 6, `explanation-token-links-contract.test.js` 1 of 1.
- **Tests added** (`test/explanation-kinds.test.js`, 12): the splitter is lossless on today's text; the stored pieces equal today's units as a multiset, each exactly once, and reassemble in today's order to today's text byte for byte; the no-plan text has the same units, the documented order and the same length; a planned card gets the shared lines plus exactly the allowed entries (24 kinds alone, 10 pairs); tensor has no entry; the marks inventory and each mark's cut-whole behaviour; the loader and `keepWhen`; the mark syntax occurs only in the allowed files; the files and the schema agree; request level (planned bar, two offered, comparison, transformation and tensor plans for Gemini, Fireworks and a repair body; parts before part 4 identical; the tool route un-narrowed; a picture-only plan left as today); `narrowKindsText` requires part 4 exactly once; all 742 prompts planned (entries sent = kinds the test's own walker finds in that request's schema, independent of `allowedKinds`) plus 74 no-plan requests. 13 throwaway mutations were each caught (a sentence stored twice, a word changed, a word dropped, selection ignoring the allowed set, marks ignoring it, a mark removed, a mark naming "flwo", wiring removed, `allowedKinds` forgetting panel and state kinds (caught only by the 742-prompt test), the Kinds list joined with ";", KIND_ORDER swapped, a tensor file with new words, the timeline+matrix mark naming only timeline); the verifier did not re-run them. The fallback and repair equality inside the request test has no mutation of its own (the verifier proved it by its own 309 chains).

## Part 4 characters before and after (the order's table)

Part 4 of the planned request of each kind alone, on a question no stored reference matches (a matched reference overrides the plan's kind: the first try on the top-k question hit that; the script asserts the planned kind), and the whole Gemini system message. Before: 7,018 for every kind; the system message before: 15,658 to 15,920.

| request | part 4 before -> after | system message after |
|---|---|---|
| top-k, no plan | 7,018 -> 7,018 | 18,219 -> 18,219 |
| top-k, planned bar-chart (the reference steers to bar-chart) | 7,018 -> **756** | 16,278 -> **10,016** |
| flow | 1,363 | 10,189 |
| comparison | 820 | 9,539 |
| timeline | 607 | 9,293 |
| sequence | 692 | 9,517 |
| matrix | 622 | 9,333 |
| layers | 458 | 9,122 |
| cycle | 578 | 9,218 |
| figure | 912 | 9,605 |
| tree | 863 | 9,585 |
| relationship | 847 | 9,624 |
| transformation | 936 | 9,803 |
| argument | 536 | 9,314 |
| number-line | 640 | 9,390 |
| coordinate-plot | 1,562 | 10,464 |
| bar-chart | 756 | 9,431 |
| t-account | 559 | 9,266 |
| waterfall | 536 | 9,232 |
| heatmap | 485 | 9,213 |
| sample-set | 507 | 9,276 |
| histogram | 474 | 9,179 |
| box-plot | 488 | 9,218 |
| block-stack | 487 | 9,252 |
| token-links | 523 | 9,236 |
| tensor (no file: the shared lines only) | 404 | 9,089 |

Pairs of offered kinds (part 4 / system message): flow or tree 1,884 / 10,774; bar-chart or coordinate-plot 2,042 / 10,792; cycle or relationship 1,014 / 9,726; timeline or matrix 683 / 9,435; comparison or transformation 1,092 / 9,885; histogram or box-plot 529 / 9,302; sequence or flow 1,644 / 10,533; figure or layers 959 / 9,718; argument or comparison 945 / 9,793; tree or flow 1,884 / 10,670. File sizes (text characters as bundled): shared 1,314 (404 of them sent to every card); argument 157; bar-chart 415; block-stack 119; box-plot 87; comparison 188; coordinate-plot 1,389; cycle 199; figure 533; flow 1,064; heatmap 84; histogram 73; layers 79; matrix 108; number-line 261; relationship 506; sample-set 106; sequence 313; t-account 180; timeline 93; token-links 155; transformation 304; tree 619; waterfall 157; total 8,503.

**Why top-k comes out at 756, not the spec's "about 900":** flow's label limits (38 characters) and the binary-tree sentence (83 including its space) are in their kinds' entries, because rule 1 says an entry holds everything today's text says about its kind, "the label line" included; the spec's own per-kind figures leave both in the shared lines. Keeping them shared gives 756 + 38 + 83 = 877, which matches "about 900".

## The lists (the order's items 3 and 6)

**(a) Sentences about two or more kinds** (stored once in the shared file with the mark; sent whole when at least one of the kinds is allowed; none cut):
1. "Use a scaled-lanes timeline for numeric time windows, cutoffs, availability and TTL, and a teaching matrix for highlighted data cells." (mark: timeline matrix)
2. "Use comparison visual panels for actual diagrams on coordinated axes, and transformation visual states when showing how the same records or points change." (mark: comparison transformation)
3. "These compositions contain only bounded leaf diagrams; never nest comparisons or transformations." (mark: comparison transformation)

Wording a cut would need (every cut is a pure deletion with no changed word, except where noted): sentence 1, timeline only: "Use a scaled-lanes timeline for numeric time windows, cutoffs, availability and TTL."; matrix only: "Use a teaching matrix for highlighted data cells." Sentence 2, comparison only: "Use comparison visual panels for actual diagrams on coordinated axes."; transformation only: "Use transformation visual states when showing how the same records or points change." Sentence 3, comparison only: "...never nest comparisons." and transformation only "...never nest transformations." **The verifier notes that this one needs changed words (the plural "These compositions"), so it must stay whole.** Implementing the cuts needs an all-of mark, because the joint ", and a " / ", and " must stay only when both kinds are allowed and the marks here are any-of: new mark machinery, not new words; an owner call. With a one-of-two subset the kept sentence still names the kind the card cannot use (by design and by the order).

**(b) Sentences that point to another kind (rule 5), marked inside their entry** (the span includes its own separator and goes when none of its kinds is allowed):
1. flow: "use cycle or relationship for a loop; " (mark: cycle relationship); cut with its "; ", so "...an outcome has none; a fork starts parallel paths..." remains; it stays whole if only one of cycle or relationship is allowed (a cut there would be the pure deletion "use relationship for a loop" or "use cycle for a loop").
2. coordinate-plot: "if the x values are categories or indices (folds, classes, models, runs), use a bar-chart (grouped when comparing series), not a line; " (mark: bar-chart).
3. tree, closing sentence: "; an optional flow can explain additional steps but cannot replace it" (mark: flow); without flow it reads "An operation on a binary tree or BST must show the structure itself."
Also marked, a kind-owned span rather than a pointer: the shared Labels sentence's ", flow node label 60 and edge label 30" (mark: flow). Seven marks in all, pinned in a test. The verifier's scan of every unit for other kind names found 12 hits, 11 inside a mark naming the hit kind and 1 unmarked ("reciprocal or cyclic allowed" in the relationship clause: the adjective for a loop of links, not a pointer to the kind cycle).

**(c) Assignments that needed judgement:** (1) the flow label limits sit inside the shared Labels sentence as a flow-marked span (the alternative: unmarked shared text, +38 characters on every card); (2) "For a binary tree use kind "tree" with layout "binary"; give each child its side." goes to the tree entry (the spec's size figures count it as shared; the alternative adds 83 characters to every card); (3) "Kinds:" and "Additional teaching layouts:" are in the shared file and sent only if at least one clause of their list is sent; (4) "IDs start with a letter." is shared; (5) "Follow the tool schema and the selected reference JSON for exact fields; no invented kind, SVG, CSS, colour or position fields." is shared, as the spec says; (6) the closing sentences go to: coordinate-plot ("Use coordinate-plot for regression, ..."), bar-chart ("Use grouped or stacked bar-chart ..."), tree ("Tree hierarchy, binary and dendrogram ..."), relationship ("Connected feedback and lineage use relationship layout graph."), flow ("Concurrent preprocessing, ensembles and store branches use flow fork/merge roles, not decision diamonds." and "Start action labels in a flow with verbs."), block-stack ("Name block-stack components, ..."), token-links ("For token-links, show ..."); (7) the clause boundary between relationship and transformation falls after "link" ("...a placeholder such as input, output, compare, link, transformation for before and after (..."), so relationship's clause ends with "link" when sent alone, as today's sentence reads.

## Differences from the spec or the brief (nothing chosen silently)

1. The brief says 25 kinds on main; the schema has 24 diagram kinds (the planner and the spec say 24). The schema's 24 are used.
2. Top-k's part 4 is 756 characters, not about 900 (above).
3. Spec rule 2 names panels and states only; the schema also nests flow, tensor and layers inside a block-stack. Only comparison panels and transformation states are counted (a `ponytail:` comment), so a block-stack card does not get flow or layers entries. The verifier adds that **this leaf-kind path of `allowedKinds` is never reached by a real request today** (in the fast-chain bundles the planned comparison branch has only "columns" and the transformation branch no states; in the tool-route schema, where panels exist, nothing is narrowed); it is correct on the verifier's synthetic schemas (the full schema cut to comparison, transformation, comparison plus flow: `allowedKinds` equals the verifier's walker restricted to the 24 kinds) but untested end to end.
4. The narrowing applies only where the schema is cut (the fast-chain bundle). The verifier: the tool route (no fast-chain profile) carries every entry in 147 of 147 requests; no plan, planner failed and picture-only plans (and physical figure, two pictures) send all 23 entries against a core-9 schema (72 Fireworks mismatches, all in those shapes); picture+diagram plans narrow normally; Gemini's entries are never fewer than its schema kinds (0 of 618) and are a strict superset in 72 requests (the unplanned and picture shapes), equal in all 546 planned ones.
5. A picture-only plan still gets every entry (that is M3b, rule 6, untouched).
6. Gemini's own schema is cut further than the bundle (it drops the panel and state forms, and the new kinds unless named); the text follows the bundle, so for Gemini it can be a superset of that schema, never a subset.
7. `explain-celeris-dev.js` `withFlowRules` (dev arm `EXPLAIN_DEV_FLOW_RULES=true` only) throws when the flow clause is absent from the guidance; a planned non-flow card now has none. Not run in production.
8. The brief pairs the 3x gate with commit c0e8f365a; that commit is an unrelated web log-axis fix. The gate is the run whose stack commit is c0e8f365a (below).
9. Parts 1 to 3 are identical between M2 and the branch, but not between planned and unplanned requests (two variants of the numbers section: the "You choose the inputs..." sentence), on M2 as well.

## The gate benchmark's ask list (where it lives; what was run)

The run is `C:/s/spec/benchmarks/explain-bench/2026-11-09T134635-118-3x-gate-c0e8f365a-fresh-ledger/` (stack tree `C:\s\explain-117g`, commit c0e8f365a, bench commit af867d04a8; settings SMALL_ENV=dev, EXPLANATION_MODEL_PROFILE=google-low, EXPLANATION_PLANNER=jev, EXPLANATION_INTERACTIONS=true; 3 runs, cap US$10, spent US$2.1326, 474 cards). The asks live in `scripts/explain-bench/sets/<set>.json`: regression 6, baseline 42, aiml 28, sequence 3, content 20 (no depth), correct-svg 14 at overview, standard and deep (42), illustrations 17 at standard = **158 asks (set, id, depth) in one pass**. **What was run here:** the 23 asks flagged `needsPicture` (19 baseline, 4 aiml) are left out because the in-process harness draws no pictures: **135 planned asks**, then the first 60 of those again with the planner off (regression 6, baseline 23, aiml 24, sequence 3, content 4) = 195 items, 390 runs for the two arms. The harness is the same-JSON harness of the M1 measurement (not the HTTP bench `bench.mjs`, which needs a running stack and calls a judge); depths: sets without depths at the default (balanced), correct-svg at brief, balanced, detailed, illustrations at balanced.

## The measurement (counted by `report-2a.mjs`, not judged)


Profile google-low, a different seed for every ask (bench-<idx>-<rep>), the in-process same-JSON harness (the one of the M1 measurement, one change: an ask with planner:off runs with the planner off). BASE = M2's tip 547ac84d8 (arm before), BRANCH = M3a's tip 1cdbe3498 (arm after). Asks: one pass of the gate benchmark's ask list (158 (set, id, depth) asks; the 23 flagged needsPicture are left out because this harness draws no pictures and the picture-only card is M3b): **135 planned asks** (planner on) and the first 60 of the same asks again with the **planner off**; 390 runs in all; settled cost US$1.263 (stop line US$5.00). The machine was not otherwise quiet, so the milliseconds compare the two arms (they alternate) and not other runs.

Columns: **delivered**; **valid first time** (the first author answer needed no repair); **repairs** (summed); **right kind** = delivered cards whose FIRST diagram is of the kind the planner chose (counted over the delivered cards that have a recorded planner kind and a diagram), and **any diagram of the planned kind**; **input tokens** = the ledger's input tokens of the first author call (mean) and of all author and repair calls (mean per ask); the planner is a model call of its own, so the planned kind can differ between the two arms for the same ask.

### Planned (planner on)

| arm | asks | delivered | lost | valid first time | repairs | right kind (first diagram) | any diagram of the planned kind | median ms | p90 ms | mean input tokens, first call | mean input tokens, all calls per ask | settled cost (US$) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BASE | 135 | 129 | 6 | 121/135 | 14 | 108/129 | 108/129 | 2239 | 3544 | 3969.2 | 4438.5 | 0.437 |
| BRANCH | 135 | 122 | 13 | 114/135 | 21 | 104/122 | 104/122 | 2247 | 3792 | 2657.8 | 3157.9 | 0.400 |

**Pass-line numbers, planned, per 100 asks** (BASE minus BRANCH for delivered and valid first time, BRANCH minus BASE for right kind; the order's line: delivered not below BASE by more than 1, valid first time not below BASE by more than 3, right kind not below BASE, and, in the order, median ms not above BASE is an M3 (old text) item that the reviewer's M3a text drops):

| number | BASE per 100 | BRANCH per 100 | difference (BRANCH - BASE) | line | met |
|---|---|---|---|---|---|
| delivered | 95.6 | 90.4 | -5.2 | not below BASE by more than 1 | NO |
| valid first time | 89.6 | 84.4 | -5.2 | not below BASE by more than 3 | NO |
| right kind (first diagram = planned kind) | 83.7 | 85.2 | 1.5 | not below BASE | yes |

### No plan (planner off)

| arm | asks | delivered | lost | valid first time | repairs | right kind (first diagram) | any diagram of the planned kind | median ms | p90 ms | mean input tokens, first call | mean input tokens, all calls per ask | settled cost (US$) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BASE | 60 | 55 | 5 | 48/60 | 12 | 0/0 | 0/0 | 2394 | 3998 | 4074.6 | 4952.8 | 0.209 |
| BRANCH | 60 | 55 | 5 | 40/60 | 20 | 0/0 | 0/0 | 2633 | 4006 | 4074.6 | 5532.8 | 0.218 |

**Pass-line numbers, noplan, per 100 asks** (BASE minus BRANCH for delivered and valid first time, BRANCH minus BASE for right kind; the order's line: delivered not below BASE by more than 1, valid first time not below BASE by more than 3, right kind not below BASE, and, in the order, median ms not above BASE is an M3 (old text) item that the reviewer's M3a text drops):

| number | BASE per 100 | BRANCH per 100 | difference (BRANCH - BASE) | line | met |
|---|---|---|---|---|---|
| delivered | 91.7 | 91.7 | 0.0 | not below BASE by more than 1 | yes |
| valid first time | 80.0 | 66.7 | -13.3 | not below BASE by more than 3 | NO |
| right kind | (no planner kind recorded: planner off) | | | | n/a |

### By set (delivered / valid first time / right kind, BASE then BRANCH)

| form | set | asks | BASE delivered | BRANCH delivered | BASE valid first time | BRANCH valid first time | BASE right kind | BRANCH right kind |
|---|---|---|---|---|---|---|---|---|
| planned | regression | 6 | 6 | 6 | 6/6 | 6/6 | 6/6 | 6/6 |
| planned | baseline | 23 | 23 | 21 | 20/23 | 17/23 | 23/23 | 21/21 |
| planned | aiml | 24 | 24 | 23 | 24/24 | 23/24 | 17/24 | 16/23 |
| planned | sequence | 3 | 3 | 3 | 2/3 | 2/3 | 3/3 | 3/3 |
| planned | content | 20 | 19 | 19 | 17/20 | 19/20 | 15/19 | 16/19 |
| planned | correct-svg | 42 | 39 | 38 | 37/42 | 35/42 | 38/39 | 36/38 |
| planned | illustrations | 17 | 15 | 12 | 15/17 | 12/17 | 6/15 | 6/12 |
| noplan | regression-noplan | 6 | 3 | 6 | 3/6 | 2/6 | 0/0 | 0/0 |
| noplan | baseline-noplan | 23 | 21 | 21 | 16/23 | 14/23 | 0/0 | 0/0 |
| noplan | aiml-noplan | 24 | 24 | 22 | 22/24 | 19/24 | 0/0 | 0/0 |
| noplan | sequence-noplan | 3 | 3 | 2 | 3/3 | 1/3 | 0/0 | 0/0 |
| noplan | content-noplan | 4 | 4 | 4 | 4/4 | 4/4 | 0/0 | 0/0 |

### Asks where the two arms differ (delivered, valid first time, planned kind, first diagram kind)

| idx | form | set | ask | depth | BASE: delivered / valid1 / planned kind / first kind / repairs | BRANCH: delivered / valid1 / planned kind / first kind / repairs |
|---|---|---|---|---|---|---|
| 8 | planned | baseline | how does photosynthesis work? | balanced | yes / true / flow / flow / 0 | yes / false / flow / flow / 1 |
| 10 | planned | baseline | what happens during mitosis? | balanced | yes / true / timeline / timeline / 0 | yes / true / flow / flow / 0 |
| 11 | planned | baseline | how does a bill become a law in the United States? | balanced | yes / false / flow / flow / 1 | yes / true / flow / flow / 0 |
| 16 | planned | baseline | how do populations grow? | balanced | yes / true / coordinate-plot / coordinate-plot / 0 | yes / false / coordinate-plot / coordinate-plot / 1 |
| 22 | planned | baseline | how did the Roman Empire rise and fall? | balanced | yes / true / timeline / timeline / 0 | yes / false / timeline / timeline / 1 |
| 25 | planned | baseline | explain recursion | balanced | yes / false / tree / tree / 1 | yes / true / tree / tree / 0 |
| 26 | planned | baseline | what does softmax do? | balanced | yes / true / transformation / transformation / 0 | NO / false / transformation / - / 1 |
| 27 | planned | baseline | compare a stack and a queue | balanced | yes / true / layers / layers / 0 | NO / false / layers / - / 1 |
| 45 | planned | aiml | what is batch normalization? | balanced | yes / true / flow / flow / 0 | NO / false / transformation / - / 1 |
| 58 | planned | content | what is cross entropy | balanced | yes / true / bar-chart / coordinate-plot / 0 | yes / true / coordinate-plot / coordinate-plot / 0 |
| 63 | planned | content | how are attention weights computed? | balanced | yes / false / token-links / token-links / 1 | yes / true / token-links / token-links / 0 |
| 71 | planned | content | what is a random forest? | balanced | yes / false / tree / tree / 1 | yes / true / tree / tree / 0 |
| 90 | planned | correct-svg | how did the Roman Empire rise and fall? | balanced | yes / true / timeline / timeline / 0 | yes / true / timeline / relationship / 0 |
| 91 | planned | correct-svg | how did the Roman Empire rise and fall? | detailed | yes / false / timeline / timeline / 1 | yes / true / relationship / relationship / 0 |
| 93 | planned | correct-svg | what is entropy? | balanced | yes / true / transformation / transformation / 0 | NO / false / transformation / - / 1 |
| 94 | planned | correct-svg | what is entropy? | detailed | NO / false / transformation / - / 1 | yes / true / relationship / relationship / 0 |
| 97 | planned | correct-svg | what is gini impurity | detailed | yes / true / coordinate-plot / coordinate-plot / 0 | NO / false / coordinate-plot / - / 1 |
| 100 | planned | correct-svg | what is cross entropy | detailed | yes / true / bar-chart / coordinate-plot / 0 | yes / true / coordinate-plot / coordinate-plot / 0 |
| 101 | planned | correct-svg | what does softmax do? | brief | NO / false / transformation / - / 1 | yes / true / transformation / transformation / 0 |
| 103 | planned | correct-svg | what does softmax do? | detailed | yes / true / transformation / transformation / 0 | yes / true / transformation / bar-chart / 0 |
| 109 | planned | correct-svg | what is a learning rate schedule? | detailed | yes / true / coordinate-plot / coordinate-plot / 0 | NO / false / coordinate-plot / - / 1 |
| 110 | planned | correct-svg | what is gradient descent? | brief | yes / true / cycle / cycle / 0 | yes / false / flow / flow / 1 |
| 115 | planned | correct-svg | how are attention weights computed? | detailed | yes / true / token-links / token-links / 0 | yes / false / token-links / token-links / 1 |
| 117 | planned | correct-svg | what is the difference between precision and recall? | balanced | NO / false / matrix / - / 1 | yes / true / matrix / matrix / 0 |
| 118 | planned | correct-svg | what is the difference between precision and recall? | detailed | yes / true / matrix / matrix / 0 | NO / false / matrix / - / 1 |
| 119 | planned | illustrations | How does a transformer get query, key and value vectors from | balanced | yes / true / tensor / transformation / 0 | NO / false / tensor / - / 1 |
| 120 | planned | illustrations | When the word sat attends to the sentence the cat sat on the | balanced | yes / true / token-links / token-links / 0 | NO / false / token-links / - / 1 |
| 128 | planned | illustrations | How does a transformer turn the words in a sentence into emb | balanced | NO / false / block-stack / - / 1 | yes / true / block-stack / block-stack / 0 |
| 129 | planned | illustrations | How does a transformer get a match score between words? | balanced | yes / true / token-links / matrix / 0 | NO / false / token-links / - / 1 |
| 132 | planned | illustrations | Why does a transformer use more than one attention head? | balanced | yes / true / token-links / bar-chart / 0 | NO / false / token-links / - / 1 |
| 136 | no plan | regression-noplan | how does the water cycle work? | balanced | NO / false / - / - / 1 | yes / true / - / cycle / 0 |
| 137 | no plan | regression-noplan | how does the TCP handshake work? | balanced | yes / true / - / sequence / 0 | yes / false / - / - / 1 |
| 138 | no plan | regression-noplan | how is Earth's atmosphere structured? | balanced | NO / false / - / - / 1 | yes / false / - / - / 1 |
| 140 | no plan | regression-noplan | how did the Roman Empire rise and fall? | balanced | NO / false / - / - / 1 | yes / false / - / - / 1 |
| 141 | no plan | regression-noplan | what is entropy? | balanced | yes / true / - / transformation / 0 | yes / false / - / flow / 1 |
| 143 | no plan | baseline-noplan | how does photosynthesis work? | balanced | yes / false / - / flow / 1 | NO / false / - / - / 1 |
| 144 | no plan | baseline-noplan | how does the TCP handshake work? | balanced | yes / true / - / sequence / 0 | yes / false / - / sequence / 1 |
| 146 | no plan | baseline-noplan | how does a bill become a law in the United States? | balanced | yes / true / - / flow / 0 | yes / false / - / flow / 1 |
| 147 | no plan | baseline-noplan | TCP vs UDP: what's the difference? | balanced | yes / true / - / comparison / 0 | yes / false / - / comparison / 1 |
| 151 | no plan | baseline-noplan | how do populations grow? | balanced | yes / false / - / - / 1 | yes / true / - / comparison / 0 |
| 152 | no plan | baseline-noplan | how is Earth's atmosphere structured? | balanced | NO / false / - / - / 1 | yes / true / - / layers / 0 |
| 154 | no plan | baseline-noplan | how does a hash table work? | balanced | yes / true / - / flow / 0 | yes / false / - / flow / 1 |
| 157 | no plan | baseline-noplan | how did the Roman Empire rise and fall? | balanced | yes / true / - / timeline / 0 | yes / false / - / flow / 1 |
| 158 | no plan | baseline-noplan | what caused World War I? | balanced | yes / false / - / - / 1 | yes / true / - / flow / 0 |
| 159 | no plan | baseline-noplan | what is entropy? | balanced | yes / true / - / comparison / 0 | yes / false / - / flow / 1 |
| 160 | no plan | baseline-noplan | explain recursion | balanced | yes / false / - / flow / 1 | yes / true / - / flow / 0 |
| 165 | no plan | aiml-noplan | how does backpropagation work? | balanced | yes / true / - / flow / 0 | yes / false / - / flow / 1 |
| 174 | no plan | aiml-noplan | what is a vector database? | balanced | yes / true / - / coordinate-plot / 0 | yes / true / - / flow / 0 |
| 176 | no plan | aiml-noplan | what is the difference between a CPU and a GPU? | balanced | yes / true / - / matrix / 0 | NO / false / - / - / 1 |
| 177 | no plan | aiml-noplan | how does dropout work? | balanced | yes / true / - / matrix / 0 | NO / false / - / - / 1 |
| 180 | no plan | aiml-noplan | what is batch normalization? | balanced | yes / true / - / flow / 0 | yes / true / - / matrix / 0 |
| 182 | no plan | aiml-noplan | what does a neural network look like? | balanced | yes / false / - / relationship / 1 | yes / false / - / - / 1 |
| 184 | no plan | aiml-noplan | what is quantization? | balanced | yes / false / - / matrix / 1 | yes / false / - / coordinate-plot / 1 |
| 189 | no plan | sequence-noplan | how does the TCP handshake work? | balanced | yes / true / - / sequence / 0 | NO / false / - / - / 1 |
| 190 | no plan | sequence-noplan | how does a DNS lookup work? | balanced | yes / true / - / sequence / 0 | yes / false / - / flow / 1 |

55 of 195 asks differ in at least one of these five fields; the model, the planner and the seed are the same, the text of part 4 is the only change the branch makes, and a provider answers differently from one call to the next, so some difference is noise.

### Refusal events by arm (counts of events, not asks)

| arm | form | event | count |
|---|---|---|---|
| BASE | no plan | explanation_bad_diagram | 6 |
| BASE | no plan | explanation_missing_visual | 10 |
| BASE | no plan | required_visual_missing | 1 |
| BASE | planned | explanation_bad_diagram | 8 |
| BASE | planned | explanation_bad_token | 1 |
| BASE | planned | explanation_missing_visual | 11 |
| BRANCH | no plan | explanation_bad_diagram | 12 |
| BRANCH | no plan | explanation_missing_visual | 12 |
| BRANCH | no plan | required_visual_missing | 1 |
| BRANCH | planned | explanation_bad_diagram | 8 |
| BRANCH | planned | explanation_bad_token | 3 |
| BRANCH | planned | explanation_missing_visual | 23 |



## Every lost ask on BRANCH with all its events, verbatim (18 of the 29 lost asks of both arms; the BASE ones are in lost-asks.md)

## idx 26, BRANCH, planned, baseline, , balanced

prompt: what does softmax do?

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

## idx 27, BRANCH, planned, baseline, , balanced

prompt: compare a stack and a queue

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

## idx 45, BRANCH, planned, aiml, , balanced

prompt: what is batch normalization?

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

## idx 64, BRANCH, planned, content, , balanced

prompt: what is the difference between precision and recall?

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

## idx 93, BRANCH, planned, correct-svg, , balanced

prompt: what is entropy?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card must keep one to three visuals; every diagram was invalid and none could be rebuilt in its own kind from its labels."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_bad_diagram: the rh-diagram spec is not valid (diagram.before.items: A transformation of one item into one item shows nothing: write the concrete items before and after the operation, with their values, or use the kind the plan names.)"
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card must keep one to three visuals; every diagram was invalid and none could be rebuilt in its own kind from its labels."
 }
]
```

## idx 97, BRANCH, planned, correct-svg, , detailed

prompt: what is gini impurity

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

## idx 109, BRANCH, planned, correct-svg, , detailed

prompt: what is a learning rate schedule?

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

## idx 118, BRANCH, planned, correct-svg, , detailed

prompt: what is the difference between precision and recall?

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

## idx 119, BRANCH, planned, illustrations, , balanced

prompt: How does a transformer get query, key and value vectors from one token?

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

## idx 120, BRANCH, planned, illustrations, , balanced

prompt: When the word sat attends to the sentence the cat sat on the mat, which words matter most?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_bad_token: {{d:1.diagram.queries.0.weights.5}} does not name a number in diagram 1. A number the figure computes is written as {{d:N.path}} (the figure's own number, filled in by the server), never typed"]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_bad_token: {{d:1.diagram.queries.0.weights.1}} does not name a number in diagram 1. A number the figure computes is written as {{d:N.path}} (the figure's own number, filled in by the server), never typed"
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_bad_token: {{d:1.diagram.queries.0.weights.5}} does not name a number in diagram 1. A number the figure computes is written as {{d:N.path}} (the figure's own number, filled in by the server), never typed"
 }
]
```

## idx 129, BRANCH, planned, illustrations, , balanced

prompt: How does a transformer get a match score between words?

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

## idx 131, BRANCH, planned, illustrations, , balanced

prompt: How does a transformer mix the word values after it has attention weights?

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

## idx 132, BRANCH, planned, illustrations, , balanced

prompt: Why does a transformer use more than one attention head?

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

## idx 143, BRANCH, no plan, baseline-noplan, , balanced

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

## idx 145, BRANCH, no plan, baseline-noplan, , balanced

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

## idx 176, BRANCH, no plan, aiml-noplan, , balanced

prompt: what is the difference between a CPU and a GPU?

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

## idx 177, BRANCH, no plan, aiml-noplan, , balanced

prompt: how does dropout work?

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

## idx 189, BRANCH, no plan, sequence-noplan, , balanced

prompt: how does the TCP handshake work?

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


## What is prepared and withheld

**Nothing.** The pass line is not met, so no preview, recovery branch or launcher was prepared and the branch was not pushed. M3b (the picture-only card, "on M3a's tip") waits behind this result; M3c's wording note is already written (`checks/same-json/task-2c/ENTRIES.md`).

## Decisions for the reviewer

- A. **What to do with M3a.** Options: (1) stop M3a as measured; (2) re-run the same plan once more to learn the spread of this harness (about US$1.3, inside the stop line); (3) re-measure M3a on top of M1's rescue (decision (a) of the owner), which needs M3a rebuilt on M1's tip, so it follows decision A of the M1 report (which of M1 and M2 goes first); (4) look at why a card with fewer kind entries mis-tags more often before any change (no change was made after the measurement). The lead's recommendation: (3) if M1 goes first, because the failing family is the one that rescue targets (11 of 13 lost planned asks by the offline count); otherwise (2).
- B. **The no-plan form.** valid first time fell from 48 of 60 to 40 of 60 although the text only reorders 6 of 41 units (614 characters) and has the same words and length; delivered is equal (55 of 60). Whether that is noise or the order is not known from one pass. The order's reading of rule 4 ("every entry in today's fixed order") could be read to keep the sentence order of today's text as well; the spec allows regrouping ("apart from the order of its sentences").
- C. **The three one-of-two cuts of list (a) and the one of list (b)** need an all-of mark; none was made.

## Not checked

- No second pass, so no spread; no judgement of whether any card is right (the reviewer recomputes from `results.jsonl`).
- The 23 asks flagged `needsPicture` and everything that draws a picture (this harness has no picture generator): M3b's ground.
- The Fireworks fallback request's behaviour (the model is NOT_FOUND).
- The tool route (full schema, no narrowing), the dev arm `EXPLAIN_DEV_FLOW_RULES`, a plan on the Cerebras profile, a learner-named kind (visualRequirements) together with a plan.
- The 13 mutations were not re-run by the verifier; the control-plane and web suites were not reproduced on a full checkout by the verifier (the builder's logs stand); no browser, no web build, no `production-bundle-check`, no CI selection (only the check-map unit test); the bundle effect of the web app importing the kinds module (the generated text is the same size, regrouped).
- The leaf-kind path of `allowedKinds` end to end (no real request reaches it).
- Whether the rise in mis-tagged visuals is caused by the shorter kind text (a count, not an explanation).

## Files beside this report

`results.jsonl` (390 runs, both arms, both forms), `plan.json`, `mk-plan-2a.mjs`, `mk-run-2a.mjs`, `run-2a.mjs` (the harness), `report-2a.mjs` (the tables; it counts, it does not judge), `run.log`, `lost-asks.md` (all 29 lost asks with all their events), `inspect-tags.mjs` and `inspect-rescue-sim.mjs` (the read-only diagnostics behind Read first, items 1 to 3), `guards.json`, `guards.mjs`, `table.json`, `h-base.json`, `h-branch.json`, and `verifier/` (the verifier's `checkA.mjs` to `checkG.mjs`, `checkB.json`, `checkmap.mjs`, `sizes.mjs`, `guards.json`, `hashes.log`).
