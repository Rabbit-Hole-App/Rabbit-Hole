# Release 173, the fallback switch, re-measured: both lines met (the owner's decisions of 2026-12-02, Task 2)

Written by the lead on 2026-12-02.

**Decisions applied:**
- The Fireworks step is `accounts/fireworks/models/inkling-2-mini`.
- The card summary runs the google-low profile: Gemini Flash Lite first, then the Fireworks step. `SUMMARY_MAX_TOKENS` goes from 300 to 1,000.
- The production config's comment names inkling-2-mini as the fallback and keeps "never Opus, never Cerebras".

The re-measure meets both of its lines. **Line a:** Gemini wrote **20 of 20** summaries and none was left without one. **Line c:** the audio fallback wrote **5 of 5**.

## Branch

`feat/fallback-inkling-173` at **8cb5b165b0c39d8fca856b484efa28c29964c0dc**, cut from main 95e62082a. It was local until this release was prepared; worktree `C:/s/r173-int`. Plain commit messages:

| commit | what |
|---|---|
| fa06e4abb | `CHAIN_STEPS.fireworks.model` changed to inkling-2-mini; two price rows (US$0.15 / US$0.50 per 1M tokens, from the model page, 2026-12-02) |
| 525641b92 | the tests that pinned the old id, the smoke script's comment, the src comments (the pinned and mentioned list: SWITCH.md, item 1) |
| a946a7e84 | the fast-card stream test settles the Fireworks author call at the new rate (510 to 450 micros) |
| 8cb5b165b | `explanation-summary.js`: `resolveExplanationProfile('google-low')` instead of `'fireworks-low'` (`:53`), `SUMMARY_MAX_TOKENS = 1000` with the reason in its comment; `test/explanation-summary.test.js` follows the new order and cap; `packages/web/wrangler.rabbit-hole-prod.jsonc:115-116`: "falling back to Fireworks inkling-2-mini (owner 2026-12-02; gpt-oss-120b left Fireworks serverless on 2026-11-07) (never Opus, never Cerebras)", and the rollback line now says "the other order: Fireworks inkling-2-mini first, then Gemini" |

## The four measurements

All four ran on the tip 8cb5b165b, on a `git archive` copy of it, with the real functions:
- `writeSummary` for a and b, and `writeScript` for c, against an in-memory ledger built from the tree's migrations. Every provider call was recorded (`sw-run.mjs`).
- The same-JSON bench harness, unchanged, with each ask's `profile` set to fireworks-low, for d.

"Failed locally" means the harness answers the Gemini Flash Lite request itself with HTTP 503, so the chain moves on to inkling-2-mini as it would after a real Gemini failure.

The cards of a, b and c are the same 20 recorded cards as SWITCH.md: delivered BASE cards of the Task 6 pass, one per distinct question. c used 5 of them. The 20 asks of d are planned asks of the gate list (`task2a/plan.json`), evenly spread: idx 1, 7, 14, 21, 28, 34, 41, 48, 55, 61, 68, 75, 82, 88, 95, 102, 109, 115, 122, 129.


### a. The card summary as release 173 runs it (google-low: Gemini Flash Lite first, then inkling-2-mini; cap 1,000)

| summaries | written by the first step (Gemini) | fell through to inkling-2-mini | none written | median ms | p90 ms | answers cut off at 1,000 | settled cost | line |
|---|---|---|---|---|---|---|---|---|
| 20 | **20** | 0 | 0 | 582 | 670 | 0 | US$0.00324 | Gemini at least 16 of 20 and at most 1 with none: **met** |

Gemini completion tokens per summary: min 21, median 26, max 36.

### b. The summary's fallback: the same 20 cards with the Gemini step failed locally (inkling-2-mini writes; report only)

| summaries | written by inkling-2-mini | none written | cut off at 1,000 | completion tokens: min | median | max | reasoning share (sum of reasoning / sum of completion) | inkling call ms: median / p90 | settled cost |
|---|---|---|---|---|---|---|---|---|---|
| 20 | **19** | 1 | 1 | 205 | 482 | 1000 | 92.8% | 1538 / 2127 | US$0.00619 |

