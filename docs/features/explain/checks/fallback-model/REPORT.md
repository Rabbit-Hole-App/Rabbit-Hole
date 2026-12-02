# The fallback model: still unreachable, where it is used, the candidates, and a production count (owner order 2026-12-02, Task 2)

Written by the lead on 2026-12-02. Code facts are from main **b29b6bdd7f17c8b700aca15875f99fe7b6a377ae** (`rabbit-hole/main`; paths under `packages/control-plane/src` unless shown). A read-only agent surveyed the code; the lead re-read every line cited below on main. No code was changed. Nothing ran against production. The owner picks the replacement.

## 1. One call today: still NOT_FOUND

`fallback-probe.mjs` (beside this report) sent one chat request with the bench key (`FIREWORKS_API_KEY` read by name from `small-deploy/.env`, never printed): model `accounts/fireworks/models/gpt-oss-120b`, the message "Say OK.", `max_tokens` 16, `reasoning_effort` low. The answer, verbatim (`fallback-probe.out`):

```
chat accounts/fireworks/models/gpt-oss-120b at 12/2/2026, 11:35:27 AM PT: HTTP 404
{"error":{"message":"Model not found, inaccessible, and/or not deployed","param":"model","code":"NOT_FOUND","type":"error"},"request_id":"chatcmpl-5110a450de744bfaaa4f6fa6066a4f20"}
```

The same script also read the key's model list (`GET /inference/v1/models`, HTTP 200, no generation). It lists **39 ids, and `accounts/fireworks/models/gpt-oss-120b` is one of them**: the model is listed, but chat on it answers NOT_FOUND. The other 38 are in `fallback-probe.out`. This is the same answer as on 25 Nov and 30 Nov.

## 2. Every place that names this model as a step

`CHAIN_STEPS.fireworks` = `{ provider: 'fireworks', model: 'accounts/fireworks/models/gpt-oss-120b', credentialRef: 'FIREWORKS_API_KEY' }` (`explanation-models.js:50`). `chainRole` makes it the fallback of every `google-*` profile, the first step of every `fireworks-*` profile, and the second of three in every `cerebras-*` profile (`explanation-models.js:66`, profiles at `:76`). `roadmap-gemini` (`:75`, `fallbacks: []`) and `plan-default` never reach it.

| feature | where it enters | profile | Fireworks is |
|---|---|---|---|
| Explain author, `POST /api/learn/artifact` | `learn-artifact.js:117` (`explanationProfileFor`, `explanation-models.js:118`), `:214` (`generateWithFallbacks`) | `EXPLANATION_MODEL_PROFILE` = `google-low` (`packages/web/wrangler.rabbit-hole-prod.jsonc:117`) | **the fallback** (runs only after the Gemini step fails) |
| Explain card from Ctrl+K | `learn-inline.js:253` (`artifact = generateArtifact`), comment `:208` | the same | the fallback |
| Audio script | `explanation-audio.js:33` `SCRIPT_PROFILE = 'google-low'` (fixed in code), `:86` | always `google-low` | the fallback |
| Summary of a collapsed card | `explanation-summary.js:52` `resolveExplanationProfile('fireworks-low')` (fixed in code) | always `fireworks-low` | **the first step**: every summary calls Fireworks first, then Gemini |
| Interact build (build_author, build_repair) | `interact-models.js:58`, `:63`, `:70`; used at `explain-job.js:473` | `INTERACT_MODEL_PROFILE` or `INTERACT_BUILD_PROFILE` (`interact-models.js:18-19`) set to `google-low` or `fireworks-low`; the default is `opus-baseline` (`:93`) | the fallback (google-low) or the first step (fireworks-low). Neither variable is in a production wrangler file, so the checked-in config does not reach it; a dashboard-only variable cannot be seen from the repository |

Not a step: `interact-models.js:104` (`BENCH_MODELS`, benchmarks only), `explanation-benchmark.js:242` (a benchmark hash), `explanation-fast-chain.js:31` (the endpoint, 8 s deadline), `pricing-registry.js:69-70` (price rows). `packages/web/src` does not name it.

So with the model unreachable: an Explain, Ctrl+K or audio-script ask whose Gemini step fails is lost (nothing follows Fireworks), and every summary first spends one failed Fireworks request before Gemini writes it.

## 3. Candidates (no measurement)

| | (a) gpt-oss-120b on Cerebras | (b) another Fireworks serverless model | (c) gemini-3.5-flash as the second step |
|---|---|---|---|
| Profile in `explanation-models.js` | `cerebras-low/medium/high` (`:76`) run Cerebras first, then Fireworks, then Gemini. No profile puts Cerebras after Gemini (`google-*` falls back to Fireworks only, `:66`) | none; the repository names no other Fireworks model id (`CHAIN_STEPS.fireworks` is the only one). The key's model list today has 38 other ids (section 1), none measured | none; `CHAIN_STEPS.google` is `gemini-3.5-flash-lite` (`:52`). Flash appears only in `BENCH_MODELS` (`interact-models.js:104`) |
| Row in `pricing-registry.js` | yes: `cerebras` / `gpt-oss-120b` input and output (`:66-67`), VERIFIED 2026-11-08 | none | yes: `google` / `gemini-3.5-flash` input and output (`:76-77`), but **ESTIMATE**: "second hand: the 3.6 release notes"; `:74` says the model is routed to gemini-3.6-flash |
| Key name | `CEREBRAS_API_KEY` (`explanation-models.js:51`); not named in the production wrangler file, and whether the secret is set there cannot be read from the repository | `FIREWORKS_API_KEY` (`:50`); the production config says it is set (`wrangler.rabbit-hole-prod.jsonc:115`) | `GEMINI_API_KEY`, the same key as the first step; set (`:115`) |
| Owner order it would touch | **the 8 Nov order "Cerebras is never a fallback step"** (`explanation-models.js:54`, `explanation-fast-chain.js:3-4`, `wrangler.rabbit-hole-prod.jsonc:115` "never Opus, never Cerebras") | the 8 Nov model order (Gemini first, Fireworks gpt-oss-120b second, `wrangler.rabbit-hole-prod.jsonc:114-116`); ids are "as the coordinator verified them in each account's models list" (`explanation-models.js:45`); the chain sends `reasoning_effort`, which Fireworks documents for GPT-OSS models (`:46-47`). Changing `CHAIN_STEPS.fireworks` also changes the summary, audio and interact steps | the same 8 Nov model order (`wrangler.rabbit-hole-prod.jsonc:114-116`, `explanation-models.js:54-55`); both steps would then be on one provider; the 362-property schema limit was recorded for flash-lite (`explanation-fast-chain.js:99-102`) |

