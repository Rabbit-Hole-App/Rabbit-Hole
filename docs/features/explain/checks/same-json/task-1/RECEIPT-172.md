# Release 172 (M2, the system text in eight Markdown files): receipt

Written by the lead on 2026-12-02 after the owner's message "RELEASE DONE (172-same-json-text): 95e62082 is on main (02:14 PM PT)". Read-only: nothing was pushed, run or changed for this receipt.

## Facts

- **main = 95e62082ab18b69d9851f2fdd8ad2ea52f47f1fb**, as expected. It is a fast-forward: the previous main 08eab43131a6a02fe58b70723b144c510d4c4d50 (release 171) is an ancestor, 7 commits back.
- **Release run 46982536131**: workflow `release production`, event push, head 95e62082ab18b69d9851f2fdd8ad2ea52f47f1fb, conclusion **success**. It ran from 2026-12-02 02:12:22 to 02:14:36 PM PT (22:12:22Z to 22:14:36Z).
- **Production build 06b14ae9318e175a**: rabbit-hole-cp version 6c071046-0ddf-4652-a750-32c93400aa89, rabbit-hole-app version 63a84344-5065-435c-aba4-8b525124bbd0, smoke passed (the run's own line, below). The previous versions named by the run's receipt are release 171's (cp a83e1afe-dad9-474e-b985-4662638ed901).
- The launcher's probe of the public site printed `200 200` (https://digrabbithole.com/ and /sign-in).
- `vars.MVP_ALLOWED_SHA` is gone: `gh variable list` does not show it.

## The launcher's verify output, verbatim

Check step (`C:/s/spec/logs/release-all-172-same-json-text-check-20261202-141153.log`):

```
✓ MVP record 3a14be69beb7200b for 95e62082: build pass, affected-tests pass, smoke pass, preview pass; rabbit-hole-web-dev-r172-int; recovery recovery/same-json-text-172; broad CI and the release gate bypassed
checks ok: worktree at 95e62082, main 08eab431 fast-forwards to it, dev 4102f8ea is an ancestor, MVP record 3a14be69beb7200b verified, recovery branch recovery/same-json-text-172 on rabbit-hole contains it, vars.MVP_ALLOWED_SHA allows it. No gate, verify or fast-e2e was asked for.
CHECK COMPLETE: nothing was pushed (02:11 PM PT)
```

Release step (`C:/s/spec/logs/release-all-172-same-json-text-20261202-141158.log`; the GitHub vulnerability notices of the two pushes left out):

```
✓ MVP record 3a14be69beb7200b for 95e62082: build pass, affected-tests pass, smoke pass, preview pass; rabbit-hole-web-dev-r172-int; recovery recovery/same-json-text-172; broad CI and the release gate bypassed
checks ok: worktree at 95e62082, main 08eab431 fast-forwards to it, dev 4102f8ea is an ancestor, MVP record 3a14be69beb7200b verified, recovery branch recovery/same-json-text-172 on rabbit-hole contains it, vars.MVP_ALLOWED_SHA allows it. No gate, verify or fast-e2e was asked for.
published the MVP record as the dev-deploys note of 95e62082
main 08eab431..95e62082 pushed (02:12 PM PT)
release run 46982536131: success (02:14 PM PT)
the release log confirms: MVP MODE: broad CI and release gate BYPASSED by owner policy
release	Release	2026-12-02T22:14:30.8593444Z ✓ released 95e62082ab18b69d9851f2fdd8ad2ea52f47f1fb build 06b14ae9318e175a: rabbit-hole-cp 6c071046-0ddf-4652-a750-32c93400aa89, rabbit-hole-app 63a84344-5065-435c-aba4-8b525124bbd0; smoke passed
200 200 
RELEASE DONE (172-same-json-text): 95e62082 is on main (02:14 PM PT). Now remove the allowance: gh variable delete MVP_ALLOWED_SHA -R Rabbit-Hole-App/Rabbit-Hole
```

Both logs are copied beside this receipt (`release-172-logs/`).

## The banner

**Confirmed, with no WARNING.** The launcher printed "the release log confirms: MVP MODE: ..." with the log check fixed on 2026-12-02 (Task 1). The run log read afterwards (`gh run view 46982536131 --log`, the echoed step scripts left out) has the banner in three steps ("MVP preview record of this commit" at 22:13:11Z, "Prepare (build, no deploy credential)" at 22:13:33Z and "Release" at 22:13:53Z, the last naming record 3a14be69beb7200b) and no `MVP record IGNORED`.

That log is **327,817 bytes**, the size of release 170's (327,998), whose banner the old script failed to find. So this is the first release whose own log exercises the large-log fix, and the launcher found the banner in it.

## The CI runs the branch push started

The push of `feat/same-json-task1-172` (95e62082a) at 12:18 PM PT started two runs. Broad CI is bypassed by the MVP policy, so neither gated the release.

| run | workflow | conclusion | what failed |
|---|---|---|---|
| 46961812710 | verify | **failure** (12:18 to 12:25 PM PT) | job `verify`: the five control-plane tests of `rabbit-hole-prod-config.test.js`, the same five that fail on main since f0ae33c53 and in the suite runs of REPORT-172.md. Job `record`: success |
| 46961812711 | fast-e2e | **failure** (12:18 to 12:39 PM PT) | `plan` success; e2e parts 2, 4 and 6 failure, parts 1, 3 and 5 cancelled after the first failures; `verdict` failure. 27 checks exited non-zero (list below) |

The 27 failing e2e checks: canvas-loading, canvas-type-menu, card-context-menu, card-feedback-command, card-select, context-remove, ctrlk-handoff, depth-settings-mvp, dive, explain-proposal-card, feedback, focus-adapters, goal-command, inline-ai, pdf-excerpt, pdf-excerpt-chat-state, pdf-long, pinned-study, pinned-study-attach, primary-button-contrast, roadmap-command, shared-header, slash-sheet, start-sources, study-maps, whiteboard-mvp, workspace. 25 checks in the same parts exited 0 (for example explain-program-state 15/15, explain-program 25/25, explain-back-media 8/8). The failures are interface waits and counts, for example focus-adapters "waiting for getByRole('button', { name: 'Focus PDF', exact: true }) to be visible" and card-select "Cannot read properties of null (reading 'cardId')".

**The same 27 checks failed on the first M2 branch**: fast-e2e run 45694171007 on feat/same-json-task1 547ac84d8 (2026-11-25, on main b29b6bdd7), the same job outcome (4 failure, 3 cancelled, 1 success) and an identical list (`diff` of the two lists is empty). Its verify run 45694170883 also failed.

The two other pushes of the day:
- The push of `recovery/same-json-text-172` (tree = main 08eab4313) passed both workflows: fast-e2e 46961841577 and verify 46961841615. That tree differs from main by nothing, so its plan selects no broad checks, and it says nothing about these 27.
- The push of release 171's branch (feat/same-json-four 08eab4313, fast-e2e 45505508009, 2026-11-24) failed earlier, at `plan`, and ran no e2e check.

Files: `release-172-logs/fast-e2e-46961812711-failing-checks.txt`, `fast-e2e-46961812711-check-lines.txt`, `fast-e2e-45694171007-failing-checks.txt`, `verify-46961812710-failing-tests.txt`.

## Not checked

- **Whether the 27 e2e checks also fail without M2.** No fast-e2e run on main's own tree ran them: a push runs them only when it touches broad paths, as both M2 branches did. M2 changes the control plane's prompt text (every request byte-identical, 742 of 742 prompts x 4), one web module (the board-link reader list) and tooling. The failing checks wait on canvas, PDF, whiteboard and menu controls, and 25 checks in the same jobs pass, including the three Explain program and media checks. A run that would settle it is a push of a branch whose tree is main 08eab4313 plus one broad-path touch: 6 e2e parts of about 20 minutes each, about 120 runner minutes. It was not started.
- No Explain card was looked at in production after this release.
- The production smoke is the release run's own ("smoke passed"), not repeated here. Only the two status codes were seen.
- The Fireworks fallback model still answers NOT_FOUND (checks/fallback-model/REPORT.md); the candidates are measured in checks/fallback-model/CANDIDATES.md.
- The recovery branch recovery/same-json-text-172 (7a921a4e4, main's previous tree) was not used and is kept.

## Addendum (2026-12-02): the same CI on main (the reviewer's Task C)

**The 27 fast-e2e failures are on main too, without release 172's branch. They are not M2's.**

How it was run. The order asked for a workflow dispatch on main. Two things ruled that out:
- A dispatch on `main` selects 0 checks: `scripts/ci/affected.mjs` diffs the ref against its merge-base with main, which is main itself.
- The workflow's one input, `readiness=1`, runs every check three times, about three times the cost.

So the branch `ci/e2e-on-main-95e62082a` (**7695fd83f**) was pushed instead: main 95e62082a plus one new inert file, `.github/e2e-probe-95e62082a.md`. `.github/**` is a broad path in check-map.json, so every Linux check is selected once. The branch must never be merged.

| run | workflow | conclusion | compared with the branch push of 95e62082a |
|---|---|---|---|
| **46989699027** | fast-e2e (02:55 to 03:16 PM PT) | **failure**: plan success; parts 2, 4, 6 failure; parts 1, 3, 5 cancelled; verdict failure | **the same 27 failing checks** (the `diff` of the two lists is empty) and the same 25 passing checks |
| 46989699001 | verify | **failure** (Evidence step: unit exit 1) | **the same five failing tests**, those of `rabbit-hole-prod-config.test.js` (`diff` empty) |

**Not compared.** In both runs parts 1, 3 and 5 were cancelled about 20 minutes after they started, the job's limit (`timeout-minutes: 20`), so their checks are compared in neither. Runner time is about 6 parts x 20 minutes, as for 46961812711. No fix was attempted, as ordered.

File: `release-172-logs/fast-e2e-46989699027-failing-checks.txt` (pushed alone in 7843db61b, whose message names this addendum: the script that wrote the addendum failed on a quoting error, and this text followed in the next commit).
