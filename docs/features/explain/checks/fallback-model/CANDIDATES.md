# The fallback candidates, measured (reviewer's order of 2026-12-02, Task B)

Written by the lead on 2026-12-02. Purpose: the owner picks the replacement for `accounts/fireworks/models/gpt-oss-120b` from numbers. **Nothing here is acted on.** No production code changed, no profile changed on main, nothing released. Cerebras was not measured, because the 8 Nov order stands.

## Read first

| candidate (the second step of google-low) | asks | cards delivered | valid on its first answer | step ms, median / p90 | settled cost per ask | lost asks and why |
|---|---|---|---|---|---|---|
| **gemini-3.5-flash** | 13 | **8** | 7 | 10,982 / 12,017 | US$0.0099 | 5, all `provider_timeout`: the Gemini deadline of 12 s ran out. That is 4 of the 5 no-plan asks |
| **glm-5p3-flash** (Fireworks) | 13 | **11** | 10 | 3,914 / 8,013 | US$0.0008 | 2, both `provider_timeout`: the Fireworks deadline of 8 s ran out |
| **inkling-2-mini** (Fireworks) | 13 | **12** | 10 | 3,769 / 7,119 | US$0.0018 | 1, `validation_error`: the first answer was cut off, and the repair had no valid visual |
| today's gpt-oss-120b | (13) | 0 | 0 | | | every call is HTTP 404 NOT_FOUND. Its model page now says "Serverless: Not Supported" |

