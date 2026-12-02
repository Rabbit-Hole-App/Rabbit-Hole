import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { blueprintDesign } from '../src/interact-blueprint-design.js';
import { InteractModelError } from '../src/interact-model-adapters.js';
import { checkProgramDraft } from '../src/explain-program.js';
import { blueprintProgramBytes } from '../src/interact-build.js';
import { planFromBlueprint } from '../../web/src/interact-blueprint-plan.js';

// Owner, 2026-12-02: INTERACT_BLUEPRINT_LIMITS=off (8879 only, for testing). Check 9 never fails a design (its sentences go to the record's notes, never to the model), and a blueprint
// card's Program is accepted up to 65,536 bytes by the server's validation. Unset, everything is as before. The fixture is attempt 1 of that day, job ej_4a2113a84c504e709e93f64c397fa28c.
const attempt1 = JSON.parse(readFileSync(new URL('../../web/src/__fixtures__/blueprint-replay-ej_4a2113a.json', import.meta.url), 'utf8'));
const job = { id: 'ej_test', prompt: 'how does a decision tree works?', depth: 'detailed', flow: { seed: attempt1.seed } };
const answer = text => ({ output: JSON.parse(text), raw: text, usage: { raw: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 } }, served: { model: 'gemini-4-hydrogen' }, stopReason: 'stop' });
// the job's own Plan answer, then its Design answers in order (a Design call past them fails without an answer)
function provider() {
  const designs = [attempt1.answers.first, attempt1.answers.corrected], seen = { plan: 0, design: [] };
  const interact = async (role, args) => {
    if (role === 'blueprint_quantities') { seen.plan++; return answer(attempt1.quantitiesRaw); }
    seen.design.push(args.input);
    const next = designs.shift();
    if (!next) throw new InteractModelError('http_error', 'no more answers', { sent: true, providerStatus: 500 });
    return answer(next);
  };
  return { interact, seen };
}

test('limits off: attempt 1\'s first Design answer passes Design with no correction; check 9\'s sentence is in the record\'s notes, never in a message to the model', async () => {
  const { interact, seen } = provider();
  const { blueprint, final } = await blueprintDesign(job, { interact, env: { INTERACT_BLUEPRINT_LIMITS: 'off' } });
  assert.deepEqual(blueprint.settled, attempt1.settled, 'the same dice as the live job');
  assert.deepEqual([blueprint.passed, blueprint.limits, seen.design.length, final !== null], [true, 'off', 1, true]);
  assert.deepEqual(blueprint.checks.first.notes.filter(note => note.check === 9).map(note => note.message), attempt1.recordedProblems.first);
  assert.equal(seen.design.some(input => input.includes('layout tall-with-panel')), false);
});

test('unset: the same answers fail check 9 twice, as the live job did', async () => {
  const { interact, seen } = provider();
  const { blueprint } = await blueprintDesign(job, { interact, env: {} });
  assert.deepEqual([blueprint.passed, 'limits' in blueprint, seen.design.length], [false, false, 2]);
  assert.deepEqual([blueprint.checks.first.problems.map(problem => problem.message), blueprint.problems], [attempt1.recordedProblems.first, attempt1.recordedProblems.corrected]);
  assert.match(seen.design[1], /layout tall-with-panel takes one explanation line, not 3/, 'the correction heard check 9');
});

test('the server\'s draft check: a blueprint card\'s Program over 16,384 bytes passes with the raised limit, is refused without it, and over 65,536 bytes is refused with it', () => {
  const draft = size => ({ manifest: { title: 'A big one', summary: 'A test.', description: 'A test.', assumptions: [], inputs: [], readouts: [], capabilities: ['figures'] }, source: `export function evaluate({ inputs, time }) { return { frame: sdk.frame([], { width: 640, height: 400 }) }; }\n// ${'y'.repeat(size)}` });
  assert.ok(checkProgramDraft(draft(20000), { sourceBytes: 65536 }).bundle);
  assert.match(checkProgramDraft(draft(20000)).problems.join(' | '), /the source is over 16384 bytes/);
  assert.match(checkProgramDraft(draft(70000), { sourceBytes: 65536 }).problems.join(' | '), /the source is over 65536 bytes/);
});

// Run 1 of 2026-12-02 with the limits off (ej_a47d5a9b) built a 16,873-byte Program that Build accepted and the server's seal refused: the seal looked for the job's flow, which the build job does not carry.
test("the seal raises the limit for a blueprint card's plan (the stepper-blueprint template) with the switch off, and for nothing else", () => {
  const { blueprint, buildSchema } = JSON.parse(readFileSync(new URL('../../web/src/__fixtures__/blueprint-build-ej_8fe11cd.json', import.meta.url), 'utf8'));
  const plan = planFromBlueprint(blueprint, buildSchema, 'detailed');
  assert.equal(plan.scene.template, 'stepper-blueprint');
  assert.equal(blueprintProgramBytes(plan, { INTERACT_BLUEPRINT_LIMITS: 'off' }), 65536);
  assert.equal(blueprintProgramBytes(plan, {}), undefined, "unset: the contract's limit");
  assert.equal(blueprintProgramBytes({ ...plan, scene: { ...plan.scene, template: 'stepper-pendulum' } }, { INTERACT_BLUEPRINT_LIMITS: 'off' }), undefined, "another template keeps the contract's limit");
});
