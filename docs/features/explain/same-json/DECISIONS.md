# Same-JSON: owner decisions that stand over SPEC.md

One dated line per decision. SPEC.md (v0.28) is not edited; where a line here and the spec differ, the line here applies.

- 2026-11-24, owner: top-k is parked after its two builds. This replaces spec task 5 part 3 ("top-k first"). Confirmed on 2026-12-02: top-k stays parked.
- 2026-12-02, owner: M4 is accepted as built. Every difference that `checks/same-json/task-4/CONFORMANCE.md` marks "no decision found" is accepted as built; the list is `checks/same-json/task-4/AS-BUILT.md`. No code change.
- 2026-12-02, owner: M5 is closed at the list (`same-json/other-references.json` and `.md`). No further reference is ordered until M1, M2 and M3a are live.
- 2026-12-02 (owner): M3a is released for planned requests only. A request whose schema a plan narrowed gets the per-kind part 4 text (as on ed2c195b6); a request with no plan keeps today's part 4 text unchanged; the fallback and repair requests follow the same rule. This replaces spec task 2 rule 4 (the regrouped no-plan text). Both texts stay in files and their sentences must stay the same multiset (a test). M3a's no-plan regrouping, M3b and M3c are parked (docs/features/explain/parked.md).
- 2026-12-03 (owner): no more per-reference functions. The "?" mask is turned on widely (references declared with `needsNoCalculation`), and numbers that depend on others are handled by relation type, not by reference (the derived-field rows of `derived.js`, `derive` on plot annotations, the formula sampler, a closed list of relations). The two live functions, softmax-probabilities and regression-mean-baseline, stay. This replaces spec task 5 part 4 ("the other references: list them, then the owner decides which ones to do").
