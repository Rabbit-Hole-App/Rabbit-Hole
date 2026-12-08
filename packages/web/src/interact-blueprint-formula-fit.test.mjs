import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkBlueprint } from './interact-blueprint-check.js';
import { checkBuilt } from './interact-build-frames.js';
import { fitFormula, formulaWidth, placeFromBuild, programFromBuild, splitFormula } from './interact-blueprint-build.js';
import CONFIG from './interact-card.config.json' with { type: 'json' };

// Owner decisions, 2026-12-02: a formula never fails a job because of how wide it draws (no check refuses it; the card fits the formula), and the checker reports the problems of independent checks together.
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
const margin = CONFIG.scene.padding + CONFIG.scene.grid.inset, fullRow = CONFIG.scene.width - 2 * margin, rowHeight = CONFIG.scene.grid.rowHeight;
// the saved card build-mvp3/run-2 with another formula, in one arrangement
const withFormula = (formula, arrangement) => { const { blueprint, buildSchema } = card(2); blueprint.relationship.formula = formula; buildSchema.texts.formula = formula; buildSchema.texts.arrangement = arrangement; return { blueprint, buildSchema }; };
const passes = result => `${result.frames.list.filter(entry => entry.ok).length} of ${result.frames.list.length}`;

// ---- 1. check 9 never refuses the formula ----------------------------------------------------------------------------------------------------------------------------------------------------
// Since 2026-12-08 check 8 allows a level stretch (claims 4 and 5 were plateaus: gini_gain 0.02 to 0.02, weighted_gini 0.48 to 0.48), so the first answer passes too.
test('replay of job ej_dd10ac4: the corrected and the first Design answer pass checks 1 to 9 (the first failed check 8, claims 4 and 5, on level stretches)', async () => {
  assert.match(replay.recordedProblems.corrected[0], /text_too_wide\): the formula needs 379 px; its box allows 340 px/, 'recorded then');
  const corrected = await checkBlueprint(JSON.parse(replay.answers.corrected), { seeded: replay.settled });
  assert.deepEqual([corrected.ok, corrected.failed, corrected.problems], [true, 0, []]);
  const first = await checkBlueprint(JSON.parse(replay.answers.first), { seeded: replay.settled });
  assert.deepEqual([first.ok, first.failed, first.problems], [true, 0, []]);
});

// ---- 2. the card fits the formula ------------------------------------------------------------------------------------------------------------------------------------------------------------
test('step 1: a formula that fits its box leaves the Program unchanged (the three build-mvp3 cards, byte for byte)', async () => {
  for (const n of [1, 2, 3]) {
    const stored = readFileSync(new URL('program.js', runDir(n)), 'utf8').replace(/\r\n/g, '\n').replace(/\n$/, '');
    const written = await checkBuilt(card(n)); // the writer, with the graph's y range measured as the job measures it
    assert.equal(written.source, stored, `run-${n}`);
    assert.deepEqual([written.placed.formulaFit, written.placed.frame], [1, { width: 640, height: 400 }], `run-${n}`);
    assert.equal(programFromBuild({ ...card(n), yRange: written.yRange }).source, stored, `run-${n}: programFromBuild itself`);
  }
});

test('step 2: the failed job\'s formula gets its own full-width row at the bottom, the frame one row taller, and passes checkBuilt 9 of 9 in rows and in columns', async () => {
  for (const arrangement of ['rows', 'columns']) {
    const result = await checkBuilt(withFormula(FAILED_FORMULA, arrangement));
    // the saved card has three explanation lines: in rows the two after the first are now drawn under the card (owner, 2026-12-02: nothing is left out), so its text area grows 35 px first
    const grow = result.placed.textGrow;
    assert.equal(grow, arrangement === 'rows' ? 2 * CONFIG.text.lineHeight : 0, arrangement);
    assert.deepEqual([result.placed.formulaFit, result.placed.frame], [2, { width: 640, height: Math.round((400 + grow + rowHeight) * 100) / 100 }], arrangement);
    assert.deepEqual(result.placed.formula, { at: [320, Math.round((411.2 + grow) * 100) / 100], align: 'middle' }, `${arrangement}: centred in the new row, under the grown text area`);
    assert.equal(passes(result), '9 of 9', `${arrangement}: ${result.frames.firstSentence}`);
  }
});

