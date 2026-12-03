import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkBlueprint } from './interact-blueprint-check.js';
import { checkBuilt } from './interact-build-frames.js';
import { placeFromBuild } from './interact-blueprint-build.js';
import CONFIG from './interact-card.config.json' with { type: 'json' };

// Owner decisions, 2026-12-02: a formula never fails a job because of how wide it draws (no check refuses it), and the checker reports the problems of independent checks together.
// Owner decision, 2026-12-03: the formula is not drawn on the card at all; it is in the card's "Formula and assumptions" row (interact-composition.js foldOut), so the card never fits itself to it.
const examples = JSON.parse(readFileSync(new URL('../../../docs/features/interact/interactive-blueprint-examples.json', import.meta.url), 'utf8'));
const copy = name => structuredClone(examples[name]);
const runDir = n => new URL(`../../../docs/features/interact/benchmarks/build-mvp3/run-${n}/`, import.meta.url);
const card = n => ({ blueprint: JSON.parse(readFileSync(new URL('blueprint.json', runDir(n)), 'utf8')), buildSchema: JSON.parse(readFileSync(new URL('build-schema.json', runDir(n)), 'utf8')) });
const replay = JSON.parse(readFileSync(new URL('./__fixtures__/blueprint-replay-ej_dd10ac4.json', import.meta.url), 'utf8'));
// the formula of job ej_dd10ac4216bf47c289a7326c3d8a0f88 (108 characters), which check 9 refused (379 px against 340 px)
const FAILED_FORMULA = JSON.parse(replay.answers.corrected).relationship.formula;
const ATTENTION = String.raw`\mathrm{Attention}(Q,K,V)=\mathrm{softmax}\left(\frac{QK^{T}}{\sqrt{d_k}}\right)V`;
const TWO_LINES = String.raw`\mathrm{Attention}(Q,K,V)=\mathrm{softmax}\left(\frac{QK^{T}}{\sqrt{d_k}}\right)V,\quad \mathrm{head}_i=\mathrm{Attention}\left(QW_i^{Q},KW_i^{K},VW_i^{V}\right)`;
const UNBREAKABLE = 'W'.repeat(100);
const rowHeight = CONFIG.scene.grid.rowHeight;
// the saved card build-mvp3/run-2 with another formula, in one arrangement
const withFormula = (formula, arrangement) => { const { blueprint, buildSchema } = card(2); blueprint.relationship.formula = formula; buildSchema.texts.formula = formula; buildSchema.texts.arrangement = arrangement; return { blueprint, buildSchema }; };
const passes = result => `${result.frames.list.filter(entry => entry.ok).length} of ${result.frames.list.length}`;

// ---- 1. check 9 never refuses the formula ----------------------------------------------------------------------------------------------------------------------------------------------------
test('replay of job ej_dd10ac4: the corrected Design answer passes checks 1 to 9; the first fails check 8 only (claims 4 and 5), and check 9 no more', async () => {
  assert.match(replay.recordedProblems.corrected[0], /text_too_wide\): the formula needs 379 px; its box allows 340 px/, 'recorded then');
  const corrected = await checkBlueprint(JSON.parse(replay.answers.corrected), { seeded: replay.settled });
  assert.deepEqual([corrected.ok, corrected.failed, corrected.problems], [true, 0, []]);
  const first = await checkBlueprint(JSON.parse(replay.answers.first), { seeded: replay.settled });
  assert.deepEqual(first.problems.map(problem => [problem.check, problem.path]), [[8, 'claims[3]'], [8, 'claims[4]']]);
  assert.equal(first.failed, 8);
});

// ---- 2. the formula is not on the card -----------------------------------------------------------------------------------------------------------------------------------------------------
test('the three build-mvp3 cards draw no formula and pass checkBuilt 9 of 9; the frame grows only for the text area and the headline row', async () => {
  for (const n of [1, 2, 3]) {
    const written = await checkBuilt(card(n)), headline = written.placed.answer ? rowHeight : 0;
    assert.equal(/sdk\.math\('formula/.test(written.source), false, `run-${n}: no formula object`); // the answer line is the one math object (owner, 2026-12-03: heading weight)
    assert.deepEqual(written.placed.frame, { width: 640, height: Math.round((400 + written.placed.textGrow + headline) * 100) / 100 }, `run-${n}`);
    assert.equal(passes(written), '9 of 9', `run-${n}: ${written.frames.firstSentence}`);
  }
});

test('any formula leaves the card as it is with none: the failed job\'s, the attention formula, two lines\' worth and an unbreakable line, in rows and in columns, pass 9 of 9', async () => {
  for (const arrangement of ['rows', 'columns']) {
    const none = withFormula(null, arrangement), frame = placeFromBuild(none.blueprint, none.buildSchema).frame;
    for (const formula of [FAILED_FORMULA, ATTENTION, TWO_LINES, UNBREAKABLE]) {
      const result = await checkBuilt(withFormula(formula, arrangement));
      assert.deepEqual(result.placed.frame, frame, `${arrangement}: ${formula.slice(0, 20)}`);
      assert.equal(passes(result), '9 of 9', `${arrangement}: ${result.frames.firstSentence}`);
    }
  }
});

// ---- 3. the problems of independent checks together ----------------------------------------------------------------------------------------------------------------------------------------
test('a blueprint that fails checks 8 and 9 returns both sets of problems, each with its own check number; failed is the lowest', async () => {
  const blueprint = copy('pendulum');
  blueprint.claims[0] = { type: 'unchanged', value: 'periodB', when: 'lengthB' }; // check 8
  blueprint.explanation.cases[0].text = 'W'.repeat(36); // check 9: an explanation line wider than its room
  const result = await checkBlueprint(blueprint);
  assert.deepEqual([result.ok, result.failed], [false, 8]);
  assert.deepEqual([...new Set(result.problems.map(problem => problem.check))], [8, 9]);
  assert.match(result.problems.find(problem => problem.check === 8).message, /Claim 1 fails: `periodB` is not unchanged/);
  assert.match(result.problems.find(problem => problem.check === 9).message, /The layout refuses the scene \(text_too_wide\): the explanation line/);
});

test('a blueprint that fails check 3 still returns only check 3', async () => {
  const blueprint = copy('pendulum');
  blueprint.math.code = blueprint.math.code.replace('periodA: a.period, periodB: b.period,', 'periodA: a.period,');
  const result = await checkBlueprint(blueprint);
  assert.equal(result.failed, 3);
  assert.deepEqual([...new Set(result.problems.map(problem => problem.check))], [3]);
});
