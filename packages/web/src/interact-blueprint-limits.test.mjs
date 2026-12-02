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
test('limits off, size: attempt 2\'s Program (over 16,384 bytes) passes Build\'s test and all 9 frames; unset, it fails on its size as it did', async () => {
  const { blueprint, buildSchema } = attempt2;
  const off = await checkBuilt({ blueprint, buildSchema, sourceBytes: blueprintSourceBytes(true) });
  assert.equal(off.bytes > CONTRACT_LIMITS.sourceBytes, true, `${off.bytes} bytes`);
  assert.deepEqual([off.validate.ok, passes(off)], [true, '9 of 9'], JSON.stringify(off.validate.problems));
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
test('columns: a design with 4 values and 4 explanation lines draws all of them, the frame is taller by what the text area grew, and checkBuilt passes 9 of 9', async () => {
  const card = fourAndFour('columns'), placed = placeFromBuild(card.blueprint, card.buildSchema);
  assert.deepEqual([placed.valueBoxes.length, placed.explanation.ys.length], [4, 4], 'every value and every line');
  const capSlot = (CONFIG.boxes.columns.heights['3'].h - 2 * CONFIG.boxes.valueGap) / 3, grown = 4 * capSlot + 3 * CONFIG.boxes.valueGap - CONFIG.boxes.columns.heights['3'].h;
  assert.deepEqual([placed.textGrow, placed.frame], [Math.round(grown * 100) / 100, { width: 640, height: Math.round((400 + grown) * 100) / 100 }]);
  assert.deepEqual([placed.stage, placed.panel], [placeFromBuild(savedCard().blueprint, savedCard().buildSchema).stage, placeFromBuild(savedCard().blueprint, savedCard().buildSchema).panel], 'the pictures keep their boxes');
  const result = await checkBuilt(card);
  assert.equal(passes(result), '9 of 9', result.frames.firstSentence ?? '');
  assert.match(result.source, /width: 640, height: 438\.4/);
});

test('rows: the same design draws all four values and all four lines (the first in the note box, three under the card)', async () => {
  const card = fourAndFour('rows'), placed = placeFromBuild(card.blueprint, card.buildSchema);
  assert.equal(placed.valueBoxes.length, 4);
  assert.equal(placed.explanation.more.ys.length, 3);
  assert.deepEqual([placed.textGrow, placed.frame.height], [3 * CONFIG.text.lineHeight, 400 + 3 * CONFIG.text.lineHeight]);
  const result = await checkBuilt(card);
  assert.match(result.source, /sdk\.text\('line\.' \+ \(k \+ 1\)/, 'the further lines are drawn');
  assert.equal(passes(result), '9 of 9', result.frames.firstSentence ?? '');
});

test('a design whose values and lines fit today is unchanged (the saved card, byte for byte, at 640 x 400)', async () => {
  const stored = readFileSync(new URL('program.js', runDir), 'utf8').replace(/\r\n/g, '\n').replace(/\n$/, '');
  const result = await checkBuilt(savedCard());
  assert.equal(result.source, stored);
  assert.deepEqual([result.placed.textGrow, result.placed.frame], [0, { width: 640, height: 400 }]);
});