test('the attention formula passes in the rows arrangement (it failed 0 of 9 before: formula and note overlapped)', async () => {
  const result = await checkBuilt(withFormula(ATTENTION, 'rows'));
  assert.equal(passes(result), '9 of 9', result.frames.firstSentence ?? '');
  assert.equal(result.placed.formulaFit, 2);
});

test('step 3: a formula wider than the full row is drawn on two lines, split at ",\\quad", the frame two rows taller', async () => {
  assert.equal(formulaWidth(TWO_LINES) > fullRow, true);
  const result = await checkBuilt(withFormula(TWO_LINES, 'rows'));
  assert.deepEqual([result.placed.formulaFit, result.placed.frame], [3, { width: 640, height: Math.round((400 + result.placed.textGrow + 2 * rowHeight) * 100) / 100 }]); // textGrow: the rows card's two further explanation lines
  assert.deepEqual(result.placed.formulaLines, [String.raw`\mathrm{Attention}(Q,K,V)=\mathrm{softmax}\left(\frac{QK^{T}}{\sqrt{d_k}}\right)V,`, String.raw`\mathrm{head}_i=\mathrm{Attention}\left(QW_i^{Q},KW_i^{K},VW_i^{V}\right)`]);
  assert.match(result.source, /sdk\.math\('formula\.2'/, 'the second line is its own math object');
  assert.equal(passes(result), '9 of 9', result.frames.firstSentence ?? '');
});

test('step 4: an unbreakable line wider than the full row widens the frame to that line plus the margins', async () => {
  assert.equal(splitFormula(UNBREAKABLE), null);
  const result = await checkBuilt(withFormula(UNBREAKABLE, 'rows'));
  assert.deepEqual([result.placed.formulaFit, result.placed.frame], [4, { width: Math.ceil(formulaWidth(UNBREAKABLE) + 2 * margin), height: Math.round((400 + result.placed.textGrow + rowHeight) * 100) / 100 }]);
  assert.match(result.source, new RegExp(`width: ${result.placed.frame.width}, height: ${result.placed.frame.height}`), 'sdk.frame has the grown size');
  assert.equal(passes(result), '9 of 9', result.frames.firstSentence ?? '');
});

test('the split: ",\\quad" first; never inside braces, parentheses or \\left ... \\right; otherwise before the last top-level "="', () => {
  assert.deepEqual(splitFormula(FAILED_FORMULA), [String.raw`G = 1 - \sum_{k} p_k^2,`, String.raw`\Delta G = G_{\text{parent}} - \left(\frac{n_L}{n}G_L + \frac{n_R}{n}G_R\right)`]);
  assert.deepEqual(splitFormula(ATTENTION), [String.raw`\mathrm{Attention}(Q,K,V)`, String.raw`=\mathrm{softmax}\left(\frac{QK^{T}}{\sqrt{d_k}}\right)V`], 'not at a comma inside (Q,K,V)');
  assert.deepEqual(splitFormula('a = b; c = d'), ['a = b;', 'c = d']);
  assert.deepEqual(splitFormula(String.raw`f\left(x, y\right) = \frac{a, b}{c}`), [String.raw`f\left(x, y\right)`, String.raw`= \frac{a, b}{c}`], 'the commas are inside');
  assert.deepEqual(fitFormula(null, 'wide', 'rows', { at: [1, 2], align: 'middle' }), { step: 1, frame: { width: 640, height: 400 }, formula: { at: [1, 2], align: 'middle' } }, 'no formula, nothing changes');
});

test('the fitting is the Program writer\'s: placeFromBuild says the step and the frame, and the build-schema is untouched', () => {
  const data = withFormula(FAILED_FORMULA, 'columns'), before = JSON.stringify(data.buildSchema);
  const placed = placeFromBuild(data.blueprint, data.buildSchema);
  assert.deepEqual([placed.formulaFit, placed.frame.height], [2, 400 + rowHeight]);
  assert.equal(JSON.stringify(data.buildSchema), before);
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