1. **The asks are the 13 recorded asks whose two Gemini answers were both refused**: 2 in release 171's MAIN arm and 11 in M3a's BASE arm (list below). In production these asks are lost today, because the fallback step is NOT_FOUND. Each candidate ran once per ask, with the same plan and seed for all three. 13 asks is a small sample and one pass each: this harness's spread from run to run is not known.
2. **Settled cost leaves out the timed-out calls.** The 7 calls that ran out of time (5 Gemini, 2 GLM) keep their reservations, because the provider may still bill them: US$0.3404 reserved for gemini-3.5-flash and US$0.0097 for glm-5p3-flash. Their real cost is unknown.
3. **gemini-3.5-flash's price row is an estimate.** pricing-registry.js:74-77 marks it ESTIMATE ("second hand: the 3.6 release notes") and says the model "is deprecated and routed to gemini-3.6-flash". The served model id the calls reported was `gemini-3.5-flash`.
4. **The two Fireworks models were chosen by test, not by name.** All 20 chat model ids of the key's list got the chain's request shape: 18 accepted it. The 9 priced in gpt-oss-120b's band then got main's real fallback request for two asks. glm-5p3-flash and inkling-2-mini were the only two that answered both with JSON that parses and holds the required fields, inside the 8 s Fireworks deadline. Both tables are below.
5. **The no-plan asks need a picture generator this harness lacks** (M3a's report, item 3). Gemini's recorded answers to 5 of them were `picture` visuals. The two Fireworks candidates delivered all 5, each card with one diagram. gemini-3.5-flash timed out on 4 of them. It delivered the fifth (task2a-140) after its repair, but that card's body (643 characters) has no visual fence, although its answer's visual was a timeline diagram. Why the diagram is not in the body was not looked into.

**Spend: about US$0.57 of the US$1.00 stop line.**
- Settled candidate calls: US$0.1581.
- Reservations kept for the 7 timed-out calls: US$0.3501.
- The two Fireworks probes: US$0.0543, computed from each answer's usage at the page prices.
- 15 planner calls at the harness's estimate of US$0.0002 each.

The run stopped once at its stop line, after 35 of 39 runs. Its count had included the reservation of the Gemini step that the harness fails locally (US$0.0137 a run): that step is never sent, so it costs nothing. I took that row out of the count and resumed for the last 4 runs. No result changed.

## The asks

Each is an ask whose recorded Gemini step failed with `failedOn: ["validation_error", "validation_error"]`, followed by `fireworks: provider_error` (NOT_FOUND):

| ask | source (arm 'before') | question | depth | plan (recorded) | the recorded Gemini refusal |
|---|---|---|---|---|---|
| four-12 | four/results.jsonl (main b29b6bdd7) | Does top-k filtering affect the reported probability of the chosen token? | detailed | transformation | explanation_missing_visual |
| four-14 | four/results.jsonl | the same question, another repeat | detailed | transformation | explanation_missing_visual |
| task2a-64 | task2a/results.jsonl (M2 tip 547ac84d8) | what is the difference between precision and recall? | balanced | matrix | explanation_missing_visual (every diagram invalid) |
| task2a-94 | task2a | what is entropy? | detailed | transformation | explanation_missing_visual |
| task2a-101 | task2a | what does softmax do? | brief | transformation | explanation_missing_visual |
| task2a-117 | task2a | what is the difference between precision and recall? | balanced | matrix | explanation_missing_visual |
| task2a-128 | task2a | How does a transformer turn the words in a sentence into embeddings? | balanced | block-stack | explanation_missing_visual |
| task2a-131 | task2a | How does a transformer mix the word values after it has attention weights? | balanced | token-links | explanation_missing_visual |
| task2a-136 | task2a | how does the water cycle work? | balanced | no plan | explanation_missing_visual |
| task2a-138 | task2a | how is Earth's atmosphere structured? | balanced | no plan | explanation_missing_visual |
| task2a-140 | task2a | how did the Roman Empire rise and fall? | balanced | no plan | explanation_missing_visual |
| task2a-145 | task2a | what happens during mitosis? | balanced | no plan | explanation_missing_visual |
| task2a-152 | task2a | how is Earth's atmosphere structured? | balanced | no plan | explanation_missing_visual |

## How it was run

- **One tree: main 95e62082a.** It is a `git archive` copy at `C:/s/same-json-run/fb/tree`, never committed, with two patches in that copy only (`patch-tree.mjs`):
  - **Profiles.** Each `fb-<candidate>` profile is google-low's author role with its one fallback step replaced by the candidate.
  - **Prices.** Fireworks price rows for the candidates, from each model's page, in the same form as the gpt-oss-120b rows.
- **The Gemini step is failed on purpose.** The harness answers the gemini-3.5-flash-lite request itself with HTTP 503, so the chain moves on as it did after the two recorded refusals.
- **The candidate gets exactly the request main builds for the fallback step**, with its own model id. Main's chain sends the next step "the SAME request" (explanation-fast-chain.js:3, and `generateWithFallbacks` builds every step from the same input and options). Each step makes its own call and its one repair, is validated by main's validator, and runs under main's per-call deadlines (Gemini 12 s, Fireworks 8 s). Its cost is settled by main's spend ledger in memory.
- **Same seed and plan.** Each ask's `requestSeed` is `bench-<idx>-<rep>`, as recorded. The planner (TypeSafe) was called once per ask, and its answer was cached and replayed for all three candidates. The planned kind matched the recorded one on all 8 planned asks. For task2a-94 the first two draws gave `relationship`, so the planner was asked again and the third draw (`transformation`) was kept.
- **Capture.** Before the measurement, `--capture` ran the same path with today's model and saved the Fireworks request main builds (`requests/<ask>.json`) without sending it. The second Fireworks probe used those requests.
- **The harness** is `fb-run.mjs`, derived from the same-JSON bench harness (`task2a/run-2a.mjs`): the same env, in-memory ledger and record fields. Its report is `fb-report.mjs`.

## Choosing the two Fireworks models

**Probe 1: the chain's request shape** (`probe-fw.mjs`). Each of the 20 `accounts/fireworks/models/*` chat ids of the key's list got one tiny request with the shape the Fireworks step sends: `stream: true`, `max_tokens`, `reasoning_effort: "low"`, `temperature: 0`, `seed: 7`, a system and a user message, and `response_format` `json_schema` strict. Not probed:
- `gpt-oss-120b` (known NOT_FOUND).
- The embedding and reranker models.
- The 14 `accounts/fireworks/routers/*` ids and `auto` / `firerouter/auto`: they route to a model rather than name one, and a chain step pins one model id.

| id | HTTP | ms | finish | answer is the schema JSON | cost | error |
|---|---|---|---|---|---|---|
| deepseek-v4p1-flash | 200 | 839 | stop | yes | US$0.000147 |  |
| deepseek-v4p1-flash-1017 | 200 | 1506 | stop | yes | US$0.000121 |  |
| ember-1 | 200 | 1807 | stop | yes | US$0.0021 |  |
| glm-5p3 | 200 | 3948 | stop | yes | US$0.000252 |  |
| glm-5p3-flash | 200 | 770 | stop | yes | US$0.000029 |  |
| hy4-flash | 200 | 2374 | stop | yes | US$0.000081 |  |
| inkling | 404 | 24 | - | no | US$0 | `{"error":{"message":"Model not found, inaccessible, and/or not deployed","param":"model","code":"NOT_FOUND","type":"error"},"request_id":"chatcmpl-59766448db9c44a3ae82ade5641013f4"}` |
| inkling-2-mini | 200 | 624 | stop | yes | US$0.00008 |  |
| inkling-2-small | 200 | 4063 | stop | yes | US$0.000146 |  |
| kimi-k3 | 200 | 2952 | stop | yes | US$0.002625 |  |
| kimi-k3p1-pro | 200 | 3030 | stop | yes | US$0.00148 |  |
| minimax-m3 | 200 | 991 | stop | yes | US$0.000119 |  |
| minimax-m3p1-flash | 200 | 1148 | stop | yes | US$0.000073 |  |
| muse-spark-open | 200 | 3622 | stop | yes | US$0.001326 |  |
| nemotron-3-ultra-nvfp4 | 200 | 579 | stop | yes | US$0.000191 |  |
| nemotron-lightning-3p5-30b-a3b | 200 | 1462 | stop | yes | US$0.000106 |  |
| qwen3p8-2p4t-a95b | 200 | 2537 | stop | yes | US$0.000666 |  |
| qwen3p8-max | 200 | 2127 | stop | yes | US$0.000666 |  |
| qwen4-max | 200 | 1840 | stop | yes | US$0.000722 |  |
| rune | 400 | 53 | - | no | US$0 | `{"error":{"object":"error","type":"invalid_request_error","code":"unsupported_endpoint","message":"This model only serves /v1/systemone."}}` |

Probe 1 cost US$0.0109 (from each answer's usage at the page prices). 18 of 20 accepted the shape; `inkling` answers NOT_FOUND (its page: "Serverless: Not Supported"), `rune` serves only /v1/systemone.

**Probe 2: main's real fallback request** (`probe-real.mjs`). The 9 of the 18 whose page price is in gpt-oss-120b's band (input at most US$0.30 and output at most US$1.20 per 1M tokens; gpt-oss-120b was US$0.15 / US$0.60) and whose model page shows a serverless price (so not nemotron-3-ultra-nvfp4, whose page says "Serverless: Not Supported") were each sent the request main builds today for the fallback step (`requests/<ask>.json`), unchanged except the model id, for a planned ask (task2a-128, block-stack) and the no-plan ask with the largest schema (task2a-136). No deadline was applied here; the Fireworks step's deadline in production is 8 s.

| ask | id | HTTP | ms | finish | parses, required fields | input / output tokens | cost |
|---|---|---|---|---|---|---|---|
| task2a-128 | deepseek-v4p1-flash | 200 | 13720 | length | no, no | 5711 / 3000 | US$0.005313 |
| task2a-128 | deepseek-v4p1-flash-1017 | 200 | 8793 | stop | yes, yes | 5711 / 1663 | US$0.003709 |
| task2a-128 | glm-5p3-flash | 200 | 4856 | stop | yes, yes | 3809 / 597 | US$0.00087 |
| task2a-128 | hy4-flash | 200 | 19440 | length | no, no | 3890 / 3000 | US$0.001115 |
| task2a-128 | inkling-2-mini | 200 | 4410 | stop | yes, yes | 4495 / 1602 | US$0.001475 |
| task2a-128 | inkling-2-small | 200 | 12467 | stop | yes, yes | 4495 / 1259 | US$0.002608 |
| task2a-128 | minimax-m3 | 200 | 16258 | length | no, no | 3925 / 3000 | US$0.004777 |
| task2a-128 | minimax-m3p1-flash | 200 | 16551 | stop | yes, yes | 3998 / 1847 | US$0.001708 |
| task2a-128 | nemotron-lightning-3p5-30b-a3b | 200 | 7035 | length | no, no | 3963 / 3000 | US$0.000798 |
| task2a-136 | deepseek-v4p1-flash | 200 | 7414 | stop | yes, yes | 8329 / 1416 | US$0.004198 |
| task2a-136 | deepseek-v4p1-flash-1017 | 200 | 9796 | stop | yes, yes | 8329 / 1871 | US$0.004744 |
| task2a-136 | glm-5p3-flash | 200 | 3156 | stop | yes, yes | 3959 / 443 | US$0.000815 |
| task2a-136 | hy4-flash | 200 | 17650 | length | no, no | 4025 / 3000 | US$0.001125 |
| task2a-136 | inkling-2-mini | 200 | 3093 | stop | yes, yes | 4420 / 1040 | US$0.001183 |
| task2a-136 | inkling-2-small | 200 | 15001 | stop | yes, yes | 4420 / 792 | US$0.002118 |
| task2a-136 | minimax-m3 | 200 | 12905 | length | no, no | 4078 / 3000 | US$0.004823 |
| task2a-136 | minimax-m3p1-flash | 200 | 9313 | stop | yes, yes | 4151 / 850 | US$0.001133 |
| task2a-136 | nemotron-lightning-3p5-30b-a3b | 200 | 7371 | length | no, no | 4073 / 3000 | US$0.000804 |

Probe 2 cost US$0.0433. **Chosen: glm-5p3-flash and inkling-2-mini**, the only two that returned JSON with the schema's required fields on both requests within 8 s (glm-5p3-flash 4,856 and 3,156 ms; inkling-2-mini 4,410 and 3,093 ms). Four others hit the 3,000-token cap (`finish: length`, the answer cut off) on at least one request; deepseek-v4p1-flash-1017 (8,793 and 9,796 ms), inkling-2-small (12,467 and 15,001 ms) and minimax-m3p1-flash (16,551 and 9,313 ms) parsed but took longer than the 8 s deadline on at least one.

## The measurement

| candidate | asks tried | cards delivered | valid on its first answer | step ms median | step ms p90 | settled cost per ask | calls of unknown cost (timed out; reservation kept) | input tokens of the first call, mean |
|---|---|---|---|---|---|---|---|---|
| gemini-3.5-flash | 13 | 8 | 7 | 10982 | 12017 | US$0.0099 (settled US$0.1282 over 13) | 5 (US$0.3404 reserved) | 3952 (8 calls) |
| glm-5p3-flash | 13 | 11 | 10 | 3914 | 8013 | US$0.0008 (settled US$0.0100 over 13) | 2 (US$0.0097 reserved) | 3856 (11 calls) |
| inkling-2-mini | 13 | 12 | 10 | 3769 | 7119 | US$0.0018 (settled US$0.0228 over 13) | 0 (US$0.0000 reserved) | 4416 (13 calls) |

Per ask (ok = card delivered; 1st = valid on its first answer; R = delivered after the one repair; the reason code when lost; step ms):

| ask | question | depth | plan (now / recorded) | gemini-3.5-flash | glm-5p3-flash | inkling-2-mini |
|---|---|---|---|---|---|---|
| four-12 | Does top-k filtering affect the reported probability of the chosen token? | detailed | transformation / transformation | ok 1st 11356 ms | LOST provider_timeout 8013 ms | ok R 6597 ms |
| four-14 | Does top-k filtering affect the reported probability of the chosen token? | detailed | transformation / transformation | LOST provider_timeout 12007 ms | ok 1st 5289 ms | ok R 7119 ms |
| task2a-64 | what is the difference between precision and recall? | balanced | matrix / matrix | ok 1st 6294 ms | ok 1st 2764 ms | ok 1st 3875 ms |
| task2a-94 | what is entropy? | detailed | transformation / transformation | ok 1st 7977 ms | ok 1st 3086 ms | ok 1st 5650 ms |
| task2a-101 | what does softmax do? | brief | transformation / transformation | ok 1st 3238 ms | ok R 6562 ms | ok 1st 2313 ms |
| task2a-117 | what is the difference between precision and recall? | balanced | matrix / matrix | ok 1st 5056 ms | ok 1st 3425 ms | LOST validation_error 13607 ms |
| task2a-128 | How does a transformer turn the words in a sentence into embeddings? | balanced | block-stack / block-stack | ok 1st 6054 ms | ok 1st 5337 ms | ok 1st 4303 ms |
| task2a-131 | How does a transformer mix the word values after it has attention weights? | balanced | token-links / token-links | ok 1st 10982 ms | LOST provider_timeout 8016 ms | ok 1st 3376 ms |
| task2a-136 | how does the water cycle work? | balanced | no plan | LOST provider_timeout 12017 ms | ok 1st 3003 ms | ok 1st 3070 ms |
| task2a-138 | how is Earth's atmosphere structured? | balanced | no plan | LOST provider_timeout 12015 ms | ok 1st 3420 ms | ok 1st 2815 ms |
| task2a-140 | how did the Roman Empire rise and fall? | balanced | no plan | ok R 7028 ms | ok 1st 2892 ms | ok 1st 3187 ms |
| task2a-145 | what happens during mitosis? | balanced | no plan | LOST provider_timeout 12017 ms | ok 1st 4205 ms | ok 1st 3769 ms |
| task2a-152 | how is Earth's atmosphere structured? | balanced | no plan | LOST provider_timeout 12008 ms | ok 1st 3914 ms | ok 1st 2979 ms |

## Every refusal, verbatim

Each refused answer as the server's validator worded it (`learn_artifact_invalid`, attempt 0 = the first answer, 1 = the repair), each provider error line, and the message of each lost ask. A delivered ask with no refusal is not listed.

### gemini-3.5-flash

**four-14** (Does top-k filtering affect the reported probability of the chosen token?; detailed; planned transformation): LOST, provider_timeout

```
call to gemini-3.5-flash: This operation was aborted (the step's deadline ran out: 12 s, explanation-fast-chain.js CHAIN_ENDPOINTS)
lost: The explanation took too long to write, so nothing was added. Try again.
```

**task2a-136** (how does the water cycle work?; balanced; no plan): LOST, provider_timeout

```
call to gemini-3.5-flash: HTTP 200, headers after 11866 ms, This operation was aborted (the step's deadline ran out: 12 s, explanation-fast-chain.js CHAIN_ENDPOINTS)
lost: The explanation took too long to write, so nothing was added. Try again.
```

**task2a-138** (how is Earth's atmosphere structured?; balanced; no plan): LOST, provider_timeout

```
call to gemini-3.5-flash: HTTP 200, headers after 10561 ms, This operation was aborted (the step's deadline ran out: 12 s, explanation-fast-chain.js CHAIN_ENDPOINTS)
lost: The explanation took too long to write, so nothing was added. Try again.
```

**task2a-140** (how did the Roman Empire rise and fall?; balanced; no plan): delivered after the repair

```
attempt 0: explanation.body: requires at least 1 non-whitespace characters
```

**task2a-145** (what happens during mitosis?; balanced; no plan): LOST, provider_timeout

```
call to gemini-3.5-flash: HTTP 200, headers after 8573 ms, This operation was aborted (the step's deadline ran out: 12 s, explanation-fast-chain.js CHAIN_ENDPOINTS)
lost: The explanation took too long to write, so nothing was added. Try again.
```

**task2a-152** (how is Earth's atmosphere structured?; balanced; no plan): LOST, provider_timeout

```
call to gemini-3.5-flash: HTTP 200, headers after 1584 ms, This operation was aborted (the step's deadline ran out: 12 s, explanation-fast-chain.js CHAIN_ENDPOINTS)
lost: The explanation took too long to write, so nothing was added. Try again.
```

### glm-5p3-flash

**four-12** (Does top-k filtering affect the reported probability of the chosen token?; detailed; planned transformation): LOST, provider_timeout

```
call to accounts/fireworks/models/glm-5p3-flash: HTTP 200, headers after 5903 ms, This operation was aborted (the step's deadline ran out: 8 s, explanation-fast-chain.js CHAIN_ENDPOINTS)
lost: The explanation took too long to write, so nothing was added. Try again.
```

**task2a-101** (what does softmax do?; brief; planned transformation): delivered after the repair

```
attempt 0: explanation_bad_numbers: the rh-diagram spec states wrong numbers (diagram.after.items: After values must be softmax of the before values: softmax(2.0, 1.0, 0.5) = 63%, 23%, 14%, not 65%, 24%, 11%.)
```

**task2a-131** (How does a transformer mix the word values after it has attention weights?; balanced; planned token-links): LOST, provider_timeout

```
call to accounts/fireworks/models/glm-5p3-flash: HTTP 200, headers after 787 ms, This operation was aborted (the step's deadline ran out: 8 s, explanation-fast-chain.js CHAIN_ENDPOINTS)
lost: The explanation took too long to write, so nothing was added. Try again.
```

### inkling-2-mini

**four-12** (Does top-k filtering affect the reported probability of the chosen token?; detailed; planned transformation): delivered after the repair

```
attempt 0: explanation_bad_token: a {{d:...}} token was left in the card (its diagram is not valid, or it sits inside a diagram or a question); write tokens only in the prose, for a number of a valid diagram
```

**four-14** (Does top-k filtering affect the reported probability of the chosen token?; detailed; planned transformation): delivered after the repair

```
attempt 0: explanation_bad_token: a {{d:...}} token was left in the card (its diagram is not valid, or it sits inside a diagram or a question); write tokens only in the prose, for a number of a valid diagram
```

**task2a-117** (what is the difference between precision and recall?; balanced; planned matrix): LOST, validation_error

```
attempt 0: The artifact was cut off before it was complete
attempt 1: explanation_missing_visual: the card must keep one to three visuals; every diagram was invalid and none could be rebuilt in its own kind from its labels.
lost: explanation_missing_visual: the card must keep one to three visuals; every diagram was invalid and none could be rebuilt in its own kind from its labels.
```

## What a switch would change in code (main 95e62082a; not done)

**A Fireworks model (glm-5p3-flash or inkling-2-mini) in place of gpt-oss-120b:**
- **The model id.** Change `packages/control-plane/src/explanation-models.js:50`, `CHAIN_STEPS.fireworks.model`. `chainRole` (`:65-66`) needs no change, because google-low already falls back to `CHAIN_STEPS.fireworks`.
- **Prices.** Add two rows to `packages/control-plane/src/pricing-registry.js` beside `:69-70` (the gpt-oss-120b rows): input and output from the model's page.
  - glm-5p3-flash: US$0.15 and US$0.50 per 1M tokens.
  - inkling-2-mini: US$0.15 and US$0.50 per 1M tokens.
  - The pricing page itself has no row for inkling-2-mini; its model page shows the price.
- **Comments that name gpt-oss-120b.** None changes behaviour.
  - `explanation-models.js:26` and `:54-63`.
  - `:45-47`: the `reasoning_effort` note cites Fireworks' documentation for GPT-OSS models. Neither candidate's model page documents `reasoning_effort` or JSON schema output. Both accepted the parameter (HTTP 200, schema JSON), but whether it changes how they reason is not documented.
  - `explanation-fast-chain.js:2`, `explanation-audio.js:6`, `explanation-summary.js:8`, `interact-models.js:58`.
  - `packages/web/wrangler.rabbit-hole-prod.jsonc:114-116`.
- **Tests and scripts that name gpt-oss-120b** (lines, from `git grep -c`):
  - `explanation-fast-chain.test.js` 7, `interact-fast-build.test.js` 5, `interact-bench-author.test.js` 3, `explanation-audio.test.js` 1, `interact-e2e.test.js` 1.
  - The fixture `explanation-attention-flow.json` 1 and `scripts/explain-provider-smoke.mjs` 1.
  - Which of these pin the id, rather than mention it, was not checked.

**gemini-3.5-flash as the second step:**
- **A new step.** `CHAIN_STEPS` (`explanation-models.js:49-53`) has one step per provider, and `google` is `gemini-3.5-flash-lite` (`:52`). A second Google step needs a new entry, and `chainRole`'s fallback for a `google` primary (`:66`, today `[CHAIN_STEPS.fireworks]`) must name it. `checkRole` accepts it: provider `google` is in `CHAIN_PROVIDERS`.
- **Prices.** The rows exist (`pricing-registry.js:76-77`) but are ESTIMATE, and `:74-75` says the model is deprecated and routed to gemini-3.6-flash.
- **The deadline.** It stays Gemini's 12 s (`explanation-fast-chain.js` `CHAIN_ENDPOINTS.google`), which 5 of its 13 asks ran past.

## What else moves with the switch

**A Fireworks model in `CHAIN_STEPS.fireworks`:**
- **The card summary's first step.** `explanation-summary.js:52` runs the fireworks-low profile: Fireworks first, then Gemini Flash Lite. Today every summary first spends a NOT_FOUND call. After a switch the new model writes every summary, and its summary request (`json_schema`, `reasoning_effort: "low"`, `temperature: 0`) was not measured here.
- **The audio script's fallback.** `explanation-audio.js:33` and `:86` run google-low: Gemini Flash Lite, then `CHAIN_STEPS.fireworks`.
- **The interact build.**
  - `interact-models.js:64` reads `CHAIN_STEPS[provider]`.
  - `:71-72`: google-low's build falls back to Fireworks, and fireworks-low's build starts on it.
  - The production wrangler file sets no `INTERACT_*_PROFILE` (`:109-117` read), so production runs the default `opus-baseline` (`:93`), unless the dashboard sets one. The dashboard was not checked.
- **Other explanation profiles.**
  - fireworks-low, -medium and -high start on the new model; cerebras-* use it second.
  - The production file's documented rollback ("set "fireworks-low"", `wrangler.rabbit-hole-prod.jsonc:115`) points at the Fireworks step, so it is broken today as well.
- **The output caps** `CHAIN_MAX_TOKENS` (`explanation-models.js:56-64`) were measured on gpt-oss-120b. They were not re-derived for either candidate.

**gemini-3.5-flash as the second step:**
- It moves only google-low's fallback: the Explain author and the audio script.
- The card summary keeps Fireworks as its first step, so it stays broken.
- The interact build's google-low still falls back to the other provider, Fireworks, unless that changes too.

## Not checked

- **Run-to-run spread.** One pass of 13 asks per candidate. Neither the spread between runs nor how the candidates do on asks Gemini answers is known.
- **Cards not looked at.** No delivered card was looked at or judged beyond the server's own validation; `body` is in results.jsonl.
- **The other callers of a switched step.** The summary, audio-script and interact-build requests were not sent to any candidate.
- **gemini-3.5-flash's real price and the billing of timed-out calls** (7 calls, US$0.3501 reserved).
- **Pinned versus mentioned ids.** Whether the 19 test, fixture and script lines pin the model id or only mention it.
- **The planned kind of task2a-94** came from the third draw of the planner, the first that matched the recorded kind. All candidates got that same plan.
- **Production.** No production number. The owner's launcher `fallback-14d.cmd` (REPORT.md section 4) has not been run.

## Files beside this report

All of them are in `candidates/`:
- **Results:** `results.jsonl` (39 runs: every record with the candidate's raw answers, refusals, calls, ledger rows and the delivered body) and `run.log`.
- **Harness:** `fb-run.mjs`, `fb-report.mjs` and `patch-tree.mjs`.
- **Probes:** `probe-fw.mjs` / `probe-fw.out` (probe 1) and `probe-real.mjs` / `probe-real.out` (probe 2).
- **Inputs:** `requests/` (main's captured fallback requests, the input of probe 2) and `plans/` (the cached planner answers replayed for every candidate).
