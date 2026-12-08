# Release 178 (Ctrl+K's router follows the on/off flags): receipt

Written by the lead on 2026-12-08 after the owner's message "RELEASE DONE (178-ctrlk-router-flags): 9159f979 is on main (10:18 AM PT)". Read-only on the release itself: nothing was pushed to main, and no launcher was run by the lead. The only actions taken were the ones listed under "8878" below.

## Facts

- **main = 9159f9798d518729e96d1a4b9d4055e4e0401d38**, as expected (read from the remote after a fetch). It is a fast-forward from release 177 (e9765904a, Motion) by the two commits of branch feat/ctrlk-router-flags-2:
  - **2dd67354d:** Ctrl+K's plain-words router follows the on/off flags (the rebased 33ea70498);
  - **9159f9798:** "unsupported" stands only when the route question found nothing (the rebased c4e1266d6; `inline-ai-decide.js:142`).
- **Release run 48128230129**: `release production`, conclusion **success**, 10:16:34 to 10:18:30 AM PT on 2026-12-08.
- **Production build c032144a364c3f4e**: rabbit-hole-cp 1a001035-aca8-43c7-9e5e-47cbb06a8371 and rabbit-hole-app 38240d53-6ded-4889-9894-6b3392befc23, smoke passed. The launcher's probe printed `200 200`.
- **`vars.MVP_ALLOWED_SHA` is gone**: `gh variable list` on the repository returns no variable.

## The launcher's output

Two attempts. The files are in `release-178-logs/`.

