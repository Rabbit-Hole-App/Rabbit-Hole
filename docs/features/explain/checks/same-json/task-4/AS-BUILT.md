# M4: differences accepted as built

Owner's order of 2026-12-02: M4 is accepted as built. Each row of `CONFORMANCE.md` (same folder) whose owner-decision column says "no decision found" is listed here with the part that had no decision. SPEC.md is not edited and no code changes. The file and line references are those of CONFORMANCE.md (M1's tip, `feat/same-json-four` 08eab43131a6a02fe58b70723b144c510d4c4d50).

| CONFORMANCE.md row | built (the part with no decision found) | decision |
|---|---|---|
| `name` | `spec.js:49`: letters and digits, starts with a letter, at most 24 characters | accepted as built, owner 2026-12-02 |
| `min`, `max` | `spec.js:45,52,55`: numbers within plus or minus 1e9, and `min` must not exceed `max` | accepted as built, owner 2026-12-02 |
| `at` | `spec.js:50`: the `*` wildcard and the 60-character cap on the path (the dot style itself was decided by D1) | accepted as built, owner 2026-12-02 |
| `value` | `spec.js:53`: the cap of 12 numbers in a list (a number or a list was decided by D1 and D2) | accepted as built, owner 2026-12-02 |
| `drawn: false` | `calculation.js:159,163` and `ml-softmax-probabilities-data.js:21-22`: the flag of the function contract, destructured and never read | accepted as built, owner 2026-12-02 |
| Limit of 8 entries | `spec.js:56`: `.min(1).max(8)`; a ninth entry is refused | accepted as built, owner 2026-12-02 |
| Optional | `spec.js:56`: an empty list `variables: []` is refused (`.min(1)`) | accepted as built, owner 2026-12-02 |
| `variables` out of the model's schema | `explanation-references.js:341-345`: the names list limited to the reference's own names and `maxItems` equal to their number (keeping the block out of the schema was decided by D1 and D3) | accepted as built, owner 2026-12-02 |
| Numbers stay where the renderer reads them | undrawn numbers (`k`, weight lists) live only in `value`, which no renderer reads | accepted as built, owner 2026-12-02 |
| Name | the code's `template` (`calculation.js:170`) is the reference's stored diagram with the variables list added and `{{v:name}}` placeholders kept, not the spec's `explanation-diagram-template` | accepted as built, owner 2026-12-02 |
| Order of work | the block and the functions were built together; the proof that every one of the 1,343 pictures is drawn as before was not done (`svg-snapshots.json` draws 1,095 of them, unchanged) | accepted as built, owner 2026-12-02 |

Of the questions A to G at the end of CONFORMANCE.md, "accepted as built" settles C (the eight differences stay), D (the `drawn` flag stays), E (the `template` name stays) and F (no new proof is added). A, B and G ask for SPEC.md's text to change; it is not edited, so the spec and the code keep differing there.
