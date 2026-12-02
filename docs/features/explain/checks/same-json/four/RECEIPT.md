# Release 171 (M1, same-JSON for four references): receipt

Written by the lead on 2026-12-02 after the owner's message "RELEASE DONE (171-same-json-four): 08eab431 is on main (11:48 AM PT)". Read-only: nothing was pushed, run or changed for this receipt.

## Facts

- **main = 08eab43131a6a02fe58b70723b144c510d4c4d50**, as expected. It is a fast-forward: the previous main b29b6bdd7f17c8b700aca15875f99fe7b6a377ae is an ancestor, 12 commits back. The tip's parent is f7ffac268.
- **Release run 46955723826**: workflow `release`, event push, head 08eab43131a6a02fe58b70723b144c510d4c4d50, conclusion **success**. It ran from 2026-12-02 11:46:07 to 11:48:15 AM PT (19:46:07Z to 19:48:15Z).
- **Production build 1c56780f2810c583**: rabbit-hole-cp version a83e1afe-dad9-474e-b985-4662638ed901, rabbit-hole-app version de90c1e3-75f6-4a10-b4cd-cc58131a1825, smoke passed (the run's own line, below).
- The launcher's probe of the public site printed `200 200` (https://digrabbithole.com/ and /sign-in).
- `vars.MVP_ALLOWED_SHA` is gone: `gh variable list` does not show it.

## The launcher's verify output, verbatim

Check step (`C:/s/spec/logs/release-all-171-same-json-four-check-20261202-114534.log`):

```
✓ MVP record def29a3b2429206f for 08eab431: build pass, affected-tests pass, smoke pass, preview pass; rabbit-hole-web-dev-r171-int; recovery recovery/same-json-four-171; broad CI and the release gate bypassed
checks ok: worktree at 08eab431, main b29b6bdd fast-forwards to it, dev 4102f8ea is an ancestor, MVP record def29a3b2429206f verified, recovery branch recovery/same-json-four-171 on rabbit-hole contains it, vars.MVP_ALLOWED_SHA allows it. No gate, verify or fast-e2e was asked for.
CHECK COMPLETE: nothing was pushed (11:45 AM PT)
```

Release step (`C:/s/spec/logs/release-all-171-same-json-four-20261202-114540.log`; the GitHub vulnerability notices of the two pushes left out):

```
✓ MVP record def29a3b2429206f for 08eab431: build pass, affected-tests pass, smoke pass, preview pass; rabbit-hole-web-dev-r171-int; recovery recovery/same-json-four-171; broad CI and the release gate bypassed
checks ok: worktree at 08eab431, main b29b6bdd fast-forwards to it, dev 4102f8ea is an ancestor, MVP record def29a3b2429206f verified, recovery branch recovery/same-json-four-171 on rabbit-hole contains it, vars.MVP_ALLOWED_SHA allows it. No gate, verify or fast-e2e was asked for.
published the MVP record as the dev-deploys note of 08eab431
main b29b6bdd..08eab431 pushed (11:46 AM PT)
release run 46955723826: success (11:48 AM PT)
the release log confirms: MVP MODE: broad CI and release gate BYPASSED by owner policy
release	Release	2026-12-02T19:48:10.9510454Z ✓ released 08eab43131a6a02fe58b70723b144c510d4c4d50 build 1c56780f2810c583: rabbit-hole-cp a83e1afe-dad9-474e-b985-4662638ed901, rabbit-hole-app de90c1e3-75f6-4a10-b4cd-cc58131a1825; smoke passed
200 200 
RELEASE DONE (171-same-json-four): 08eab431 is on main (11:48 AM PT). Now remove the allowance: gh variable delete MVP_ALLOWED_SHA -R Rabbit-Hole-App/Rabbit-Hole
```

Both logs are copied beside this receipt (`release-171-logs/`).

## The banner

**Confirmed, with no WARNING**: the launcher printed "the release log confirms: MVP MODE: ..." with the log check fixed on 2026-12-02 (Task 1). The run log read afterwards (`gh run view 46955723826 --log`, the echoed step scripts left out) has the banner in two steps ("MVP preview record of this commit" at 19:46:44Z and "Release" at 19:47:28Z, the second naming record def29a3b2429206f) and no `MVP record IGNORED`. That log is 13,556 bytes, much smaller than release 170's 327,998, so this run would not have hit the old script's failure either. It does not prove the fix on a large log; the offline test does that (checks/launcher-logfix/).

## Not checked

- No Explain card was looked at in production. Nobody has yet asked for one of the four references (softmax-probabilities, regression-mean-baseline, confusion-matrix-counts, ml-self-attention-token-links) on digrabbithole.com.
- The production smoke is the release run's own ("smoke passed"), not repeated here. Only the two status codes were seen.
- The Fireworks fallback model still answers NOT_FOUND (checks/fallback-model/REPORT.md), so an ask whose Gemini step fails is lost in production, as before this release.
- The recovery branch recovery/same-json-four-171 (cd399c4ac, main's previous tree) was not used and is kept.