1. **2026-12-03 03:38 PM PT: stopped, nothing pushed.** The check step passed (record 48df396767600ae3 verified, main e9765904 fast-forwards to the candidate), and then the provider smoke failed on one request: `FAIL fireworks accounts/fireworks/models/inkling-2-mini: Unterminated string in JSON at position 1073 (line 1 column 1074)`, with google gemini-3.5-flash-lite passing. The launcher stopped as designed ("To release anyway, set MVP_SKIP_PROVIDER_SMOKE=1"); the variable was not set. File: `release-all-178-ctrlk-router-flags-check-20261203-153820-STOPPED-provider-smoke.log`. **Not looked into:** why that one Fireworks reply was cut off. It looks like one truncated model reply rather than anything in the candidate (the same candidate passed five days later and release 176's smoke passed), but this is an inference.
2. **2026-12-08 10:15 to 10:18 AM PT: released.** Check step (`...-check-20261208-101559.log`):
   ```
   ✓ MVP record 48df396767600ae3 for 9159f979: build pass, affected-tests pass, smoke pass, preview pass; rabbit-hole-web-dev-r178-int; recovery recovery/ctrlk-router-flags-178; broad CI and the release gate bypassed
   checks ok: worktree at 9159f979, main e9765904 fast-forwards to it, dev 4102f8ea is an ancestor, MVP record 48df396767600ae3 verified, recovery branch recovery/ctrlk-router-flags-178 on rabbit-hole contains it, vars.MVP_ALLOWED_SHA allows it. No gate, verify or fast-e2e was asked for.
   PASS fireworks accounts/fireworks/models/inkling-2-mini: HTTP 200 in 2916 ms, 2 visual(s)
   PASS google gemini-3.5-flash-lite: HTTP 200 in 1717 ms, 1 visual(s)
   CHECK COMPLETE: nothing was pushed (10:16 AM PT)
   ```
   Release step (`release-all-178-ctrlk-router-flags-20261208-101611.log`; the vulnerability notices are left out):
   ```
   published the MVP record as the dev-deploys note of 9159f979
   main e9765904..9159f979 pushed (10:16 AM PT)
   release run 48128230129: success (10:18 AM PT)
   release  Release  2026-12-08T18:18:27Z ✓ released 9159f9798d518729e96d1a4b9d4055e4e0401d38 build c032144a364c3f4e: rabbit-hole-cp 1a001035-aca8-43c7-9e5e-47cbb06a8371, rabbit-hole-app 38240d53-6ded-4889-9894-6b3392befc23; smoke passed
   200 200
   RELEASE DONE (178-ctrlk-router-flags): 9159f979 is on main (10:18 AM PT).
   ```

## The banner

**Confirmed, with no WARNING.** The run log (333,995 bytes, read by the lead) has `MVP MODE: broad CI and release gate BYPASSED by owner policy` five times, in the steps "MVP preview record of this commit", "Prepare (build, no deploy credential)" and "Release". The one line containing `MVP record IGNORED` is the workflow's own `echo` in the step's script source (log line 1716), not an output line.

## 8878 (the explain stack)

Done unasked, as the standing rule says: worktree C:/s/explain-8878 (branch explain/stack) was at e9765904a and clean. `update-8878-178.sh` (heavy lock, fast-forward only) moved it to **9159f9798d518729e96d1a4b9d4055e4e0401d38** and rebuilt both bundles (exit 0, log `C:/s/spec/owner-local/rebuild-178.log`); `restart-8878-178.sh` restarted the stack with `owner-stack.sh restart` on persist-explain (exit 0, log `restart-178.log`). `GET /` returns 200. As before, `/api/*` answers 401 until someone signs in through the mock OAuth, and the stack has no provider key, so it cannot make cards.

## The CI runs of the branch push (broad CI is bypassed by the MVP policy)

Both ran on 9159f9798 on 2026-12-03 from 03:29 PM PT, before the release.

| run | workflow | conclusion | what failed |
|---|---|---|---|
| 47227729572 | verify | failure | one test: `render-freshness.test.mjs` ("every committed static render ... carries a fingerprint matching its current scene-spec.json"), the same failure as on main since release 173 and in release 176's run |
| 47227729315 | fast-e2e | **failure** (all six e2e jobs failed) | 25 checks selected: **8 passed, 17 failed**; see below |

### How the comparison below was made, and a correction to earlier receipts

The lists are parsed from the result line each check prints in every e2e job's log (`<check> exit <n> ... the log's own count was <passed>/<total>`), the same way for the three runs: the main run 46989699027 (95e62082a), release 176's run 47211578687 and this run. The result lines are in `release-178-logs/fast-e2e-*-results.txt`.

**This parse does not agree with two earlier numbers.** It gives **25** failing checks for release 176's run (RECEIPT-176.md says 15, and its stored list `release-176-logs/fast-e2e-47211578687-failing-checks.txt` has 15) and **46** for the main run (RECEIPT-174.md and RECEIPT-176.md say 27). The ten checks in 176's run that the stored list lacks are canvas-loading, embed-firefox, embed-link, explain-back-sketch, motion-command (timeout, 0/50), panel-header, pinned-study, pinned-study-attach, project-canvases and shared-header; each has its own failing result line in the 176 log. I do not know how the earlier counts were made. They are not changed here; an erratum is added at the end of RECEIPT-176.md.

### fast-e2e 47227729315: 17 failures against main

- **15 are on main's failing list** (run 46989699027, 95e62082a): canvas-loading, chat-generation, chat-outputs, ctrlk-handoff, dive, embed, embed-firefox, explain-back-sketch, explain-proposal-card, inline-ai, pinned-study, pinned-study-attach, roadmap-command, roadmap-mvp, start-sources. For **13 of them the count line is identical to main's** (for example ctrlk-handoff 1/28, chat-outputs 3/16, pinned-study 8/19, roadmap-mvp 1/12). The other two:
  - explain-proposal-card: "fail 1" here and in the 174 branch run, "fail 7" in the main run;
  - **inline-ai: 108/137 here against 171/178 on main and in release 176's run. This is the one check this release changes; see the next section.**
- **2 are not on main's list: card-prompt (7/12) and embed-link (17/19).** Neither ran in the main run or in the 174 run, so whether they fail on a main tree without 178 is not known. **Both have the identical count line in release 176's run (7/12 and 17/19), so 178 did not change them.**
- **Against release 176's run, 23 checks ran in both, and 22 have the identical result line.** The 23rd is inline-ai. The two checks that ran only here, roadmap-command and roadmap-mvp, did not run in 176's run (its shards were cancelled) and fail the same as on main.
- **8 passed:** canvas-forking, cross-device, embed-access, embed-webkit, explore-holes, handle, share-revocation, visibility.

### inline-ai, the check this release changes (108 of 137; main 171 of 178)

Files: `inline-ai-main-failing-scenarios.txt`, `inline-ai-178-failing-scenarios.txt`.

- Main's run lists 7 failing scenarios. **4 of them fail here too:** the "/" list of Chat's commands, "command input: bare /photos, /diagram and /motion are handed to Chat", "every explicit command is handed to Chat once as its typed line", and "works with the composer hidden". **3 pass here:** A7 card ghost, "Motion: /motion is handed to Chat", and the panning frame rate.
- **21 scenarios fail only in this run**, 25 named in all against a count line of 29 failed (137 - 108); the gap of 4 and the 41 fewer assertions (137 against 178) were not traced. A scenario that throws does not reach its later assertions, which probably accounts for the 41; this is an inference.
- The 21: A2 long stream; B1 unsaved words then Accept; Composer; two Creation scenarios; Reject and Stop; S2 lone connector; a diagram request makes a native diagram (an assertion, not a timeout); a different diagram; a failed refine keeps the previous preview; a flattened image; a group; accept snapshot (e); an unrelated edit during generation; double submit and double Accept; keyboard only; malicious words inside the selection; node 23 (Explain streams a note, Accept, one Undo); telemetry labelled jev; the check (mocked); the target deleted during generation.
- **Their failure text is a 30 s `locator.click` timeout or a 5 s `page.waitForFunction` timeout** (one assertion). This matches the class named in RELEASE-178.md before the release: scenarios that click Accept, Reject or Refine on a preview that notes, diagrams and equations no longer have in Explain mode. **I did not open the check to confirm that for each of the 21**; it is the failure text and the prediction that point there.

## What this CI does not cover

- `equation-inline-check.mjs`, `ctrlk-explain-provenance-check.mjs` and `motion-command-check.mjs` were not in this run's plan, so the predictions about them in RELEASE-178.md (they fail because of the removed preview, the removed compare route, and the old proposal card) were **not tested**.
- No check in this run exercises the new behaviour itself: the router offering exactly the commands that are ON, a routed /motion through the typed-command door, or a request that ends unsupported.

## To look at in a browser (nothing here could check it; the owner's)

- **A plain-words motion request** ("turn this lesson into a short narrated clip") in Ctrl+K: Ctrl+K closes, Chat gets the `/motion` line, and the Motion card appears on the canvas with no approval card. When Chat is busy, the typed door's refusal shows instead.
- **Explain on a note, a diagram and an equation:** the output lands with no preview, and one Undo removes it.
- **Routed /quiz, /practice and /interactive** run through Chat's dispatcher; the source searches (YouTube, arXiv, Wikipedia) open the finder.
- **A request nothing can do** ("set a reminder", "book a table") ends unsupported or asks, and does not run a command.
- **A command that is OFF** is not offered in Ctrl+K's list and a plain-words request for it is not routed to it.
- "Making the photo search" is unchanged and still reads as before.

## Not checked

- The production smoke is the release run's own. No card was looked at in production.
- The round-3 measurement (56 JEV calls, 370 of the owner's 400, all four lines met) was made on the candidate and is in `round-3/`; nothing was measured on production.
- The recovery branch recovery/ctrlk-router-flags-178 (5d3b9b90e, release 177's tree) was not used and is kept.
- The worktrees (C:/s/ck-int, C:/s/ck2-int, C:/s/ck3-int, C:/s/main-sw and the others) are not cleaned up: the owner has not said so.
