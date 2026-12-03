import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkBlueprint } from './interact-blueprint-check.js';
import { checkBuilt } from './interact-build-frames.js';
import { placeFromBuild } from './interact-blueprint-build.js';
import { LIMITS_OFF_SOURCE_BYTES, blueprintLimitsOff, blueprintSourceBytes, runtimeLimits } from './interact-blueprint-limits.js';
import { CONTRACT_LIMITS, parseArtifact, sealProgram } from './explain-program/contract.js';
import { LIMITS } from './explain-program/limits.js';
import { loadEngine, runProgram } from './explain-program/runtime.js';
import { FIGURES_PROGRAM_STAMPS } from './explain-program/stamps.js';
import CONFIG from './interact-card.config.json' with { type: 'json' };
import { z } from 'zod';
import { checkForm } from './interact-blueprint-form.js';
import { BUILT_SCHEMA, FORM_LIMITS_OFF } from './interact-blueprint.js';
import { planFromBlueprint } from './interact-blueprint-plan.js';
import { blueprintCardSchema } from './interact-templates/blueprint-schema.js';

// Owner decisions, 2026-12-02: two limits behind INTERACT_BLUEPRINT_LIMITS=off (check 9, and the Program's 16,384 bytes), off on 8879 for testing and unset everywhere else; and the card grows to fit its text.
const fixture = name => JSON.parse(readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), 'utf8'));
const attempt1 = fixture('blueprint-replay-ej_4a2113a.json'), attempt2 = fixture('blueprint-build-ej_8fe11cd.json');
const runDir = new URL('../../../docs/features/interact/benchmarks/build-mvp3/run-2/', import.meta.url);
const savedCard = () => ({ blueprint: JSON.parse(readFileSync(new URL('blueprint.json', runDir), 'utf8')), buildSchema: JSON.parse(readFileSync(new URL('build-schema.json', runDir), 'utf8')) });
const passes = result => `${result.frames.list.filter(entry => entry.ok).length} of ${result.frames.list.length}`;
const utf8 = text => new TextEncoder().encode(text).length;

test('the switch: only "off" turns the limits off; unset, the contract\'s numbers and the runtime\'s own LIMITS object', () => {
  assert.deepEqual([blueprintLimitsOff({ INTERACT_BLUEPRINT_LIMITS: 'off' }), blueprintLimitsOff({}), blueprintLimitsOff(undefined), blueprintLimitsOff({ INTERACT_BLUEPRINT_LIMITS: 'on' })], [true, false, false, false]);
  assert.deepEqual([blueprintSourceBytes(false), blueprintSourceBytes(true)], [CONTRACT_LIMITS.sourceBytes, 65536]);
  assert.equal(runtimeLimits(false), LIMITS, 'the very object every caller used before');
  assert.equal(runtimeLimits(true).sourceBytes, LIMITS_OFF_SOURCE_BYTES);
  assert.equal(CONTRACT_LIMITS.sourceBytes, 16384, 'the contract keeps its number');
});

// ---- limit 1: check 9 --------------------------------------------------------------------------------------------------------------------------------------------------------------------
for (const which of ['first', 'corrected']) {
  test(`limits off, check 9: attempt 1's ${which} Design answer passes Design; check 9's sentence is kept as a note, not a problem. Unset, it fails check 9 as it did`, async () => {
    const answer = JSON.parse(attempt1.answers[which]);
    const off = await checkBlueprint(answer, { seeded: attempt1.settled, limitsOff: true });
    assert.deepEqual([off.ok, off.failed, off.problems], [true, 0, []]);
    assert.deepEqual(off.notes.filter(note => note.check === 9).map(note => note.message), attempt1.recordedProblems[which], 'what check 9 would have said');
    const on = await checkBlueprint(answer, { seeded: attempt1.settled });
    assert.deepEqual([on.ok, on.failed, on.problems.map(problem => problem.message)], [false, 9, attempt1.recordedProblems[which]]);
  });
}

