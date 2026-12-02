# M2 redone on the released main, as release 172 (owner order of 2026-12-02, Task 5): prepared and withheld

Written by the lead on 2026-12-02. A builder agent did the work, with no provider call and no push. The lead pushed, re-ran the request guard on its own and prepared the release. The first M2 report, on main b29b6bdd7, is `REPORT.md` in this folder.

## Branch

`feat/same-json-task1-172` at **95e62082ab18b69d9851f2fdd8ad2ea52f47f1fb**, cut from main **08eab43131a6a02fe58b70723b144c510d4c4d50** (release 171). Pushed once, not forced. Seven commits, plain messages; 25 files, +396 -58.

| commit | what |
|---|---|
| 1b2dd9bec | the eight section files, the generator, the generated module, the loader and the npm script (from 30a3ebe4a) |
| db40ee215 | wiring: the author's system text is read from the section files (from 9d4ef7ce5) |
| 617e4a039 | `test/explanation-prompt-files.test.js` and check-map rows (from b24fdcf9d) |
| 425b2dbce | `ponytail:` comments on the model-facing pieces that stay in code (from de288088b) |
| 4e611c77f | the web board-link reader test and two check-map rows (from 547ac84d8) |
| a47473862 | the `TREE_SCANS` entry in `scripts/mvp-fast-path.mjs` (the diff of the M1 report, unchanged) and its test in `scripts/mvp-fast-path.test.mjs` |
| 95e62082a | six `scripts/ci/check-map.json` rows for the six files release 171 added |

## What release 171 changed in the text, and where it went

- **M1 changed none of the eight pieces M2 moves.** The original extraction script (`make-md.mjs`), run on 08eab4313, writes files byte-identical to the first M2 branch's. `INPUTS_RULE` is the same on b29b6bdd7 and 08eab4313. M1 added new text only: `EXPLANATION_NUMBER_RULE`, the declared-references heading (`DECLARED_HEADING`), a starting-numbers sentence and a calculation sentence.
- **The declared heading moved into `explanation-examples.md`** as a new `declared` block, cut from 08eab4313's live string by the same script (one added cut: `C:/s/sj-172-out/make-md.mjs`). M2's own test requires "# Examples" to be written in exactly one file under src. That is the only section file that differs from the first M2 branch: 778 to 1,277 characters. The other seven are identical: card layout 3,866, depth 2,603, diagram kinds 7,087, numbers and maths 740, opening 1,333, output format 1,109, visuals 3,775.
- **Kept in code, each with a `ponytail:` comment:**
  - the two sentences of `EXPLANATION_NUMBER_RULE` (`agents/learn-artifact.js`). The numbers file is sent whole as its section, so it has no place for a second rule.
  - the starting-numbers and calculation sentences, following M2's precedent for the detailSpec sentence.
- `EXPLANATION_NUMBER_RULE` is built by replacing one sentence of the file's number rule. If that sentence is edited in the .md and the replacement stops matching, two existing tests fail: `explanation-calculation-context.test.js:237` and `explanation-seeded-examples.test.js:60-61`. They require the explanation rule to be absent from cards without a function, which it would not be if it equalled the general rule. So it cannot fail silently.

## The pass (no provider call)

- **Request guard** against main 08eab4313. The builder's run and the lead's own re-run (1 min 27 s, `guards-lead.json`) print the same line:
  `492 references, 742 prompts x 4 requests (Gemini and fallback, no plan and planned with a seed): identical 742, differing in a declared reference 0, differing in an undeclared reference 0`.
  M1's new text is inside these requests: on both trees, 8 of the 1,484 author request bodies carry the declared heading and the explanation number rule, and 4 carry the two extra sentences (`declared-coverage.log`).
- **Hashes:** `ids before 492, after 492, in one only 0; moved per field {"schema":0,"body":0,"gemini":0,"fireworks":0,"props":0}; max Gemini properties before 350, after 350`.
- **Suites**, each under the heavy lock, on main 08eab4313 and on the branch:

