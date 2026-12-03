# Release 174 (the Fireworks step is inkling-2-mini; the card summary runs Gemini first): receipt

Written by the lead on 2026-12-03 after the owner's message "RELEASE DONE (174-fallback-inkling): a8dae889 is on main (11:22 AM PT)". Read-only: nothing was pushed, run or changed for this receipt.

## Facts

- **main = a8dae889417a3994db8bff5b156c01933e5b7095**, as expected. It is a fast-forward from f5d497ee5, another lane's release 173-interactive-blueprint, by the four commits of SWITCH-2.md's re-cut section.
- **Release run 47183839736**: workflow `release production`, head a8dae8894, conclusion **success**. It ran from 2026-12-03 11:20:08 to 11:21:58 AM PT.
- **Production build b3bfd6d4aea2868b**: rabbit-hole-cp 9cd9c7f6-a1b3-41de-9e05-930dd15cffb3 and rabbit-hole-app 23c03810-f955-4193-95bc-6ccb168f29c7. The release's smoke passed, and the launcher's probe printed `200 200`.
- `vars.MVP_ALLOWED_SHA` is gone: the launcher deleted it.

## The launcher's output, verbatim

Check step (`C:/s/spec/logs/release-all-174-fallback-inkling-check-20261203-111935.log`). It includes **the first run of the provider smoke in a release check** (release-mvp.sh, Task 1):

```
✓ MVP record e64f66ef96746106 for a8dae889: build pass, affected-tests pass, smoke pass, preview pass; rabbit-hole-web-dev-r174b-int; recovery recovery/fallback-inkling-174; broad CI and the release gate bypassed
checks ok: worktree at a8dae889, main f5d497ee fast-forwards to it, dev 4102f8ea is an ancestor, MVP record e64f66ef96746106 verified, recovery branch recovery/fallback-inkling-174 on rabbit-hole contains it, vars.MVP_ALLOWED_SHA allows it. No gate, verify or fast-e2e was asked for.
provider smoke: one author request per step of the candidate's chain, from C:/s/r174b-int (about US$0.01)
PASS fireworks accounts/fireworks/models/inkling-2-mini: HTTP 200 in 4613 ms, 2 visual(s), usage {"prompt_tokens":4075,"completion_tokens":1625,...}
PASS google gemini-3.5-flash-lite: HTTP 200 in 1702 ms, 1 visual(s), usage {"completion_tokens":272,"prompt_tokens":3736,"total_tokens":4008}
CHECK COMPLETE: nothing was pushed (11:19 AM PT)
```

Release step (`release-all-174-fallback-inkling-20261203-111947.log`; the GitHub vulnerability notices of the two pushes are left out):

```
published the MVP record as the dev-deploys note of a8dae889
main f5d497ee..a8dae889 pushed (11:20 AM PT)
release run 47183839736: success (11:22 AM PT)
the release log confirms: MVP MODE: broad CI and release gate BYPASSED by owner policy
release	Release	2026-12-03T19:21:55.1719830Z ✓ released a8dae889417a3994db8bff5b156c01933e5b7095 build b3bfd6d4aea2868b: rabbit-hole-cp 9cd9c7f6-a1b3-41de-9e05-930dd15cffb3, rabbit-hole-app 23c03810-f955-4193-95bc-6ccb168f29c7; smoke passed
200 200
RELEASE DONE (174-fallback-inkling): a8dae889 is on main (11:22 AM PT). Now remove the allowance: gh variable delete MVP_ALLOWED_SHA -R Rabbit-Hole-App/Rabbit-Hole
```

Both logs are copied in `release-174-logs/`.

## The banner

**Confirmed, with no WARNING.** The run log (330,614 bytes, the echoed step scripts left out) has the banner in three steps, the last naming record e64f66ef96746106, and no `MVP record IGNORED`.

## The CI runs the branch pushes started (broad CI is bypassed by the MVP policy)

| branch | run | workflow | conclusion | what failed |
|---|---|---|---|---|
| feat/fallback-inkling-174 | 47177105443 | verify | failure | one test: "every committed static render (generated/latest/static-00.png) carries a fingerprint matching its current scene-spec.json and the current renderer" (`render-freshness.test.mjs`). It fails on main f5d497ee5 too: the blueprint release changed renderer files without refreshing the 10 fingerprints. The five prod-config tests of earlier receipts now pass |
| feat/fallback-inkling-174 | 47177105188 | fast-e2e | failure | 27 checks, **the same 27** as the run on main 95e62082a (46989699027; `diff` empty). 4 jobs failure, 3 cancelled, 1 success |
| recovery/fallback-inkling-174 | 47177132013, 47177132218 | fast-e2e, verify | success, success | (its tree is main f5d497ee5's, so the plan selects nothing broad) |
| feat/same-json-m3a-planned-175, its recovery branch | 47177165512, 47177165541, 47177198041, 47177197780 | verify, fast-e2e | failure | not read for this receipt (release 175's receipt will) |

## Not checked

- **Production cards.** No Explain card, card summary or audio script was looked at in production. The owner asks the eight questions now that 174 is live; his findings go in checks/prod-check/REPORT.md.
- **The production smoke.** It is the release run's own; only the two status codes were seen.
- **Recovery branch.** recovery/fallback-inkling-174 (d74f1b17c, main f5d497ee5's tree) was not used and is kept.
