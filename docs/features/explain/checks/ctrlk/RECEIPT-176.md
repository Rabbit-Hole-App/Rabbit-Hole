# Release 176 (Ctrl+K's /explain makes the written Explanation card): receipt

Written by the lead on 2026-12-03 after the owner's message "RELEASE DONE (176-ctrlk-explain-written): e270bc62 is on main (02:03 PM PT)". Read-only: nothing was pushed, run or changed for this receipt.

## Facts

- **main = e270bc62669ffe9c28259f88119060178c4cdd89**, as expected. It is a fast-forward from release 175 (f9d50be5e) by the two commits of branch fix/ctrlk-explain-written:
  - **695b98a42:** Ctrl+K's /explain runs `learnSlash.run`, closes once the skeleton slot is reserved, and the tests and comments follow.
  - **e270bc626:** a run that ends without a card shows its notice in Chat.
- **Release run 47212831822**: `release production`, conclusion **success**. It ran from 02:00:57 to 02:03:12 PM PT.
- **Production build dc7ce90518131aab**: rabbit-hole-cp 4e9502ad-8d61-4ae0-8ddf-f80d4664b06e and rabbit-hole-app f4055f28-e86c-4da0-b235-fadc5eee4084, smoke passed. The launcher's probe printed `200 200`.
- `vars.MVP_ALLOWED_SHA` is gone.

## The launcher's output, verbatim

Check step (`release-all-176-ctrlk-explain-written-check-20261203-140013.log`):

```
✓ MVP record 70ee422157a2a3cc for e270bc62: build pass, affected-tests pass, smoke pass, preview pass; rabbit-hole-web-dev-r176-int; recovery recovery/ctrlk-explain-written-176; broad CI and the release gate bypassed
checks ok: worktree at e270bc62, main f9d50be5 fast-forwards to it, dev 4102f8ea is an ancestor, MVP record 70ee422157a2a3cc verified, recovery branch recovery/ctrlk-explain-written-176 on rabbit-hole contains it, vars.MVP_ALLOWED_SHA allows it. No gate, verify or fast-e2e was asked for.
provider smoke: one author request per step of the candidate's chain, from C:/s/ck-int (about US$0.01)
PASS fireworks accounts/fireworks/models/inkling-2-mini: HTTP 200 in 4214 ms, 2 visual(s), usage {...}
PASS google gemini-3.5-flash-lite: HTTP 200 in 1568 ms, 1 visual(s), usage {...}
CHECK COMPLETE: nothing was pushed (02:00 PM PT)
```

Release step (`release-all-176-ctrlk-explain-written-20261203-140029.log`; the vulnerability notices are left out):

```
published the MVP record as the dev-deploys note of e270bc62
main f9d50be5..e270bc62 pushed (02:00 PM PT)
release run 47212831822: success (02:03 PM PT)
the release log confirms: MVP MODE: broad CI and release gate BYPASSED by owner policy
release	Release	2026-12-03T22:03:07.6568045Z ✓ released e270bc62669ffe9c28259f88119060178c4cdd89 build dc7ce90518131aab: rabbit-hole-cp 4e9502ad-8d61-4ae0-8ddf-f80d4664b06e, rabbit-hole-app f4055f28-e86c-4da0-b235-fadc5eee4084; smoke passed
200 200
RELEASE DONE (176-ctrlk-explain-written): e270bc62 is on main (02:03 PM PT). Now remove the allowance: gh variable delete MVP_ALLOWED_SHA -R Rabbit-Hole-App/Rabbit-Hole
```

## The banner

**Confirmed, with no WARNING.** The run log (331,523 bytes) has the banner in three steps and no `MVP record IGNORED`.

## The CI runs of the branch push (broad CI is bypassed by the MVP policy)

| run | workflow | conclusion | what failed |
|---|---|---|---|
| 47211578639 | verify | failure | one test: `render-freshness.test.mjs`, the same failure as on main since release 173 |
| 47211578687 | fast-e2e | still running when this receipt was written | added below when it finishes; it includes the updated `e2e/source-ref-command-check.mjs`, which was never run before |

## To look at in a browser (nothing here could check it)

- **The skeleton:** it appears beside the highlighted line as Ctrl+K closes, and the card then fills it with its connector and the pink passage link.
- **Chat stays closed** on success, with the right panel both closed and open.
- **On a failure Chat opens and shows the notice**, including when the Chat pane was not mounted. A kept `/explain ` fills an empty composer.
- **The light-bulb passage** gets the written card with its "Source:" header line.
- **Highlighted Markdown words:** Ctrl+K stays open during the passage mint. A second Enter in that moment makes a second card, a known risk.

## Not checked

- The production smoke is the release run's own.
- No card was looked at in production.
- The recovery branch recovery/ctrlk-explain-written-176 (f5cdc9c83, release 175's tree) was not used and is kept.
