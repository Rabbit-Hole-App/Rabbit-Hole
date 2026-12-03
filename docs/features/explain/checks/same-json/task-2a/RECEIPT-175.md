# Release 175 (M3a for planned requests only): receipt

Written by the lead on 2026-12-03 after the owner's message "RELEASE DONE (175-m3a-planned): f9d50be5 is on main (11:31 AM PT)". Read-only: nothing was pushed, run or changed for this receipt.

## Facts

- **main = f9d50be5e491657030c1e0a673318d65cf8454e6**, as expected. It is a fast-forward from release 174 (a8dae8894), by the five commits of REPORT-174.md's re-cut section.
- **Release run 47185591411**: workflow `release production`, head f9d50be5e, conclusion **success**. It ran from 2026-12-03 11:29:37 to 11:31:37 AM PT.
- **Production build 1252e3252a1f77e8**: rabbit-hole-cp 96906e25-e355-4a00-9342-44fd92e58395 and rabbit-hole-app 1fdb305b-c6ae-4b50-bc40-1c2672c9e965. The release's smoke passed, and the launcher's probe printed `200 200`.
- `vars.MVP_ALLOWED_SHA` is gone.

## The launcher's output, verbatim

Check step (`release-all-175-m3a-planned-check-20261203-112903.log`):

```
✓ MVP record 63d7cd3ded3c7196 for f9d50be5: build pass, affected-tests pass, smoke pass, preview pass; rabbit-hole-web-dev-r175-int; recovery recovery/same-json-m3a-planned-175; broad CI and the release gate bypassed
checks ok: worktree at f9d50be5, main a8dae889 fast-forwards to it, dev 4102f8ea is an ancestor, MVP record 63d7cd3ded3c7196 verified, recovery branch recovery/same-json-m3a-planned-175 on rabbit-hole contains it, vars.MVP_ALLOWED_SHA allows it. No gate, verify or fast-e2e was asked for.
provider smoke: one author request per step of the candidate's chain, from C:/s/r175-int (about US$0.01)
PASS fireworks accounts/fireworks/models/inkling-2-mini: HTTP 200 in 4575 ms, 2 visual(s), usage {...}
PASS google gemini-3.5-flash-lite: HTTP 200 in 1808 ms, 1 visual(s), usage {...}
CHECK COMPLETE: nothing was pushed (11:29 AM PT)
```

Release step (`release-all-175-m3a-planned-20261203-112919.log`; the GitHub vulnerability notice is left out):

```
the MVP record is already published as the dev-deploys note
main a8dae889..f9d50be5 pushed (11:29 AM PT)
release run 47185591411: success (11:31 AM PT)
the release log confirms: MVP MODE: broad CI and release gate BYPASSED by owner policy
release	Release	2026-12-03T19:31:31.9281190Z ✓ released f9d50be5e491657030c1e0a673318d65cf8454e6 build 1252e3252a1f77e8: rabbit-hole-cp 96906e25-e355-4a00-9342-44fd92e58395, rabbit-hole-app 1fdb305b-c6ae-4b50-bc40-1c2672c9e965; smoke passed
200 200
RELEASE DONE (175-m3a-planned): f9d50be5 is on main (11:31 AM PT). Now remove the allowance: gh variable delete MVP_ALLOWED_SHA -R Rabbit-Hole-App/Rabbit-Hole
```

"Already published as the dev-deploys note": release 174's launcher merged the remote dev-deploys notes, and 175's MVP record was already among them, so this run published nothing new. Both logs are in `release-175-logs/`.

## The banner

**Confirmed, with no WARNING.** The run log (330,485 bytes) has the banner in three steps and no `MVP record IGNORED`.

## The CI runs the branch pushes started (broad CI is bypassed by the MVP policy)

| branch | run | workflow | conclusion | what failed |
|---|---|---|---|---|
| feat/same-json-m3a-planned-175 | 47177165512 | verify | failure | one test: `render-freshness.test.mjs` "every committed static render ... carries a fingerprint matching its current scene-spec.json and the current renderer". It fails on main since the blueprint release, as in RECEIPT-174 |
| feat/same-json-m3a-planned-175 | 47177165541 | fast-e2e | failure | **the same 27 checks** as the run on main 95e62082a (46989699027; `diff` empty) |
| recovery/same-json-m3a-planned-175 | 47177198041, 47177197780 | verify, fast-e2e | failure, failure | the same render-freshness test; 27 failing checks. Its tree is release 174's, which differs from that push's main f5d497ee5, so the plan ran the broad checks |

The branch runs are on f9d50be5e itself (the released commit), and the recovery runs on e298ba2f7.

## Not checked

- **Production cards.** No Explain card was looked at in production, planned or not. The owner asks the eight questions; his findings go in checks/prod-check/REPORT.md.
- **The planned numbers are carried over by byte identity, confirmed by the reviewer's own run.** They were measured on ed2c195b6 (REPORT-2.md), and this build was not measured again (REPORT-174.md).
- 2026-12-03, the reviewer's run: evidence/m3a-measured (ed2c195b6) against main f9d50be5e, all 742 prompts, Gemini and fallback requests. Planned form identical for 742 of 742: 700 requests byte-identical, and the 42 prompts whose synthetic plan is kind `panels` are refused the same way on both trees. No-plan form different for 742 of 742, as intended. evidence/m3a-measured stays on the remote and is never merged.
- **Recovery branch.** recovery/same-json-m3a-planned-175 (e298ba2f7, release 174's tree) was not used and is kept.