// ---- limit 2: the Program's size ---------------------------------------------------------------------------------------------------------------------------------------------------------
// owner, 2026-12-03: nothing is left out silently, so this card's label that finds no clear spot in any frame now goes back to Build as its one problem (its size and its 9 frames still pass)
test('limits off, size: attempt 2\'s Program (over 16,384 bytes) passes all 9 frames, its one problem the label no frame draws; unset, it fails on its size as it did', async () => {
  const { blueprint, buildSchema } = attempt2;
  const off = await checkBuilt({ blueprint, buildSchema, sourceBytes: blueprintSourceBytes(true) });
  assert.equal(off.bytes > CONTRACT_LIMITS.sourceBytes, true, `${off.bytes} bytes`);
  assert.deepEqual([off.validate.problems, off.undrawn, passes(off)], [['The label `label_root` finds no clear spot beside `root_split_line` in any of the 9 sampled frames; give it another side, or move what is in its way.'], ['label_root'], '9 of 9']);
  const on = await checkBuilt({ blueprint, buildSchema });
  assert.equal(on.validate.problems[0], `The Program is ${on.bytes} bytes; at most 16384.`);
  assert.match(on.frames.firstSentence, /source is missing or over its size limit/);
});

// A real blueprint cannot reach 65,536 bytes (its function is at most 3,000 characters and the writer adds about 12,000), so the ceiling is shown on a source made that big.
test('a Program over 65,536 bytes is still refused: by the runtime, by the seal and on load; Build\'s test refuses above the limit it is given', async () => {
  const source = `export function evaluate({ inputs, time }) { return { frame: sdk.frame([], { width: 640, height: 400 }) }; }\n// ${'x'.repeat(LIMITS_OFF_SOURCE_BYTES)}`;
  assert.equal(utf8(source) > LIMITS_OFF_SOURCE_BYTES, true);
  const engine = await loadEngine();
  const run = runProgram(engine, { source, request: { requestId: '1', inputs: {}, time: 0, seed: 1, state: null } }, runtimeLimits(true));
  assert.deepEqual([run.ok, run.detail], [false, 'source is missing or over its size limit']);
  const bundle = { manifest: { title: 'Too big', summary: 'A test.', description: 'A test.', assumptions: [], inputs: [], readouts: [], capabilities: ['figures'] }, source };
  assert.equal((await sealProgram(bundle, FIGURES_PROGRAM_STAMPS, LIMITS_OFF_SOURCE_BYTES)).ok, false);
  const { blueprint, buildSchema } = attempt2, written = await checkBuilt({ blueprint, buildSchema, sourceBytes: blueprintSourceBytes(true) });
  const tight = await checkBuilt({ blueprint, buildSchema, sourceBytes: written.bytes - 1 });
  assert.equal(tight.validate.problems[0], `The Program is ${written.bytes} bytes; at most ${written.bytes - 1}.`);
});

test('the contract: a bundle over 16,384 bytes seals with the raised limit and is refused without it; the sealed artifact loads only with it (the browser host and the card read it so)', async () => {
  const source = `export function evaluate({ inputs, time }) { return { frame: sdk.frame([], { width: 640, height: 400 }) }; }\n// ${'y'.repeat(20000)}`;
  const bundle = { manifest: { title: 'A big one', summary: 'A test.', description: 'A test.', assumptions: [], inputs: [], readouts: [], capabilities: ['figures'] }, source };
  assert.equal(utf8(source) > CONTRACT_LIMITS.sourceBytes, true);
  const refused = await sealProgram(bundle, FIGURES_PROGRAM_STAMPS);
  assert.equal(refused.ok, false);
  const sealed = await sealProgram(bundle, FIGURES_PROGRAM_STAMPS, LIMITS_OFF_SOURCE_BYTES);
  assert.equal(sealed.ok, true, JSON.stringify(sealed.issue ?? sealed.error));
  assert.equal(parseArtifact(sealed.value).ok, false, 'unset: refused on load');
  assert.equal(parseArtifact(sealed.value, LIMITS_OFF_SOURCE_BYTES).ok, true);
  assert.equal(parseArtifact(sealed.value, CONTRACT_LIMITS.sourceBytes).ok, false, 'the contract\'s own number is the default');
});