None of the three touches the "never Opus" orders (`explanation-fast-chain.js:4`, `wrangler.rabbit-hole-prod.jsonc:115`).

## 4. The production count: a launcher, prepared and not run

**`C:\s\spec\release-queue\fallback-14d.cmd`** (it runs `fallback-14d.sh`; copies beside this report). It is read-only and prints numbers only. It sends four single-SELECT statements (a guard refuses anything else) with `wrangler d1 execute rabbit-hole-learn-prod --remote --config packages/web/wrangler.rabbit-hole-prod.jsonc` from `C:/s/explain-8878` (main b29b6bdd7), the same pattern and Cloudflare key names as the owner's earlier `diag-prod-latest.cmd`. Output: the console and `C:\s\spec\logs\fallback-14d.txt`.

What production keeps that answers it: the usage ledger in `rabbit-hole-learn-prod` (`learn-migrations/0022-usage-accounting.sql`). `usage_actions` holds one row per ask (`feature` `'artifact'` for `/api/learn/artifact`, `learn-usage.js:47`; `status`, `result`, `started_at`). `usage_attempts` holds one row per provider step with `provider` and `model`, written when each fast-chain step reserves (`learn-spend-ledger.js:46`). Rows are never pruned (0022 header). There is **no per-ask "fallback taken" flag**, so the launcher derives it:

- Explain asks = `'artifact'` actions in the window with a step on `google` or `fireworks` (the fast chain).
- moved to the second provider = those with a `fireworks` step.
- delivered = those that ended `completed` with result `full`. This is a proxy: `learn-artifact.js:494` writes `none` only for a validation error. It also prints how many Fireworks steps answered (`settled`), the asks by status and result, and the steps by provider, model and status.

The exact per-ask record (outcome and every step's provider, model and outcome) is the R2 archive `explain-archive/<date>/<id>.json` in `rabbit-hole-prod-learn-media` (`learn-storage.js:12-21`, written at `learn-artifact.js:496` and `:500`). The repository has no reader for it, and the launcher does not read it. Workers Logs also carry an `explanation_step` line per step (`explanation-fast-chain.js:268`); their retention is not stated in the repository.

The launcher's dry run is offline (`fallback-14d-dryrun.sh` and `.out`). `npx` is replaced by a function that runs each statement against an in-memory SQLite built from main's 0022 schema and a fixture of 7 asks: 4 Explain asks in the window, 1 older one, 1 `'artifact'` ask with only an Anthropic step and 1 summary. It printed `explain_asks 4 | moved_to_second_provider 2 | moved_and_delivered 1 | fireworks_step_answered 1`, the expected values. Four statements ran and the exit code was 0.

While Fireworks answers NOT_FOUND, "moved and delivered" can only be 0 by construction: the fallback runs only after Gemini failed, and nothing follows Fireworks.

## 5. The production count: the owner's run

The owner ran `C:sspecelease-queueallback-14d.cmd` on 2 Dec at 02:44 PM PT. Its result, as the owner gave it, unedited:

```
window 2026-11-18 22:44:53 to 2026-12-02 22:44:53 UTC; explain_asks 0, moved_to_second_provider 0, moved_and_delivered 0, fireworks_step_answered 0; sections 3 and 4 no rows; RESULT OK
```

- Owner, 2 Dec: nobody has used /explain in production so far. No card was lost to the unreachable fallback.
- The count's filter leaves out Ctrl+K explains, which the ledger records as feature `inline_generate` (`learn-usage.js` ROUTES, `:54`).

## Not checked

- No candidate was called or measured; only the key's model list was read. Whether any of the 38 other Fireworks ids accepts `reasoning_effort` or the Gemini-shaped schema is not known.
- Whether `CEREBRAS_API_KEY` or `INTERACT_*_PROFILE` is set in the production dashboard; the Workers Logs retention.
- The launcher against production (not run, by order). The `'artifact'` filter on a google or fireworks step is read from the code, not checked against production rows. Another slash command that uses the fast chain on `/api/learn/artifact` would be counted as Explain.
- The R2 archive (no reader).
- Why the model is listed but answers NOT_FOUND (Fireworks' side; no account page read).

## Files beside this report

`fallback-probe.mjs`, `fallback-probe.out` (the call and the model list), `fallback-14d.cmd`, `fallback-14d.sh` (the launcher, copies of the release-queue files), `fallback-14d-dryrun.sh`, `fallback-14d-dryrun.out` (the offline dry run).