Per card: 1 289/245; 4 669/626; 10 772/726; 13 834/793; 19 613/565; 25 377/335; 28 469/423; 32 755/714; 35 778/734; 39 777/739; 43 931/890; 46 205/167; 50 1000/998 (cut off); 53 273/235; 58 302/258; 68 403/355; 120 482/439; 124 646/596; 128 479/435; 132 306/270 (completion/reasoning tokens).

The one with none (card 50), verbatim: HTTP 200, finish_reason "length", content null, usage {"prompt_tokens":124,"completion_tokens":1000,"total_tokens":1124,"prompt_tokens_details":{"cached_tokens":64},"completion_tokens_details":{"accepted_prediction_tokens":null,"reasoning_tokens":998,"rejected_prediction_tokens":null}}.

### c. The audio script's fallback: 5 scripts with the Gemini step failed locally

| scripts | written (by inkling-2-mini) | none | median ms | max ms | re-asked | exampleMissing | words of the kept script: min / max | settled cost | line |
|---|---|---|---|---|---|---|---|---|---|
| 5 | **5** | 0 | 3726 | 8112 | 0 | 0 | 258 / 379 | US$0.00514 | at least 4 of 5: **met** |

Per script: 1 written by fireworks, 3497 ms, finish stop, completion tokens 1331; 19 written by fireworks, 4147 ms, finish stop, completion tokens 1595; 35 written by fireworks, 3505 ms, finish stop, completion tokens 1223; 50 written by fireworks, 8112 ms, finish stop, completion tokens 2884; 120 written by fireworks, 3726 ms, finish stop, completion tokens 1259.

### d. fireworks-low as the Explain author's first step (inkling-2-mini, then Gemini), 20 planned asks of the gate list (report only)

| asks | delivered | by inkling-2-mini | fell through to Gemini | valid on the first answer | repairs | median ms | p90 ms | answers cut off at 3,000 | settled cost |
|---|---|---|---|---|---|---|---|---|---|
| 20 | **20** | 19 | 1 | 17 | 3 | 3986 | 6012 | 2 | US$0.03870 |

Every refusal of d, verbatim:

```
ask 28 (what is the difference between depth-first and breadth-first search?; balanced): attempt 0: explanation_bad_diagram: the rh-diagram spec is not valid (diagram.edges: A flow cannot contain a cycle or unreachable nodes)
ask 95 (what is gini impurity; brief): attempt 0: explanation_bad_diagram: the rh-diagram spec is not valid (diagram.groups.0.outOfBagFor: Out-of-bag membership must reference a different replacement draw)
ask 102 (what does softmax do?; balanced): attempt 0: The artifact was cut off before it was complete
ask 102 (what does softmax do?; balanced): attempt 1: The artifact was cut off before it was complete
ask 102: step fireworks accounts/fireworks/models/inkling-2-mini: validation_error: The artifact was cut off before it was complete
```

Settled spend of the four items: US$0.0533 (planner calls of d add about US$0.0002 each, estimated).

## Answers cut off at their cap

| item | cap | answers | cut off |
|---|---|---|---|
| a. summary, Gemini first | `SUMMARY_MAX_TOKENS` 1,000 | 20 Gemini | **0** (Gemini used 21 to 36 completion tokens) |
| b. summary, inkling-2-mini (Gemini failed locally) | 1,000 | 20 inkling-2-mini | **1** (card 50: 998 of its 1,000 tokens were reasoning and the content was null) |
| c. audio script, inkling-2-mini (Gemini failed locally) | `SCRIPT_MAX_TOKENS` 3,000 | 5 | **0** (the largest used 2,884 of 3,000) |
| d. Explain author, fireworks-low | `CHAIN_MAX_TOKENS.low` 3,000 | 23 inkling-2-mini answers (20 first answers and 3 repairs) | **2**, both in ask 102 (the first answer and its repair); the ask fell through to Gemini, which delivered |

**What b says about 1,000.** inkling-2-mini's summaries used a median of 482 completion tokens, 93% of them reasoning. 19 of 20 fit inside 1,000. The fallback summary is therefore enough in most cases, not all. As the first step, Gemini needs about 30 tokens. c and d are near their 3,000 caps for inkling-2-mini, as recorded above. No cap was changed beyond the owner's decision.

## No provider call