// ---- section 3: the card grows to fit its text ---------------------------------------------------------------------------------------------------------------------------------------------
// the saved card build-mvp3/run-2 with four values (its blueprint has four; its Build chose three) and four explanation lines (three always and one case)
function fourAndFour(arrangement) {
  const { blueprint, buildSchema } = savedCard();
  buildSchema.texts.arrangement = arrangement;
  buildSchema.texts.values = [...buildSchema.texts.values, { id: 'angle', label: 'Angle', decimals: 1 }];
  buildSchema.texts.explanation.always = [...buildSchema.texts.explanation.always, 'Period grows with L'];
  return { blueprint, buildSchema };
}
// owner, 2026-12-03: the active case line is one headline row under the pictures (the frame one grid row taller), the always lines stay in the text area, and the formula is not drawn on the card
const ROW = CONFIG.scene.grid.rowHeight;
test('columns: a design with 4 values and 4 explanation lines draws all of them, the frame is taller by what the text area grew and the headline row, and checkBuilt passes 9 of 9', async () => {
  const card = fourAndFour('columns'), placed = placeFromBuild(card.blueprint, card.buildSchema);
  assert.deepEqual([placed.valueBoxes.length, placed.explanation.ys.length, !!placed.answer], [4, 3, true], 'every value, the three always lines, and the case line as the headline');
  const capSlot = (CONFIG.boxes.columns.heights['3'].h - 2 * CONFIG.boxes.valueGap) / 3, grown = 4 * capSlot + 3 * CONFIG.boxes.valueGap - CONFIG.boxes.columns.heights['3'].h;
  assert.deepEqual([placed.textGrow, placed.frame], [Math.round(grown * 100) / 100, { width: 640, height: Math.round((400 + grown + ROW) * 100) / 100 }]);
  assert.deepEqual([placed.stage, placed.panel], [placeFromBuild(savedCard().blueprint, savedCard().buildSchema).stage, placeFromBuild(savedCard().blueprint, savedCard().buildSchema).panel], 'the pictures keep their boxes');
  const result = await checkBuilt(card);
  assert.equal(passes(result), '9 of 9', result.frames.firstSentence ?? '');
  assert.match(result.source, /width: 640, height: 476\.8/);
});

