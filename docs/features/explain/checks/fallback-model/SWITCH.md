# The Fireworks step switched to inkling-2-mini: measured, and STOPPED at item 2 (release 173 not prepared)

Written by the lead on 2026-12-02 for the reviewer's order "the fallback pick and release 173" (Task A, Task B). The owner's pick: `accounts/fireworks/models/inkling-2-mini` replaces `accounts/fireworks/models/gpt-oss-120b` as the Fireworks step; glm-5p3-flash is the standby and is not wired in.

**STOPPED, as the order says, after item 2. No preview, recovery branch or launcher was prepared for release 173.** Two stop rules fired on the same item:
- The card summary was written by the Fireworks step in **4 of 20**. The order's line is 16 of 20.
- **17 of 20** of inkling-2-mini's summary answers were cut off at the summary's output cap, `SUMMARY_MAX_TOKENS` = 300 (`explanation-summary.js`). The order's limit is 2 of 20 in any item.

Items 3 (fireworks-low as the author's first step, 20 asks) and 4 (the audio script fallback, 5 scripts) were not run. The code lane (item 1), the guard (item 6) and the suites ran: they make no provider call.

## Read first

1. **inkling-2-mini reasons before it answers, and the reasoning counts inside `max_tokens`.**
   - In 15 of the 20 summaries it spent 298 of its 300 tokens on reasoning and returned no content (`finish_reason: "length"`, `content: null`). In one more (card 132) its answer was cut off in the middle of the sentence.
   - The 4 summaries it did write needed 205 to 300 completion tokens, of which 167 to 258 were reasoning.
   - The summary's cap was set for gpt-oss-120b. Its comment says "gpt-oss spends hidden reasoning tokens inside max_tokens ... 300 is still under a tenth of a cent a call".
2. **What happens to the summaries.** The summary's second step, Gemini Flash Lite, wrote 15 of the 16 that inkling dropped; the remaining one was lost because Gemini also stopped at the cap. So the card still shows a summary in 19 of 20, but each fall-through first pays for a wasted inkling call and adds its time. The whole summary took a median of 1,508 ms and a p90 of 1,622 ms; the inkling call alone, 926 and 1,009 ms.
3. **The author request is not short of tokens in the same way.** Its cap is `CHAIN_MAX_TOKENS.low` = 3,000. On the 13 asks of the candidates run, 1 of inkling-2-mini's 16 author calls was cut off at 3,000 (task2a-117, its first answer). That is below the order's limit (2 of 20).
4. **The proposal (not applied; the order says do not change a cap):** `SUMMARY_MAX_TOKENS` 300 to **1,000**.
   - That is a little over three times today's cap.
   - The most it could cost at inkling-2-mini's output price (US$0.50 per 1M tokens) is US$0.0005 a summary, against US$0.00015 today. Gemini Flash Lite's ceiling would be US$0.0025.
   - The number is not measured: the 16 cut-off answers do not show how many tokens inkling-2-mini would have used. It should be confirmed by re-running item 2 with it before release 173 is prepared.
   - The audio script's own cap (`SCRIPT_MAX_TOKENS` = 3,000) was not measured, because item 4 was not run.
5. **Fireworks' pages (item 7).**
   - inkling-2-mini is serverless today, and no changelog entry names it.
   - The 19 Oct entry that removed gpt-oss-120b and "Inkling" on 7 Nov predates inkling-2-mini: the model page says it was created on 23 Nov.
   - The same entry also announced removals for two models the candidates run reached on 2 Dec: the US endpoint of GLM 5.3 Flash (the standby), and Nemotron 3.5 Lightning 30B A3B.

## Item 1: the change (branch, local, not pushed)

`feat/fallback-inkling-173` at **a946a7e84a958b12cd8d09a9967692d8318637ed**, cut from main 95e62082a. Worktree `C:/s/r173-int`, clean. 14 files, +41 -34. Three commits, plain messages:

| commit | what |
|---|---|
| fa06e4abb (lead) | `explanation-models.js` `CHAIN_STEPS.fireworks.model` (line 51 at this commit, 52 at the tip), from `accounts/fireworks/models/gpt-oss-120b` to `accounts/fireworks/models/inkling-2-mini`, with a dated comment. `pricing-registry.js`: two rows beside the gpt-oss-120b rows, input US$0.15 and output US$0.50 per 1M tokens, VERIFIED, source `https://fireworks.ai/models/fireworks/inkling-2-mini` (the pricing page has no row for it), retrieved 2026-12-02 |
| 525641b92 (builder) | the tests, the smoke script's comment, and the src comments |
| a946a7e84 (builder) | `explanation-fast-card.test.js` settles the Fireworks author call at the new rate: 510 to 450 micros. The first full suite run found it |

**Which test lines pinned the old id and which only mentioned it** (test paths under `packages/control-plane/test/`):

| file:line | pinned or mentioned | what was done |
|---|---|---|
| explanation-fast-chain.test.js:25 `const FW = 'accounts/fireworks/models/gpt-oss-120b'` | **pinned** (the expected Fireworks model in the profile, request, authoredBy and ledger assertions) | now `CHAIN_STEPS.fireworks.model` |
| explanation-fast-chain.test.js:290 (the double's served model) | **pinned** | `{ model: FW }` |
| explanation-fast-chain.test.js:297-298, :323 (the Fireworks price: 1350 micros at $0.60/M) | **pinned to the old price** | 1150 at $0.50/M |
| explanation-fast-chain.test.js:87, :147, :177, :311, :354 | pinned to **Cerebras** (`CEREBRAS_MODEL`, still gpt-oss-120b) | unchanged |
| explanation-fast-chain.test.js:339 test name "both gpt-oss steps failing" | mentioned, now false | "the Cerebras and Fireworks steps both failing" |
| interact-fast-build.test.js:54, :87, :114, :118, :128 | **pinned** | `CHAIN_STEPS.fireworks.model` |
| explanation-audio.test.js:278 | **pinned** | the literal new id |
| interact-e2e.test.js:821 (the double's served model; `verifyServed` refuses another id) | **pinned** | the literal new id |
| explanation-fast-card.test.js:248/:250 (510 micros at $0.60/M) | **pinned to the old price** | 450 at $0.50/M |
| interact-bench-author.test.js:30, :36, :48 | mentioned (bound to `BENCH_MODELS`, not to CHAIN_STEPS) | unchanged |
| fixtures/explanation-attention-flow.json:2 | mentioned (the provenance of output recorded on 2026-11-08; the test reads only `spec`) | unchanged |
| scripts/explain-provider-smoke.mjs:2 | mentioned (a comment; the script reads the steps from `chainSteps`) | "Fireworks inkling-2-mini" |
| explanation-model-profiles.test.js:99-100, explanation-summary.test.js:38 | mentioned (gpt-oss named as today's Fireworks step) | updated |

**Comments.** These src comments now name inkling-2-mini as the Fireworks step:
- `explanation-models.js` `:26` (a `note` string in `EXPLANATION_CANDIDATES`), `:45-49` and `:56-57`.
- `explanation-fast-chain.js:2`, `explanation-audio.js:6`, `explanation-summary.js:8` and `interact-models.js:58`.

Three comments were kept as history, each with a dated note:
- **The `reasoning_effort` note** (`:45-49`) now says Fireworks documents the parameter for GPT-OSS models, the inkling-2-mini page does not, and the 2 Dec probes sent it and got HTTP 200 with schema JSON.
- **The `CHAIN_MAX_TOKENS` derivation** keeps its gpt-oss-120b numbers. One sentence was added: "These measurements are gpt-oss-120b's; the caps were not re-derived for inkling-2-mini, the Fireworks step since 2026-12-02."
- **`explanation-summary.js:21`** (the reason for the 300 cap) now says gpt-oss was the Fireworks step until 2026-12-02.

**Not changed:**
- `interact-models.js:104` `BENCH_MODELS` still lists `accounts/fireworks/models/gpt-oss-120b`. It is code; a bench run of that entry would now get HTTP 404, and the bench tests depend on the list.
- `docs/features/explain*` still names gpt-oss-120b.
- **`packages/web/wrangler.rabbit-hole-prod.jsonc` was not edited.** Its 8 Nov wording, quoted for the owner before any change (lines 114-116):

```
    // Written /explain author (owner model decision 2026-11-08, release 116; docs/features/explain/benchmarks/test-ledger.md "Arm E v2 on Gemini"): Gemini 3.5 Flash Lite first at low effort,
    // falling back to Fireworks gpt-oss-120b (never Opus, never Cerebras). Needs the GEMINI_API_KEY and FIREWORKS_API_KEY secrets (both set). Rollback: set "fireworks-low" (the previous
    // order: gpt-oss first, then Gemini) or "plan-default" for the plan model; EXPLANATION_FALLBACK stays on (default) so a failed first step goes to the second.
```

## Item 6: no provider call

**The request guard** (`guards-173.mjs`, the builder's, on 525641b92; the only later commit changes one test file):
- It loads main (`C:/s/r172-int`, 95e62082a) and the branch, and builds each step's request with `stepRequest` as the chain does (google-low, stream on).
- It covers 742 prompts in two forms: no plan, and planned with a seed.
- Gemini requests are compared byte for byte. Fireworks requests are compared with the `model` field removed, and each model checked against the exact expected id.

Its summary line:

`SUMMARY PASS: 492 references, 742 prompts x 2 forms = 1484 request pairs per step; Gemini byte-identical 1484/1484; Fireworks identical except model 1484/1484 (model accounts/fireworks/models/gpt-oss-120b -> accounts/fireworks/models/inkling-2-mini on all, 0 wrong); refused on both sides 0, on one side 0; step order {"google>fireworks":2968}`

**Suites**, each under the heavy lock:

| suite | commit | tests | pass | fail | as main? |
|---|---|---|---|---|---|
| control-plane `npm test` | 525641b92 | 5,089 | 5,075 | 6 | no: the fast-card test pinned the old price (fixed in a946a7e84) |
| control-plane `npm test` | **a946a7e84** | 5,089 | 5,076 | 5 | **yes**: the five `rabbit-hole-prod-config.test.js` failures of main |
| web `npm run test:unit` | 525641b92 | 7,704 | 7,676 | 0 | yes |
| `scripts/mvp-fast-path.test.mjs` | 525641b92 | 26 | 26 | 0 | yes |
| `scripts/ci/check-map.test.mjs` | 525641b92 | 22 | 21 | 1 | yes: the same 34 unclassified files |

## Item 2: the card summary (fireworks-low: inkling-2-mini first, then Gemini Flash Lite)

Run on the switch commit fa06e4abb, on a `git archive` copy of it. The real `writeSummary` was called against an in-memory ledger, with every provider call recorded (`sw-run.mjs`). The 20 recorded cards are delivered BASE cards of the Task 6 pass, one per distinct question, spread over the plan order.

| summaries | written by the Fireworks step (inkling-2-mini) | fell through to Gemini Flash Lite | none written | median ms (whole summary) | p90 ms | inkling-2-mini call: median / p90 ms | inkling answers cut off at the 300-token cap | Gemini answers cut off at it | settled cost |
|---|---|---|---|---|---|---|---|---|---|
| 20 | **4** | 15 | 1 | 1508 | 1622 | 926 / 1009 | **17 of 20** | 1 of 16 | US$0.00585 |

Per card (each a recorded card of the Task 6 BASE arm, main 95e62082a; its prose without the diagram fences, as the route sends it):

| card (idx) | question | written by | inkling-2-mini: finish, completion tokens (of them reasoning) | ms | the summary |
|---|---|---|---|---|---|
| 1 | how does the water cycle work? | fireworks | stop, 289 (245) | 951 | Solar energy evaporates water into vapor, which cools into clouds and falls as precipitation, then runs off into oceans to restart the cycle. |
| 4 | how does a binary search tree work? | google | length, 300 (298) | 1542 | A binary search tree organizes data by splitting keys into left and smaller or right and larger branches for fast searching. |
| 10 | what happens during mitosis? | google | length, 300 (298) | 1516 | Mitosis divides a single cell into two identical daughter cells through several precise phases. |
| 13 | mitosis vs meiosis | google | length, 300 (298) | 1553 | Mitosis produces identical somatic cells for growth, while meiosis creates genetically diverse gametes for reproduction. |
| 19 | how does a hash table work? | google | length, 300 (298) | 1535 | A hash table uses a hash function to map keys to memory indices for fast data retrieval and handles collisions using methods like chaining. |
| 25 | explain recursion | google | length, 300 (298) | 1595 | Recursion happens when a function calls itself until it reaches a base case that stops the loop. |
| 28 | what is the difference between depth-first and breadth-first search? | google | length, 300 (298) | 1197 | Depth-first search goes deep along one branch first, while breadth-first search visits all neighbours at the current depth before moving deeper. |
| 32 | how does a GPU run matrix multiplications? | google | length, 300 (298) | 1464 | GPUs speed up matrix multiplication by dividing matrices into tiles processed in parallel using fast on-chip memory. |
| 35 | what is a convolutional neural network? | google | length, 300 (298) | 1508 | Convolutional neural networks process image data using filters, activation functions, and pooling to extract spatial features and classify inputs efficiently. |
| 39 | what is a vector database? | google | length, 300 (298) | 1518 | Vector databases store data as numerical embeddings to enable semantic search and AI applications. |
| 43 | what is a learning rate schedule? | google | length, 300 (298) | 1446 | Gradually shrinking the learning rate during neural network training helps the optimizer successfully converge without oscillating. |
| 46 | how does KV caching speed up inference? | fireworks | stop, 205 (167) | 717 | KV caching stores earlier keys and values so each new token only projects itself, avoiding repeated work and making generation faster. |
| 50 | what is a random forest? | google | length, 300 (298) | 1502 | A random forest combines multiple decision trees trained on random data subsets to reduce overfitting and improve prediction accuracy. |
| 53 | what is a computational graph? | fireworks | stop, 273 (235) | 866 | A computational graph links operations as nodes and values as edges, tracking forward calculations so backpropagation can apply the chain rule. |
| 58 | what is cross entropy | fireworks | length, 300 (258) | 969 | Cross entropy scores how surprised a model is by the true label. |
| 68 | how do the generator and discriminator in a GAN work together? | google | length, 300 (298) | 1392 | Generative adversarial networks use two competing neural networks to produce increasingly realistic data samples. |
| 120 | When the word sat attends to the sentence the cat sat on the mat, which words matter most? | google | length, 300 (298) | 1715 | Self-attention calculates token relevance using dot products and softmax to reveal contextual relationships. |
| 124 | How is the Gemma 3 27B decoder arranged and what is inside its feed-forward block? | none (empty) | length, 300 (298) | 2014 |  |
| 128 | How does a transformer turn the words in a sentence into embeddings? | google | length, 300 (298) | 1516 | Transformers convert sentence tokens into identical high dimensional vectors using an embedding lookup table. |
| 132 | Why does a transformer use more than one attention head? | google | length, 300 (270) | 1622 | Transformers use multiple attention heads to process different sentence parts simultaneously and avoid blending unrelated concepts. |

**Every refusal, verbatim.** A summary step fails when its answer gives no usable sentence (`writeSummary`: an unreadable or empty answer is a failed step, and the next step runs). Each inkling-2-mini answer that did:

```
card 4: HTTP 200, finish_reason "length", content null, usage {"prompt_tokens":175,"completion_tokens":300,"total_tokens":475,"prompt_tokens_details":{"cached_tokens":0},"completion_tokens_details":{"accepted_prediction_tokens":null,"reasoning_tokens":298,"rejected_prediction_tokens":null}}
card 10: HTTP 200, finish_reason "length", content null, usage {"prompt_tokens":162,"completion_tokens":300,"total_tokens":462,"prompt_tokens_details":{"cached_tokens":0},"completion_tokens_details":{"accepted_prediction_tokens":null,"reasoning_tokens":298,"rejected_prediction_tokens":null}}
card 13: HTTP 200, finish_reason "length", content null, usage {"prompt_tokens":160,"completion_tokens":300,"total_tokens":460,"prompt_tokens_details":{"cached_tokens":0},"completion_tokens_details":{"accepted_prediction_tokens":null,"reasoning_tokens":298,"rejected_prediction_tokens":null}}
card 19: HTTP 200, finish_reason "length", content null, usage {"prompt_tokens":139,"completion_tokens":300,"total_tokens":439,"prompt_tokens_details":{"cached_tokens":0},"completion_tokens_details":{"accepted_prediction_tokens":null,"reasoning_tokens":298,"rejected_prediction_tokens":null}}
card 25: HTTP 200, finish_reason "length", content null, usage {"prompt_tokens":176,"completion_tokens":300,"total_tokens":476,"prompt_tokens_details":{"cached_tokens":0},"completion_tokens_details":{"accepted_prediction_tokens":null,"reasoning_tokens":298,"rejected_prediction_tokens":null}}
card 28: HTTP 200, finish_reason "length", content null, usage {"prompt_tokens":140,"completion_tokens":300,"total_tokens":440,"prompt_tokens_details":{"cached_tokens":0},"completion_tokens_details":{"accepted_prediction_tokens":null,"reasoning_tokens":298,"rejected_prediction_tokens":null}}
card 32: HTTP 200, finish_reason "length", content null, usage {"prompt_tokens":155,"completion_tokens":300,"total_tokens":455,"prompt_tokens_details":{"cached_tokens":0},"completion_tokens_details":{"accepted_prediction_tokens":null,"reasoning_tokens":298,"rejected_prediction_tokens":null}}
card 35: HTTP 200, finish_reason "length", content null, usage {"prompt_tokens":180,"completion_tokens":300,"total_tokens":480,"prompt_tokens_details":{"cached_tokens":0},"completion_tokens_details":{"accepted_prediction_tokens":null,"reasoning_tokens":298,"rejected_prediction_tokens":null}}
card 39: HTTP 200, finish_reason "length", content null, usage {"prompt_tokens":150,"completion_tokens":300,"total_tokens":450,"prompt_tokens_details":{"cached_tokens":0},"completion_tokens_details":{"accepted_prediction_tokens":null,"reasoning_tokens":298,"rejected_prediction_tokens":null}}
card 43: HTTP 200, finish_reason "length", content null, usage {"prompt_tokens":179,"completion_tokens":300,"total_tokens":479,"prompt_tokens_details":{"cached_tokens":0},"completion_tokens_details":{"accepted_prediction_tokens":null,"reasoning_tokens":298,"rejected_prediction_tokens":null}}
card 50: HTTP 200, finish_reason "length", content null, usage {"prompt_tokens":124,"completion_tokens":300,"total_tokens":424,"prompt_tokens_details":{"cached_tokens":0},"completion_tokens_details":{"accepted_prediction_tokens":null,"reasoning_tokens":298,"rejected_prediction_tokens":null}}
card 68: HTTP 200, finish_reason "length", content null, usage {"prompt_tokens":144,"completion_tokens":300,"total_tokens":444,"prompt_tokens_details":{"cached_tokens":0},"completion_tokens_details":{"accepted_prediction_tokens":null,"reasoning_tokens":298,"rejected_prediction_tokens":null}}
card 120: HTTP 200, finish_reason "length", content null, usage {"prompt_tokens":161,"completion_tokens":300,"total_tokens":461,"prompt_tokens_details":{"cached_tokens":0},"completion_tokens_details":{"accepted_prediction_tokens":null,"reasoning_tokens":298,"rejected_prediction_tokens":null}}
card 124: HTTP 200, finish_reason "length", content null, usage {"prompt_tokens":197,"completion_tokens":300,"total_tokens":497,"prompt_tokens_details":{"cached_tokens":0},"completion_tokens_details":{"accepted_prediction_tokens":null,"reasoning_tokens":298,"rejected_prediction_tokens":null}}
card 128: HTTP 200, finish_reason "length", content null, usage {"prompt_tokens":158,"completion_tokens":300,"total_tokens":458,"prompt_tokens_details":{"cached_tokens":0},"completion_tokens_details":{"accepted_prediction_tokens":null,"reasoning_tokens":298,"rejected_prediction_tokens":null}}
card 132: HTTP 200, finish_reason "length", content "{\"summary\":\"Multi-head attention lets separate heads focus on different relationships at once, avoiding one blended", usage {"prompt_tokens":197,"completion_tokens":300,"total_tokens":497,"prompt_tokens_details":{"cached_tokens":0},"completion_tokens_details":{"accepted_prediction_tokens":null,"reasoning_tokens":270,"rejected_prediction_tokens":null}}
```

The one summary that no step wrote (card 124): Gemini Flash Lite also stopped at the cap. HTTP 200, finish_reason "length", content "Here is the JSON requested:\n```", usage {"completion_tokens":9,"prompt_tokens":171,"total_tokens":467}. `writeSummary` returned `{ summary: null, outcome: "empty" }`.


## Item 5: answers cut off at their cap

| item | cap | calls | cut off at the cap | the order's limit |
|---|---|---|---|---|
| 2. card summary | `SUMMARY_MAX_TOKENS` 300 | inkling-2-mini 20; Gemini Flash Lite 16 | **inkling 17 of 20**; Gemini 1 of 16 | 2 of 20: **exceeded** |
| 3. fireworks-low as the author's first step | `CHAIN_MAX_TOKENS.low` 3,000 | not run (stopped) | | |
| 4. audio script fallback | `SCRIPT_MAX_TOKENS` 3,000 | not run (stopped) | | |
| the 13 earlier asks (CANDIDATES.md, inkling-2-mini as the author's second step) | `CHAIN_MAX_TOKENS.low` 3,000 | 16 calls (13 first answers, 3 repairs) | 1 (task2a-117, first answer); output tokens per call min 702, median 1,366, max 3,000 | within |

Proposal (section "Read first", item 4): `SUMMARY_MAX_TOKENS` 300 to 1,000. No cap was changed.

## Item 7: Fireworks' own pages (read 2026-12-02)

`https://fireworks.ai/models/fireworks/inkling-2-mini` (HTTP 200):
- The page has a section headed "Available Serverless". Its price line reads "$0.15 / $0.015 / $0.50 Per 1M Tokens (input/cached input/output)", and the line under it "Run queries immediately, pay only for usage".
- It also says: "Serverless: Supported" and "Inkling 2 Mini is available via Fireworks' serverless API, where you pay per token". It shows "Created on: 23 NOV, 2026".
- It has no deprecation or removal notice. It says nothing about structured output, JSON schema or `reasoning_effort`; it lists "Function Calling: Supported".

`https://docs.fireworks.ai/updates/changelog` (HTTP 200):
- **Entries naming inkling-2-mini or Inkling 2 Mini: none** in the part read verbatim (2026-12-01 back to 2026-05-14). The rest of the page was summarised by the fetching tool, not read verbatim; that summary found none either.
- **The entry of 2026-10-19.** Its title is "Upcoming Serverless deprecation: GPT OSS 120B, Inkling, Nemotron, and US endpoints for MiniMax M3 and GLM 5.3 Flash". It says: "Several Serverless models will be decommissioned on November 7, 2026 to better serve newer, higher-performance replacements. This applies only to serverless inference. Dedicated deployments and Reserved Throughput are unaffected."
- **The models it names:**
  - "GPT OSS 120B — move to a dedicated deployment of GPT OSS 120B"
  - "Inkling — migrate to Muse Spark Open (US endpoint, 50% US regional premium waived)"
  - "NVIDIA Nemotron 3 Ultra"
  - "NVIDIA Nemotron 3.5 Lightning 30B A3B"
  - "MiniMax M3 (US endpoint only)"
  - "GLM 5.3 Flash (US endpoint only) — migrate to DeepSeek V4.1 Flash 1017 (US endpoint). The global GLM 5.3 Flash endpoint remains available."
- **The entry says "Inkling" with no version**, and the inkling-2-mini page was created on 23 Nov, after it. The key's `accounts/fireworks/models/inkling` answered NOT_FOUND on 2 Dec (CANDIDATES.md, probe 1).
- **No dated removal after 7 Nov** in the part read verbatim; the newest entry is 2026-12-01. `https://fireworks.ai/changelog` answers HTTP 404.

## Task B: a dead provider step must be noticed (proposal only, nothing built)

**What `scripts/explain-provider-smoke.mjs` checks today** (main 95e62082a, 42 lines, last changed 5bfcecada on 2026-11-08):
- **The request.** It builds the real author request for "Why does ice float on water?" with the profile **`fireworks-low`**, hard-coded, which is not the production profile `google-low`. Both profiles have the same two steps, in the other order.
- **The calls.** It sends one request per step with the chain's own `stepRequest` and `stream: false`: Fireworks gpt-oss-120b on main, then Gemini Flash Lite.
- **A pass** is HTTP 200, a schema-valid `make_explanation` answer, and every visual parsing. Each step prints one `PASS` or `FAIL` line. The exit code is 0, 1 when a step failed, or 2 when it refused to run.
- **What it needs to run.** It runs only with `EXPLAIN_PROVIDER_SMOKE=yes-spend-approved`, and both keys must be in the environment of that one command; it never reads `.env`.
- **Nothing runs it.** No workflow, launcher or test calls it; the only other mention is `docs/features/explain.md:333`.
- **The author request only.** It does not send the summary, audio or interact requests, so it would not have caught item 2's finding.

**What it would have printed on 25 Nov.** This is inferred, not run that day. The same key got HTTP 404 NOT_FOUND from gpt-oss-120b in the M1 measurement (checks/same-json/four/REPORT.md) and on 2 Dec (REPORT.md section 1), and the changelog dates the removal 7 Nov:

```
FAIL fireworks accounts/fireworks/models/gpt-oss-120b: HTTP 404 in <ms> ms: Model not found, inaccessible, and/or not deployed
PASS google gemini-3.5-flash-lite: HTTP 200 in <ms> ms, <n> visual(s), usage {...}
```

Exit code 1. Whether the Gemini line would have been PASS depends on that day's answer, which is not known.

**The smallest way to run it at every release.**
- **Where:** one block in `C:/s/spec/release-queue/release-mvp.sh`, between line 55 (`echo "checks ok: ..."`) and line 56 (`[ $CHECK = 1 ] && { echo "CHECK COMPLETE ..."`), run only when `CHECK=1`. The owner's `.cmd` runs the check step before the release step, so the block runs once per release.
- **What it runs:** `node "$W/scripts/explain-provider-smoke.mjs"`, from the candidate's worktree, so it tests the candidate's chain. Release 173, for instance, would be checked with inkling-2-mini, not the dead id.
- **The keys:** `EXPLAIN_PROVIDER_SMOKE=yes-spend-approved` and the two keys go into that one command's environment, read by name from `small-deploy/.env` and never printed, as the fallback scripts read them.
- **A failure:** `die "a provider step of the production chain failed (the FAIL line above); nothing was pushed"`.
- **Cost per run:** two author calls with the ~4,400-token author request. inkling-2-mini about US$0.0015 (CANDIDATES.md, probe 2: US$0.0012 to US$0.0015). Gemini Flash Lite about US$0.002 (bench: a mean of 3,977 input tokens at US$0.30 per 1M, plus up to 3,000 output tokens at US$2.50 per 1M). That is under US$0.01 a release.
- **How a failure reaches the owner:** the check step stops at its first failure (the launcher prints "Stops at the first failure"). The `FAIL` line is in the console and in `C:/s/spec/logs/release-all-<pin>-check-<ts>.log`, and nothing is pushed.
- **A side effect:** a release that only fixes something else is blocked while a provider is down. The owner can then re-run without the smoke; that switch would be one variable in the `.cmd`, which is not built.

## Not checked

- **Items 3 and 4** (not run, stopped by the order): the fireworks-low author asks and the audio script fallback.
- **Whether 1,000 is enough for the summary.** Not measured.
- **Whether `reasoning_effort: "low"` changes how much inkling-2-mini reasons.** Its page does not document the parameter.
- **The interact build with inkling-2-mini.** Not sent.
- **Pinned versus mentioned ids.** That the builder's split matches each test's intent was not checked by a second reader.
- **The summary's 300 cap with Gemini Flash Lite as the first step.** Only the fall-through was seen: 1 of 16 cut off.
- **The production behaviour of the summary today:** with gpt-oss-120b NOT_FOUND, every summary in production first spends a failed Fireworks call and then goes to Gemini. Not counted; the 14-day count (REPORT.md section 5) covers Explain asks, not summaries.

## Files beside this report

All of them are in `switch/`:
- **The summary measurement:** `summary.jsonl` (the 20 summaries: every call's status, finish reason, usage and content, plus the ledger rows), `sw-run.mjs` (the harness) and `summary-report.mjs`.
- **The builder's offline proof:** `guards-173.mjs`, `guards.json` and the suite logs' totals.
