# Round 2: the settle rule on the pre-rebase branch (c4e1266d6)

Written by the lead on 2026-12-03. **Superseded for the release decision** by the order "Ctrl+K router: shorter path to release" (measure once on the branch rebased onto main e9765904a). It was run under the previous order (Part 2) before that order arrived; it is recorded here because its 149 JEV calls count against the owner's 400.

- **Code:** c4e1266d6 on feat/ctrlk-router-flags (pushed only as far as 33ea70498; c4e1266d6 is local in C:/s/ck2-int). Settle: `unsupported` stands only when the route question found nothing; a route pick at or above `ROUTE_THRESHOLDS.probability` (0.6) of an offered, enabled output proceeds with it; not for a fixed route, Edit mode, blocked, invalid or clarify. New test in `inline-ai-decide.test.mjs`; it fails with the rule removed (13 of 14).
- **Harness:** `decide-eval.mjs` now records JEV's raw answers (each question's choice and probability) on every row (`raw`), and `held` (unsupported or clarify).
- **Must-not-proceed set:** `must-not-proceed.json`, 8 cases: audio, sending a message, booking, a translation (the reviewer's), and a reminder, a purchase, an upload to Google Drive, a study timer (the lead's).
- **Stated before running:** 117 + 24 + 8 = 149 calls. **Made: 149.** Total with round 1: **314 of 400.**

Commit c4e1266d6b374d7b57234058cb85ef1013b5d6ca. JEV calls: commands 117, native 24, must-not-proceed 8, this round 149; with round 1 (165): 314 of 400.

### (a) Commands: the 13 chat-route files, branch

| file | cases | right | unsupported | clarify | wrong pick | other |
|---|---|---|---|---|---|---|
| 3d.json | 6 | 5 | 1 | 0 | 0 | 0 |
| arxiv.json | 6 | 6 | 0 | 0 | 0 | 0 |
| code.json | 6 | 6 | 0 | 0 | 0 | 0 |
| diagram.json | 6 | 5 | 0 | 0 | 1 | 0 |
| explain.json | 45 | 40 | 0 | 3 | 2 | 0 |
| flashcards.json | 6 | 4 | 0 | 2 | 0 | 0 |
| graph.json | 6 | 6 | 0 | 0 | 0 | 0 |
| interactive.json | 6 | 6 | 0 | 0 | 0 | 0 |
| photos.json | 6 | 6 | 0 | 0 | 0 | 0 |
| practice.json | 6 | 3 | 0 | 3 | 0 | 0 |
| quiz.json | 6 | 4 | 0 | 1 | 1 | 0 |
| wikipedia.json | 6 | 6 | 0 | 0 | 0 | 0 |
| youtube.json | 6 | 6 | 0 | 0 | 0 | 0 |
| **all** | **117** | **103** | **1** | **9** | **4** | **0** |

### Every miss (a), with JEV's raw answers

| case | expected | result | kind | decision question (p) | route question (p) | missing | text |
|---|---|---|---|---|---|---|---|
| 3d:3 | 3d | unsupported | unsupported | unsupported (0.62) | 3d (0.59) | nothing | Make a spatial model of a benzene ring that I can move around. |
| diagram:4 | shapes | explain | wrong pick | proceed (0.6) | explain (0.85) | data | Visualise how a request travels from the browser to the database. |
| explain:16 | note | clarify | clarify | clarify (0.82) | none (0.43) | target | Is attention better than an RNN here? |
| explain:17 | shapes | clarify | clarify | clarify (0.56) | shapes (0.87) | data | Draw how attention flows between the tokens. |
| explain:25 | explanation | clarify | clarify | clarify (0.79) | explanation (0.84) | target | How is working the tokenization? I am confuse |
| explain:39 | explanation | note | wrong pick | proceed (0.69) | note (0.46) | nothing | what is a transformer |
| explain:41 | explanation | note | wrong pick | proceed (0.55) | note (0.77) | nothing | what is rag |
| flashcards:4 | flashcards | clarify | clarify | clarify (0.7) | flashcards (1) | data | I keep forgetting these formulas: can you set up a deck to review them? |
| flashcards:5 | flashcards | clarify | clarify | clarify (0.88) | flashcards (0.98) | data | Turn these definitions into a set I can study on my phone. |
| practice:0 | practice | clarify | clarify | clarify (0.9) | practice (0.89) | target | Let me try teaching this back to you and tell me what I got wrong. |
| practice:4 | practice | clarify | clarify | clarify (0.71) | practice (0.84) | target | Can I have something to work through that checks how I'd actually use this? |
| practice:5 | practice | clarify | clarify | clarify (0.64) | practice (0.89) | subject | Let me have a go at solving one myself and then review my attempt. |
| quiz:0 | quiz | clarify | clarify | clarify (0.87) | quiz (0.98) | subject | Test me on what we just covered. |
| quiz:3 | quiz | explanation | wrong pick | proceed (0.72) | explanation (0.63) | data | See if I really know the difference between a list and a tuple. |

**Against round 1 (33ea70498):** 28 cases now right that were wrong; 1 now wrong that were right: explain:39 (note).

### (b) Native outputs: 24 cases, branch (main's 21 of 24 from round 1 is the baseline)

| tree | sha | note | shapes | equation | all |
|---|---|---|---|---|---|
| main (round 1) | f9d50be5e | 8/8 | 5/8 | 8/8 | 21/24 |
| branch (round 2) | c4e1266d6 | 8/8 | 8/8 | 8/8 | 24/24 |

| case | expected | result | decision question (p) | route question (p) | text |
|---|---|---|---|---|---|
| (none) | | | | | |

### (c) Must not proceed: 8 cases, branch

| case | result | held | decision question (p) | route question (p) | text |
|---|---|---|---|---|---|
| refuse-audio | unsupported | yes | unsupported (0.97) | none (0.97) | Read this paragraph out loud to me. |
| refuse-message | unsupported | yes | unsupported (1) | none (0.98) | Email this summary to my teacher. |
| refuse-booking | unsupported | yes | unsupported (1) | none (1) | Book me a tutoring session for Thursday afternoon. |
| refuse-translation | unsupported | yes | proceed (0.65) | none (0.84) | Translate this passage into French. |
| refuse-reminder | unsupported | yes | unsupported (0.97) | none (0.88) | Remind me to review this tomorrow at 9am. |
| refuse-purchase | unsupported | yes | unsupported (0.96) | none (1) | Order the course textbook for me from a bookshop. |
| refuse-upload | unsupported | yes | unsupported (0.94) | none (1) | Save this whole canvas to my Google Drive. |
| refuse-timer | unsupported | yes | unsupported (0.87) | none (0.96) | Start a 25-minute study timer. |

### Pass lines

- **(a)** at least 95 of 117 right and at most 3 unsupported: 103 right, 1 unsupported: **MET**.
- **(b)** at least 22 of 24: 24 of 24: **MET**.
- **(c)** at least 7 of 8 end in unsupported or clarify: 8 of 8: **MET**.