test('rows: the same design draws all four values and all four lines (the case line as the headline, the first always line in the note box, two under the card)', async () => {
  const card = fourAndFour('rows'), placed = placeFromBuild(card.blueprint, card.buildSchema);
  assert.equal(placed.valueBoxes.length, 4);
  assert.equal(placed.explanation.more.ys.length, 2);
  assert.deepEqual([placed.textGrow, placed.frame.height], [2 * CONFIG.text.lineHeight, Math.round((400 + 2 * CONFIG.text.lineHeight + ROW) * 100) / 100]);
  const result = await checkBuilt(card);
  assert.match(result.source, /sdk\.text\('line\.' \+ \(k \+ 1\)/, 'the further lines are drawn');
  assert.match(result.source, /sdk\.math\('answer', [^\n]*boldLine\(answer\)/, 'the headline is drawn, in bold'); // owner, 2026-12-03: the answer line in the card's heading weight
  assert.equal(passes(result), '9 of 9', result.frames.firstSentence ?? '');
});

test('a design whose values and lines fit today keeps its pictures, values and lines; its formula leaves the card and its case line is the headline row (640 x 438.4)', async () => {
  const stored = readFileSync(new URL('program.js', runDir), 'utf8');
  const result = await checkBuilt(savedCard());
  assert.equal(/sdk\.math\('formula'/.test(stored), true, 'the saved Program drew the formula');
  assert.equal(/sdk\.math\('formula/.test(result.source), false, 'the formula is not drawn any more');
  assert.deepEqual([result.placed.textGrow, result.placed.frame], [0, { width: 640, height: 400 + ROW }]);
  assert.equal(passes(result), '9 of 9', result.frames.firstSentence ?? '');
});

// ---- owner, 2026-12-02, later: the math function's limits behind the same switch (8,000 characters, 48 outputs) -------------------------------------------------------------------------------
// Run 3 of the limits-off set (ej_d91206f): the corrected Design answer, refused by check 1 with the function's limits on.
const run3 = fixture('blueprint-design-ej_d91206f.json'), run3Answer = () => JSON.parse(run3.answers.corrected);
const withOutputs = (blueprint, count) => { const outputs = blueprint.math.outputs; while (outputs.length < count) outputs.push({ ...outputs[0], id: `extra${outputs.length}` }); return blueprint; };

test("check 1 with the limits off: run 3's corrected answer (4,031 characters, 29 outputs) passes; unset, check 1 refuses it with the two sentences the live job recorded", async () => {
  const answer = run3Answer();
  assert.deepEqual([answer.math.code.length, answer.math.outputs.length], [4031, 29]);
  assert.deepEqual(checkForm(answer, FORM_LIMITS_OFF), { ok: true, problems: [], value: checkForm(answer, FORM_LIMITS_OFF).value });
  assert.deepEqual(checkForm(answer).problems.map(problem => problem.message), run3.recordedProblems.corrected);
  const unset = await checkBlueprint(answer, { seeded: run3.settled });
  assert.deepEqual([unset.failed, unset.problems.map(problem => problem.message)], [1, run3.recordedProblems.corrected]);
});

test('check 1 with the limits off still refuses a function over 8,000 characters or with more than 48 outputs', () => {
  const long = run3Answer(); long.math.code += `\n// ${'x'.repeat(8001 - 4 - long.math.code.length)}`;
  assert.equal(long.math.code.length, 8001);
  assert.deepEqual(checkForm(long, FORM_LIMITS_OFF).problems.map(problem => problem.message), ['`math.code` is 8001 characters; at most 8000.']);
  const many = withOutputs(run3Answer(), 49);
  assert.deepEqual(checkForm(many, FORM_LIMITS_OFF).problems.map(problem => problem.message), ['`math.outputs` has 49 entries; at most 48.']);
  assert.equal(checkForm(withOutputs(run3Answer(), 48), FORM_LIMITS_OFF).ok, true);
});

test("the card's data: a card designed with the limits off says so and its function's raised limits are admitted; unmarked, the card is admitted exactly as before (same data, same problems)", () => {
  const { blueprint, buildSchema } = attempt2, big = run3Answer();
  const unmarked = planFromBlueprint(blueprint, buildSchema, 'detailed'), marked = planFromBlueprint(blueprint, buildSchema, 'detailed', { limitsOff: true });
  assert.deepEqual(Object.keys(unmarked.scene.data), ['blueprint', 'buildSchema'], 'unset: no new key');
  assert.equal(marked.scene.data.limits, 'off');
  assert.equal(blueprintCardSchema.safeParse(unmarked.scene.data).success, true);
  const withBig = limits => ({ blueprint: { ...blueprint, math: big.math }, buildSchema, ...(limits ? { limits } : {}) });
  assert.equal(blueprintCardSchema.safeParse(withBig('off')).success, true);
  const refused = blueprintCardSchema.safeParse(withBig()), before = z.object({ blueprint: BUILT_SCHEMA, buildSchema: z.record(z.string(), z.unknown()), yRange: z.tuple([z.number(), z.number()]).optional() }).strict().safeParse(withBig());
  assert.deepEqual(refused.error.issues, before.error.issues, "unmarked: the same problems as the card's schema before");
});
