# Release 174: M3a for planned requests only (the owner's decision of 2026-12-02, Task 3)

Written by the lead on 2026-12-02. A builder lane did the code and the offline proof, with no provider call. The lead checked the tip, the guard output and the suite totals, pushed the branch and prepared the release. **No new paid measurement**, as ordered: the proof is the guard.

**The rule** (recorded in `same-json/DECISIONS.md`; it replaces spec task 2 rule 4):
- A request whose answer schema a plan narrowed is sent only the shared lines and the part 4 entries of its kinds, exactly as on `ed2c195b6`.
- A request with no plan is sent main's part 4, `explanation-diagram-kinds.md`, unchanged.
- The Fireworks fallback and the repair requests follow the same rule.

## Branch

`feat/same-json-m3a-planned-174` at **144363b1083ee699568d46e0900769ec77c91359** (pushed), on top of release 173's tip 8cb5b165b. Worktree `C:/s/r174-int`, clean. Plain commit messages:

| commit | what |
|---|---|
| a86e3062f | M3a's first commit (from a73d20fa6): part 4 as a folder (a shared file and one entry per kind), `explanation-kinds.js`, the wiring |
| a4e321c0f | M3a's tests (from ed2c195b6) |
| 4c73a96f3 | planned only: `explanation-diagram-kinds.md` comes back byte for byte as the no-plan text (identical to 8cb5b165b's file); the folder and `explanation-prompt.js` stay identical to ed2c195b6; the generated module is regenerated |
| 144363b10 | `docs/features/explain/parked.md`: the M3a entry (below) |

**How a request is decided** (`packages/control-plane/src`):
- **No-plan text.** `learn-primitives.js:400` ends `EXPLANATION_GUIDANCE` with main's `explanation-diagram-kinds.md`, as on main.
- **The one place that decides.** `learn-artifact.js:165`, `t.description = narrowKindsText(t.description, allowedKinds(t.input_schema))`, right after the plan cuts the schema (`:163`).
- **When nothing is narrowed.** `allowedKinds` (`explanation-references.js:373-378`) is null when the schema was not narrowed: no plan, the tool route, or a picture-only plan. `narrowKindsText` (`explanation-kinds.js:60-65`) then returns the description unchanged.
- **When a plan narrowed it.** `narrowKindsText` requires main's whole part 4 exactly once and replaces it with the kinds' entries.
- **Repair and fallback.** Both are built from the same body, so they carry the same part 4.

**Both texts stay in files.** `explanation-kinds.test.js` now reads the live `explanation-diagram-kinds.md` instead of a fixture copy, and its test is unchanged in substance. The folder's pieces equal the live file's units as a multiset, each stored once. Put back in the live order, they rebuild it byte for byte.

A one-word edit of the live `.md` makes that test fail, and so does narrowing a no-plan request. The builder ran each of those two mutations once, then restored the file.

The builder's first cherry-pick ran with the repository's git hooks off (`-c core.hooksPath=/dev/null`). It reset the branch to 8cb5b165b and cherry-picked again with the hooks on, so every commit on the branch went through them.

## The two guard results (no provider call)

`guards-174.mjs` (the builder's): 742 prompts of the reference library, the same population, env and planner answers as the 173 guard. For each step it builds the request exactly as `stepCall` does (stream on), plus the repair request the way `learn-artifact.js` builds it. 414 s, exit 0.

```
SUMMARY PASS: 492 references, 742 prompts. Planned vs M3a ed2c195b6: Gemini byte-identical 742/742, Gemini repair 742/742; Fireworks identical except model 742/742, Fireworks repair 742/742 (model accounts/fireworks/models/gpt-oss-120b -> accounts/fireworks/models/inkling-2-mini, 0 wrong). No plan vs 173 8cb5b165b: Gemini 742/742, Fireworks 742/742, Gemini repair 742/742, Fireworks repair 742/742 byte-identical. Refused on both sides 0, on one side 0; step order {"google>fireworks":2968}
INFO: no-plan Gemini request differs from M3a's 742/742; planned Gemini request differs from 173's 742/742; planned repair system = planned author system (Gemini and Fireworks) 742/742
```

The INFO line shows the comparison sees real differences: each form differs from the other base on every prompt.

## The measured numbers, carried over

**The planned numbers below were measured on ed2c195b6, in task-2a/REPORT-2.md. They carry over to this build by byte identity: every planned Gemini request of the 742 prompts is byte-identical to ed2c195b6's.** The Fireworks requests differ only in the model id (release 173's switch).

| planned, 135 asks | BASE (main 95e62082a) | M3a (ed2c195b6) | per 100: BASE / M3a |
|---|---|---|---|
| delivered | 134 | 134 | 99.3 / 99.3 |
| valid first time | 125 of 135 | 129 of 135 | 92.6 / 95.6 |
| right kind (first diagram = planned kind) | 108 of 134 | 112 of 134 | 80.6 / 83.6 |
| first call's input tokens, mean | 3,977.3 | 2,663.7 | -33% |
| settled cost of the 135 | US$0.430 | US$0.371 | -14% |

The no-plan numbers of REPORT-2.md do not carry over, because no-plan requests now equal release 173's. That half of M3a missed the pass line twice (valid first time 40 of 60 against 48, then 38 against 44) and is parked.

## Part 4 of a planned request, each schema kind alone

The question is "Explain how a zorbleflux regulator keeps its pressure steady": no stored reference matches it, so the plan decides the kind. Balanced depth, no request seed, profile google-low, the Gemini author request built as `stepCall` builds it (`part4-table.mjs`).

Main here is release 173's tip 8cb5b165b, whose part 4 is main's. The script asserts three things:
- each plan narrows the schema to its own kind alone;
- each planned branch request equals ed2c195b6's byte for byte;
- the no-plan branch request equals 173's.

The numbers are the same as the first M3a report's table.

| plan of kind | kinds its schema allows | part 4 main | part 4 branch | Gemini system message main | Gemini system message branch |
|---|---|---|---|---|---|
| no plan | every (not narrowed) | 7,018 | 7,018 | 17,365 | 17,365 |
| flow | flow | 7,018 | 1,363 | 15,844 | 10,189 |
| comparison | comparison | 7,018 | 820 | 15,737 | 9,539 |
| timeline | timeline | 7,018 | 607 | 15,704 | 9,293 |
| sequence | sequence | 7,018 | 692 | 15,843 | 9,517 |
| matrix | matrix | 7,018 | 622 | 15,729 | 9,333 |
| layers | layers | 7,018 | 458 | 15,682 | 9,122 |
| cycle | cycle | 7,018 | 578 | 15,658 | 9,218 |
| figure | figure | 7,018 | 912 | 15,711 | 9,605 |
| tree | tree | 7,018 | 863 | 15,740 | 9,585 |
| relationship | relationship | 7,018 | 847 | 15,795 | 9,624 |
| transformation | transformation | 7,018 | 936 | 15,885 | 9,803 |
| argument | argument | 7,018 | 536 | 15,796 | 9,314 |
| number-line | number-line | 7,018 | 640 | 15,768 | 9,390 |
| coordinate-plot | coordinate-plot | 7,018 | 1,562 | 15,920 | 10,464 |
| bar-chart | bar-chart | 7,018 | 756 | 15,693 | 9,431 |
| t-account | t-account | 7,018 | 559 | 15,725 | 9,266 |
| waterfall | waterfall | 7,018 | 536 | 15,714 | 9,232 |
| heatmap | heatmap | 7,018 | 485 | 15,746 | 9,213 |
| sample-set | sample-set | 7,018 | 507 | 15,787 | 9,276 |
| histogram | histogram | 7,018 | 474 | 15,723 | 9,179 |
| box-plot | box-plot | 7,018 | 488 | 15,748 | 9,218 |
| block-stack | block-stack | 7,018 | 487 | 15,783 | 9,252 |
| token-links | token-links | 7,018 | 523 | 15,731 | 9,236 |
| tensor | tensor | 7,018 | 404 | 15,703 | 9,089 |

## Suites (on 144363b10, each under the heavy lock)

| suite | tests | pass | fail | against release 173 |
|---|---|---|---|---|
| control-plane `npm test` | 5,101 | 5,088 | 5 | 173: 5,089 / 5,076 / 5. The +12 are `explanation-kinds.test.js`. The 5 failures are the known `rabbit-hole-prod-config.test.js` ones |
| web `npm run test:unit` | 7,704 | 7,676 | 0 | the same |
| `scripts/mvp-fast-path.test.mjs` | 26 | 26 | 0 | the same |
| `scripts/ci/check-map.test.mjs` | 22 | 21 | 1 | the same: the 34 unclassified files, none new |

Tests whose assertions changed:
- **`explanation-kinds.test.js`.** A no-plan request, the tool route and a picture-only plan now expect main's text. No-plan author and repair requests on both steps are now covered.
- **`explanation-prompt-files.test.js`.** Main's 8 top-level files are listed again. The heading "# Diagram kinds and their fields" now has two owners, the `.md` and the folder's shared file.
- **`explanation-token-links-contract.test.js`.** Main's assertion on the closing block is back. M3a's two planned assertions stay.

## parked.md (on this branch, `docs/features/explain/parked.md`)

```
## M3a: a planned card is sent only its kinds' entries of part 4 (same-JSON spec task 2)

- Released for planned requests only, in release 174 (owner decision 2026-12-02). A card whose answer schema a plan narrowed is sent the shared lines and the entries of its kinds (`prompts/explanation/explanation-diagram-kinds/`). A card with no plan is sent main's part 4, `explanation-diagram-kinds.md`, unchanged.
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
```

The docs-only branch `docs/explain-parked-m3a` (bac0dd549) carried the first wording of this entry. This branch supersedes it, and it is deleted in the clean-up after 174's receipt.

## Prepared and WITHHELD (not run)

- **Branch:** `feat/same-json-m3a-planned-174` at **144363b1083ee699568d46e0900769ec77c91359**, pushed.
- **Recovery branch:** `recovery/same-json-m3a-planned-174` at **a70763dede15938b8734f1a49e7a37602109b0ff**, pushed. Its parent is 144363b10 and its tree is **release 173's tip 8cb5b165b**, which will be main when 174 is released. It was made by hand with the recipe of `recovery.sh`: one `commit-tree` on the candidate, checked to be a strict descendant of it with the intended tree. `recovery.sh` itself always takes main's tree, which is 95e62082a today and would also undo release 173.
- **Preview:** `scripts/mvp-fast-path.mjs preview --mvp` in `C:/s/r174-int` passed with exit 0.
  - It ran the build, the affected tests, release 173's smoke list plus `explanation-kinds`, `explanation-prompt-files` and `explanation-token-links-contract`, and the render checks (38 of 38).
  - It deployed the isolated clone `rabbit-hole-web-dev-r174-int`: build **c3469e8f9f26**, MVP record **5279be58e5844294**. GET /library serves `/static/app-DeCJC1kX.js`.
  - The web build changed from 173's 3ff67eae72b7, because web sources import control-plane explanation modules that this release changes.
  - Log: `C:/s/spec/logs/preview-174-m3a-planned-run.out`.
- **Readiness:** `mvp-fast-path.mjs verify --sha 144363b10 --json --fetch` exits 0, and the record's base is 8cb5b165b. The release check also needs main at release 173's tip: **174 can run only after 173 is live.**
- **Launcher (not run): `C:\s\spec\release-queue\release-174-m3a-planned.cmd`.**
  - Pins: `174-m3a-planned.pins` (SHA 144363b1083ee699568d46e0900769ec77c91359, **MAIN_PREV 8cb5b165b0c39d8fca856b484efa28c29964c0dc** = release 173, W C:/s/r174-int, RECOVERY recovery/same-json-m3a-planned-174).
  - Against release 173's launcher, it differs in the name, the pin and the SHA. It keeps the provider smoke and its skip variable.
  - Generator: `C:/s/gen1-prep/mk-release-174.mjs`.

## Not checked

- **No measurement of this build.** The planned numbers are carried over from ed2c195b6 by byte identity of the requests. Gemini's answers vary from run to run, so the same requests can give different numbers.
- **Not covered by the guard:** the tool route, other profiles, other depths and request seeds. A unit test covers the tool route at balanced depth.
- **The regrouped text still exists.** `explanationKindsText()` with no argument builds the parked no-plan text; no request is sent it, and tests still pin its order because each planned text follows it.
- **Not run:** `make test-unit`, the web build outside the preview, CI, fast-e2e and any browser check.
- **A dev-only path** (`explain-celeris-dev.js`, planned non-flow cards) was not exercised, as on ed2c195b6.

## Files beside this report

All of them are in `174/`:
- **The guard:** `guards-174.mjs`, `guards.json` and `guards.log`.
- **The part 4 table:** `part4-table.mjs` and `part4-table.md`.
- **Suite totals:** `suite-totals.txt`.

## Re-cut on release 174 as release 175 (2026-12-03)

Another lane took release 173 (main f5d497ee5), so this M3a release is re-cut as **175** on top of the re-cut fallback release 174 (a8dae8894). The prepared release above (144363b10, launcher `release-174-m3a-planned.cmd`) is **void**.
- **Branch:** `feat/same-json-m3a-planned-175` at **f9d50be5e491657030c1e0a673318d65cf8454e6**, pushed. It holds the four commits (3231c8896, 505476bd5, 1f3a833e0, ffced7010) and a fifth, f9d50be5e, which changes only `parked.md`'s release number (174 to 175).
- **One conflict**, in `test/explanation-prompt-files.test.js`. Main added a `(?<!#)` filter so that the blueprint's `## Depth` heading is not counted, and this release made the part 4 heading's owners a sorted two-file list. Both were kept.
- **Unchanged:** `check-map.json` merged on its own with both sides' rows, and the prompt files and every `explanation-*.js` source are byte-identical to 144363b10.

```
d. planned form vs ed2c195b6, no-plan form vs release 174 a8dae8894 (on ffced7010; f9d50be5e changes only parked.md):
SUMMARY PASS: 492 references, 742 prompts. Planned vs M3a ed2c195b6: Gemini byte-identical 742/742, Gemini repair 742/742; Fireworks identical except model 742/742, Fireworks repair 742/742 (model accounts/fireworks/models/gpt-oss-120b -> accounts/fireworks/models/inkling-2-mini, 0 wrong). No plan vs fallback a8dae8894: Gemini 742/742, Fireworks 742/742, Gemini repair 742/742, Fireworks repair 742/742 byte-identical. Refused on both sides 0, on one side 0; step order {"google>fireworks":2968}
INFO: no-plan Gemini request differs from M3a's 742/742; planned Gemini request differs from the fallback tip's 742/742; planned repair system = planned author system (Gemini and Fireworks) 742/742
```

**Suites** (heavy lock): control-plane 5,285 tests, 5,277 pass, 0 fail (main's 5,273 plus the 12 kinds tests). Web 7,925 / 7,894 / 3 fail, the same three as main (see SWITCH-2.md). mvp-fast-path 26 / 26, check-map 22 / 22.

**Prepared and WITHHELD (not run): release 175 runs only after release 174 is live.**
- **Recovery branch:** `recovery/same-json-m3a-planned-175` at **e298ba2f75ac908f99018317897418c89301678e**, pushed. Its tree is **release 174's a8dae8894**, which will be main when 175 is released; it was made by hand with `recovery.sh`'s recipe.
- **Preview** (the second run, after the Durable Object limit was cleared; see SWITCH-2.md): passed. It deployed the isolated clone `rabbit-hole-web-dev-r175-int`, build 0610f85caee5, MVP record **63d7cd3ded3c7196**. `verify --fetch` exits 0.
- **Launcher (not run): `C:\s\spec\release-queue\release-175-m3a-planned.cmd`.** Pins: SHA f9d50be5e491657030c1e0a673318d65cf8454e6, **MAIN_PREV a8dae889417a3994db8bff5b156c01933e5b7095** (release 174), W C:/s/r175-int, RECOVERY recovery/same-json-m3a-planned-175. Generator: `C:/s/gen1-prep/mk-release-175.mjs`.
