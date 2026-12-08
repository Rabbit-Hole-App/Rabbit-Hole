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
| 47211578687 | fast-e2e | **failure** (parts 2, 3, 5, 6 failure; 1, 4 cancelled) | 15 checks; see the section below |

## To look at in a browser (nothing here could check it)

- **The skeleton:** it appears beside the highlighted line as Ctrl+K closes, and the card then fills it with its connector and the pink passage link.
- **Chat stays closed** on success, with the right panel both closed and open.
- **On a failure Chat opens and shows the notice**, including when the Chat pane was not mounted. A kept `/explain ` fills an empty composer.
- **The light-bulb passage** gets the written card with its "Source:" header line.
- **Highlighted Markdown words:** Ctrl+K stays open during the passage mint. A second Enter in that moment makes a second card, a known risk.
- **After Ctrl+K /explain over highlighted words, select text in the source card again.** Is the selection's Ctrl+K button clickable, or is it under the canvas toolbar? (source-ref-command step 4 in CI; see below.)

## Not checked

- The production smoke is the release run's own.
- No card was looked at in production.
- The recovery branch recovery/ctrlk-explain-written-176 (f5cdc9c83, release 175's tree) was not used and is kept.

## fast-e2e 47211578687 (added after the release, 2026-12-03)

The push selected the checks its files affect, not every check. **15 failed.** Nine of them are among the 27 that fail on main 95e62082a (the RECEIPT-172 addendum). **Six are not in that list:** card-prompt, chat-generation, chat-outputs, embed, project-menu, source-ref-command. **None of the six has a result on any main tree:** they ran in neither main run nor among its 25 passing checks, so whether they fail without 176 is not known.

- **source-ref-command** (the check this release changed, run for the first time). **Steps 1 to 3 pass, and they are 176's path:** Explain mints the reference and opens Ctrl+K with the passage; sending it makes the written explanation with its id and the passage; the card shows where it came from. **Step 4 fails at a click:** "a file that changed since it was shown stops the command". The selection toolbar's quick-ask button is covered by the canvas toolbar's Ellipse button (the click call log). That is a layout overlap.
- **card-prompt** step 2 and step 5 (/cad): a click on the card is intercepted by `<html>`. Step 1 passes: "/explain makes a card that shows no prompt at rest".
- **chat-generation:** the Chat pane's Mode button is never found. **chat-outputs:** a /cad line's paid confirmation is never shown.
- **embed:** a 60 s wait timed out. **project-menu:** a title "Attention heads (2)" against the expected "Attention heads" (canvas naming), nothing this release touches.

**Not checked:** whether the six fail on main f9d50be5e. A baseline would be a push of a branch off f9d50be5e touching the same 9 files with comment-only changes, so the plan selects the same checks, at about the same runner time as this run. It was not started. The failing check list is in `release-176-logs/fast-e2e-47211578687-failing-checks.txt`.

## Decision: no baseline run (reviewer's recommendation, pasted by the owner, 2026-12-03)

The throwaway baseline branch is **not pushed**. Reading 176's diff settles five of the six checks, and a baseline would not settle the sixth. The reviewer's reasons:
- **Chat's paths are unchanged for a typed line.** LearnSlash.jsx and ask.jsx gained one field, `outcome`, which is undefined for every caller except LearnPage's inlineAi.explain after a run that made no card. InlineAiEditor.jsx changed comments only. No layout or style change anywhere in the diff.
- **So chat-generation, chat-outputs, embed and project-menu cannot reach the changed lines**, and card-prompt types /explain in Chat, which is unchanged.
- **source-ref-command step 4** (`e2e/source-ref-command-check.mjs:146-154`) selects the passage again and clicks `[data-quick-ask]`; the click is blocked by the canvas toolbar's Ellipse button. Steps 1 to 3, which are 176's path, pass.

Whether the overlap gets a fix is the owner's call after looking in the browser. No source and no check was changed for this.

## source-ref-command step 4: what the run's artifacts hold

Read-only, from artifact `fast-e2e-e270bc62...-2-1` of run 47211578687 (part 2): `source-ref-command-check.log`, `source-ref-command-check-shots/fail-4.png` (the page at the failure, 1600 x 1000) and `A-chip.png` (step 3's Source line only, 159 x 29). **The job uploads no trace and no DOM boxes.** The numbers below are measured on the pixels of `fail-4.png` (edge scan), not read from the DOM.

| item | from | value |
|---|---|---|
| viewport | `source-ref-command-check.mjs:82` `newContext({ viewport: { width: 1600, height: 1000 } })`; `fail-4.png` is 1600 x 1000 | 1600 x 1000 |
| canvas toolbar (the panel) | pixels | x 9 to 83, y 259 to 717 |
| Ellipse button | pixels: its circle icon spans x 56 to 71, y 478 to 492; the button is `h-8 w-8` (32 x 32) per its class in the call log | about x 47 to 79, y 469 to 501 (estimated around the icon) |
| selection toolbar | pixels: its visible part, with three icon buttons at x 101, 142 and 183 | right edge x 208, y 457 to 498; **its left part is behind the canvas toolbar** (it continues under x 83) |
| `[data-quick-ask]` button | not visible in the screenshot | its box is not in the artifacts. Playwright clicks an element's centre and named the Ellipse button as the element receiving the pointer there (12 retries), so the quick-ask button's centre lies inside the Ellipse button's box: a deduction, not a measurement |
| the selection | pixels | row y 505 to 521 highlighted from x 0 (off the left edge) to x 224 |
| the source card repeat.md | pixels | y 357 to 838, right edge x 543; **its left edge is off-screen** (x below 0) |
| the new written card "The loss" | pixels | x 621 to 1062, y 391 to 533, with its connector from the source card |
| zoom | the zoom control in the screenshot | 100% |

**The camera question:** whether the camera moved to frame the new written card before step 4 (`insertBlock` with fit), compared with where the pending card left it, is **not in the artifacts**. The only full-page image is the one at the failure, and there is no screenshot or trace from steps 1 to 3. What the failure image shows is a view in which the source card's left edge is off-screen and the selection starts behind the canvas toolbar. Steps 1 and 2 clicked the same selection toolbar successfully, which suggests the view was different then; that is an inference, not a reading.

**Also in the same log, not in the earlier text of this receipt:** step 5, "no model request and no page error", failed too: the page made `POST /api/learn/tutor/next-steps` where the check expects no request (3 of 5 passed). That request comes from `LearnNextSteps.jsx`; why it ran here was not looked into.


## Erratum (2026-12-08, written with RECEIPT-178.md)

Re-reading the result line of every check in the logs of run 47211578687 gives **25 failing checks, not 15**: the stored list lacks canvas-loading, embed-firefox, embed-link, explain-back-sketch, motion-command (timeout, 0/50), panel-header, pinned-study, pinned-study-attach, project-canvases and shared-header, each of which has its own failing result line. Eight of the ten (canvas-loading, embed-firefox, explain-back-sketch, motion-command, panel-header, pinned-study, pinned-study-attach, shared-header) are on main's failing list, and by this re-read **21 of the 25 are**, not nine of 15. The four that are not: card-prompt, embed-link, project-canvases and source-ref-command (which passes in the main run). So four of the six named above as "not in that list" (chat-generation, chat-outputs, embed, project-menu) are in it, and the statement that none of the six has a result on any main tree is wrong for those four. It stands for card-prompt (no result in the main run); source-ref-command has a passing result there. The same re-read gives 46 failing checks for the main run 46989699027, not 27. How the earlier numbers were counted is not known. Details and the three result files: `../ctrlk-router/RECEIPT-178.md` and `../ctrlk-router/release-178-logs/`. The decision above (no baseline run) rested on the diff, not on these counts, and is not changed here.