| suite | main 08eab4313 | branch 95e62082a |
|---|---|---|
| web `npm run test:unit` | tests 7,704, pass 7,676, fail 0, skipped 27, todo 1 | the same |
| control-plane `npm test` | tests 5,083, pass 5,070, fail 5, skipped 8 | tests 5,089, pass 5,076, fail 5, skipped 8 (+6: the M2 test file) |

  The five control-plane failures are the same five on both trees: `rabbit-hole-prod-config.test.js`, red on main since f0ae33c53.
- **Single files:** `explanation-prompt-files.test.js` passed 6 of 6, and `scripts/mvp-fast-path.test.mjs` 26 of 26 (the new test included).

## The fast path now runs the declarations test for every reference and data file

`fast-path-select.mjs` calls the fast path's own `affectedTests`, one file at a time, with the test map the CLI builds. It covers the 116 reference and data files of `packages/web/src/tutor-diagrams` (68 `*-references.js`, 10 `*-reference.js`, 38 `*-data.js`) plus `calculation-undeclared.json`.

- **Branch: 117 of 117 select `calculation-declarations.test.mjs`.** 81 select it by name; for the other 36 no test imports the file, so the whole web suite runs, which includes it.
- **Main: 36 of 117**, all through a whole-suite run and none by name. These are the 81 files the M1 report found missed.

## check-map

`check-map.test.mjs` passes 21 of 22 on both trees; the one failure is the count of unclassified files. Main has 40 (34 before M1 plus M1's 6); the branch has 34. The 34 remain from before this sprint and are not this change's.

## Prepared and WITHHELD (not run)

- **Preview:** `scripts/mvp-fast-path.mjs preview --mvp` in the release worktree `C:/s/r172-int` (detached at 95e62082a, clean, junctions to teaching-palette) passed with exit 0: build, affected tests, the smoke list of release 171 plus four files (`explanation-prompt-files.test.js`, `calculation-declarations.test.mjs`, `inline-ai-annotation.test.mjs`, `scripts/mvp-fast-path.test.mjs`) and the explain render check. It deployed the isolated clone `rabbit-hole-web-dev-r172-int`, build **3ff67eae72b7**, MVP record **3a14be69beb7200b**; GET /library serves /static/app-BywQAahm.js. Log: `C:/s/spec/logs/preview-172-same-json-text-run.out`.
- **Recovery branch:** `recovery/same-json-text-172` at **7a921a4e4be13f1faea86cf32a6d9c33efd5f5e2** (parent 95e62082a, tree = main 08eab4313's), pushed.
- **Readiness, read after the preview:** `mvp-fast-path.mjs verify --sha 95e62082a --json --fetch` exits 0 with record 3a14be69beb7200b and that recovery branch; main is 08eab4313 and fast-forwards to the candidate.
- **Launcher (not run): `C:sspecelease-queueelease-172-same-json-text.cmd`**. Pins `172-same-json-text.pins` (SHA 95e62082ab18b69d9851f2fdd8ad2ea52f47f1fb, MAIN_PREV 08eab43131a6a02fe58b70723b144c510d4c4d50, W C:/s/r172-int, RECOVERY recovery/same-json-text-172). Its only differences from release 171's launcher are the name, the pin and the SHA (4 lines). It runs `release-mvp.sh` with the log check fixed in Task 1. Generator: `C:/s/gen1-prep/mk-release-172.mjs`.

## Not checked

- No CI run was read: the push of `feat/same-json-task1-172` touches broad paths (`package.json`, `check-map.json`), so its CI runs every check; their result is not in this report.
- No build of the web app or browser check outside the preview; no `production-bundle-check`.
- The new fast-path test was not shown failing on main's code. Main selecting the declarations test by name for 0 of 117 files is the equivalent evidence.
- M2's marker test builds no request with a declared reference. The guard covers that path: every request is byte-identical to main's, and main has no markers.

## Files

The builder's logs and scripts are in `C:/s/sj-172-out/`, and the ones the report quotes are copied beside it (`172/`): `guards.log`, `guards-lead.json`, `hashes.log`, the totals and failing tests of the four suite logs (`suite-*.excerpt.log`), the preview log's tail (`preview-172.tail.log`), `fast-path-select.mjs` and its two logs, `check-map-test-*.log`, `declared-coverage.log`, `md-sizes.log` and `make-md.mjs`.