**The request guard** (`guards-173.mjs`, the builder's script, re-run by the lead on the tip 8cb5b165b against main 95e62082a):

`SUMMARY PASS: 492 references, 742 prompts x 2 forms = 1484 request pairs per step; Gemini byte-identical 1484/1484; Fireworks identical except model 1484/1484 (model accounts/fireworks/models/gpt-oss-120b -> accounts/fireworks/models/inkling-2-mini on all, 0 wrong); refused on both sides 0, on one side 0; step order {"google>fireworks":2968}`

**Suites** on 8cb5b165b, each under the heavy lock:

| suite | tests | pass | fail | as main? |
|---|---|---|---|---|
| control-plane `npm test` | 5,089 | 5,076 | 5 | yes: the five failures of `rabbit-hole-prod-config.test.js` |
| web `npm run test:unit` | 7,704 | 7,676 | 0 | yes |

## The release check's provider smoke (Task 1, in the same launcher)

`C:/s/spec/release-queue/release-mvp.sh` has **19 new lines after line 55**; the old script is kept as `release-mvp.pre-smoke-20261202.sh`. The block:
- **runs only when `CHECK=1`**, and runs `node scripts/explain-provider-smoke.mjs` from the candidate's worktree `$W`;
- **reads the keys by name.** `FIREWORKS_API_KEY` and `GEMINI_API_KEY` come from `small-deploy/.env` with a `sed` read (`MVP_KEYS_FILE` overrides the path), go into that one command's environment, and are unset after. They are never printed or sourced;
- **dies on a failed smoke**: "the provider smoke failed (exit N; its FAIL line is above): nothing was pushed. To release anyway, set MVP_SKIP_PROVIDER_SMOKE=1 in the .cmd". It dies the same way when a key is missing;
- **can be skipped.** With `MVP_SKIP_PROVIDER_SMOKE=1` it prints "provider smoke SKIPPED (MVP_SKIP_PROVIDER_SMOKE=1 in the .cmd): the Explain chain's providers were not checked for this release".

The 173 launcher sets the variable empty, which runs the smoke, and says in two `rem` lines how to skip it.

**The test** (`release-108.test.sh`, a stubbed `node`): **51 passed, 0 failed** (46 before). The five new cases:
- smoke pass: one smoke call with the approval word and both keys (values never printed), then CHECK COMPLETE;
- smoke fail: the check dies with the FAIL line shown, nothing pushed or noted;
- smoke skip: the skip line is printed, no smoke call, CHECK COMPLETE;
- smoke keys missing: the check dies before any smoke call;
- the release run (no `--check`) does not run the smoke again.

Copies: `checks/launcher-smoke/` (the script, the old copy, the diff, the test and its output).

**A risk of the smoke for release 173.** The candidate's smoke script sends the fireworks-low author request "Why does ice float on water?" to inkling-2-mini, then to Gemini. A step passes on HTTP 200, a schema-valid answer and every visual parsing. In d, 3 of inkling-2-mini's 20 first answers were refused by the full validator: two with a bad diagram, one cut off. The smoke's check is narrower than the full validator, but a model-quality miss can still fail it. If it does, the FAIL line says why, and the `.cmd`'s skip variable releases anyway.

## Prepared and WITHHELD (not run)

- **Branch:** `feat/fallback-inkling-173` at **8cb5b165b0c39d8fca856b484efa28c29964c0dc**, pushed.
- **Recovery branch:** `recovery/fallback-inkling-173` at **3e4e57ae97fee046ae5459199e596b3862f97765** (parent 8cb5b165b, the tree of main 95e62082a), pushed with `recovery.sh`.
- **Preview:** `scripts/mvp-fast-path.mjs preview --mvp` in `C:/s/r173-int` passed with exit 0. It ran the build, the affected tests, the smoke list of release 172 plus six files (`explanation-summary`, `explanation-fast-chain`, `explanation-fast-card`, `explanation-model-profiles`, `explanation-audio`, `interact-fast-build`) and the render checks (38 of 38). It deployed the isolated clone `rabbit-hole-web-dev-r173-int`, build 3ff67eae72b7 (the web bundle is unchanged: every change is in the control plane), MVP record **c0277dbf21d1355c**. Log: `C:/s/spec/logs/preview-173-fallback-inkling-run.out`.
- **Readiness:** `mvp-fast-path.mjs verify --sha 8cb5b165b --json --fetch` exits 0. Main is 95e62082a and fast-forwards to the candidate. `vars.MVP_ALLOWED_SHA` is unset.
- **The provider smoke, dry-run once by the lead** (about US$0.01): the candidate's own `scripts/explain-provider-smoke.mjs`, run from `C:/s/r173-int` with the keys read by name, as the launcher's check will. Both steps passed:
  - `PASS fireworks accounts/fireworks/models/inkling-2-mini: HTTP 200 in 4500 ms, 2 visual(s)`
  - `PASS google gemini-3.5-flash-lite: HTTP 200 in 1829 ms, 1 visual(s)`
- **Launcher (not run): `C:\s\spec\release-queue\release-173-fallback-inkling.cmd`.**
  - Pins: `173-fallback-inkling.pins` (SHA 8cb5b165b0c39d8fca856b484efa28c29964c0dc, MAIN_PREV 95e62082ab18b69d9851f2fdd8ad2ea52f47f1fb, W C:/s/r173-int, RECOVERY recovery/fallback-inkling-173).
  - Against release 172's launcher, it differs in the name, the pin and the SHA, plus three lines for the provider smoke's skip variable (empty, so the smoke runs).
  - Generator: `C:/s/gen1-prep/mk-release-173.mjs`.

## Not checked

- **One pass per item**, so the spread from run to run is not known. d is the author on fireworks-low, which production does not run; it is the documented rollback.
- **The interact build with inkling-2-mini** was not sent; production runs the interact build on Opus unless the dashboard sets a profile.
- **No Explain card or summary was looked at in production.** The owner asks the eight questions after 173 is live.
- **Not run:** CI on the branch push, the production bundle check, and any browser check outside the preview.
- **`BENCH_MODELS`** (`interact-models.js:104`) still lists gpt-oss-120b; a bench run of that entry would get HTTP 404.

## Files beside this report

All of them are in `switch-2/`:
- **The four runs:** `a-summary.jsonl`, `b-summary-fb.jsonl`, `c-audio.jsonl` and `d-author.jsonl`, each with every call's status, finish reason, usage and content.
- **The plan of d:** `d-plan.json` and `d-run.mjs` (the bench harness, unchanged).
- **The harness and its tables:** `sw-run.mjs` and `switch2-tables.mjs`.
- **The guard:** `guards.json`.
- **The rest:** `suites.txt` (suite totals) and `smoke-dry.out` (the dry-run of the provider smoke).

## Re-cut on main f5d497ee5 as release 174 (2026-12-03)

Another lane released `f5d497ee5` (release 173-interactive-blueprint, 293 commits) at 10:13 AM PT, before this release ran. So the prepared release above (8cb5b165b, launcher `release-173-fallback-inkling.cmd`) is **void**, and it was re-cut by a builder lane:
- **Branch:** `feat/fallback-inkling-174` at **a8dae889417a3994db8bff5b156c01933e5b7095**, pushed. It is the same four commits cherry-picked on f5d497ee5: 0d0cf65df, 289393637, 1318a96c2, a8dae8894, each with the same `git patch-id` as its original.
- **No conflict.** `pricing-registry.js`, `interact-models.js`, `interact-e2e.test.js` and the production wrangler comment merged on their own.
- **No new gpt-oss line on main:** none of the 293 commits adds or removes a line naming gpt-oss. The new interact code reads the Fireworks model from `CHAIN_STEPS`.

**Why the measurements above carry over, without a new paid run.** Three guards, no provider call:

```
a. old main 95e62082a vs new main f5d497ee5 (the blueprint release changed no Explain request):
SUMMARY PASS: 492 references, 742 prompts x 2 forms = 1484 request pairs per step; Gemini byte-identical 1484/1484; Fireworks identical except model 1484/1484, byte-identical 1484/1484 (model accounts/fireworks/models/gpt-oss-120b -> accounts/fireworks/models/gpt-oss-120b on all, 0 wrong); refused on both sides 0, on one side 0; step order {"google>fireworks":2968}
SUMMARY PASS: summaryRequest/scriptRequest byte-identical 6/6
b. this release vs new main f5d497ee5:
SUMMARY PASS: 492 references, 742 prompts x 2 forms = 1484 request pairs per step; Gemini byte-identical 1484/1484; Fireworks identical except model 1484/1484, byte-identical 0/1484 (model accounts/fireworks/models/gpt-oss-120b -> accounts/fireworks/models/inkling-2-mini on all, 0 wrong); refused on both sides 0, on one side 0; step order {"google>fireworks":2968}
c. this release vs the measured tip 8cb5b165b (every request the measurements sent is byte-identical):
SUMMARY PASS: 492 references, 742 prompts x 2 forms = 1484 request pairs per step; Gemini byte-identical 1484/1484; Fireworks identical except model 1484/1484, byte-identical 1484/1484 (model accounts/fireworks/models/inkling-2-mini -> accounts/fireworks/models/inkling-2-mini on all, 0 wrong); refused on both sides 0, on one side 0; step order {"google>fireworks":2968}
SUMMARY PASS: summaryRequest/scriptRequest byte-identical 6/6
```

The source files `explanation-summary.js`, `explanation-audio.js`, `explanation-fast-chain.js` and `explanation-models.js` are identical between 95e62082a and f5d497ee5 (`git diff` empty).

**Suites** (heavy lock), on the new main and on this release:

| suite | main f5d497ee5 | release 174 a8dae8894 |
|---|---|---|
| control-plane `npm test` | 5,273 tests, 5,265 pass, 0 fail | the same |
| web `npm run test:unit` | 7,925 tests, 7,894 pass, **3 fail** | the same 3 |
| `scripts/mvp-fast-path.test.mjs` | 26 / 26 | the same |
| `scripts/ci/check-map.test.mjs` | 22 / 22 | the same |

The three web failures come from the blueprint release and are on main too:
- `interact-blueprint-formula-fit.test.mjs:36`;
- `interact-blueprint-limits.test.mjs:115`;
- `render-freshness.test.mjs:34`, where 10 static-render fingerprints were not refreshed after the release changed the renderer files.

The builder believes the first two come from the Windows CRLF checkout; that was not checked on Linux.

**The preview, the first time: blocked by a Cloudflare limit.** Its deploy step failed with "No more than 500 Durable Object namespaces are allowed. Please delete unused namespaces and try again. [code: 10067]". The dev account held 497, and each isolated preview clone takes 9. With the owner's approval, the lead deleted its own four clones `rabbit-hole-web-dev-r171-int`, `-r172-int`, `-r173-int` and `-r174-int`. The account went to 461 of 500. `wrangler delete` printed an Authentication error (code 10000) at its KV step, which needs a permission the token lacks; the namespace count shows the scripts and their Durable Objects are gone. About 50 clones of other lanes hold most of the rest.

**Prepared and WITHHELD (not run):**
- **Recovery branch:** `recovery/fallback-inkling-174` at **d74f1b17c2c5bf05000287e2c7b8591e53254ce9**, the tree of main f5d497ee5, made with `recovery.sh`, pushed.
- **Preview** (the second run): passed with exit 0. It deployed the isolated clone `rabbit-hole-web-dev-r174b-int`, build 84c116592d3b, MVP record **e64f66ef96746106**. Logs: `C:/s/spec/logs/preview-174-fallback-inkling-run.out` (the first run: `...run.first-attempt.out`).
- **Readiness:** `verify --sha a8dae8894 --json --fetch` exits 0. Main f5d497ee5 fast-forwards to it, and `vars.MVP_ALLOWED_SHA` is unset.
- **The provider smoke, dry-run by the lead:** `PASS fireworks accounts/fireworks/models/inkling-2-mini: HTTP 200 in 2867 ms, 2 visual(s)` and `PASS google gemini-3.5-flash-lite: HTTP 200 in 1759 ms, 1 visual(s)`.
- **Launcher (not run): `C:\s\spec\release-queue\release-174-fallback-inkling.cmd`.** Pins: SHA a8dae889417a3994db8bff5b156c01933e5b7095, MAIN_PREV f5d497ee557b9b7d29824316120ffe8ca0c4b966, W C:/s/r174b-int, RECOVERY recovery/fallback-inkling-174. Generator: `C:/s/gen1-prep/mk-release-174b.mjs`.
