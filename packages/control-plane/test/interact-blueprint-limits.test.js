import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { blueprintDesign } from '../src/interact-blueprint-design.js';
import { InteractModelError } from '../src/interact-model-adapters.js';
import { checkProgramDraft } from '../src/explain-program.js';
import { blueprintProgramBytes, validateBuildOutput } from '../src/interact-build.js';
import { interactFixtures } from '../../web/src/interact-plan-fixtures.js';
import { planHash } from '../../web/src/interact-plan.js';
import { planFromBlueprint } from '../../web/src/interact-blueprint-plan.js';
import { FORM_LIMITS_OFF, providerSchema } from '../../web/src/interact-blueprint.js';
import { blueprintPrompt } from '../src/agents/interactive-blueprint/index.js';
import { BLUEPRINT_DESIGN_TOKENS_LIMITS_OFF, callInteractRole, interactAdapters, interactJobProfile, interactProfileFor, interactProfileHash, interactReservation, resolveInteractProfile, roleBoundMicros } from '../src/interact-models.js';

// Owner, 2026-12-02: INTERACT_BLUEPRINT_LIMITS=off (8879 only, for testing). Check 9 never fails a design (its sentences go to the record's notes, never to the model), and a blueprint
// card's Program is accepted up to 65,536 bytes by the server's validation. Unset, everything is as before. The fixture is attempt 1 of that day, job ej_4a2113a84c504e709e93f64c397fa28c.
const attempt1 = JSON.parse(readFileSync(new URL('../../web/src/__fixtures__/blueprint-replay-ej_4a2113a.json', import.meta.url), 'utf8'));
const job = { id: 'ej_test', prompt: 'how does a decision tree works?', depth: 'detailed', flow: {} };
const answer = text => ({ output: JSON.parse(text), raw: text, usage: { raw: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 } }, served: { model: 'gemini-4-hydrogen' }, stopReason: 'stop' });
// Replay the same selected parameters through the live ranking form so these tests still isolate the limits switch.
function planAnswer(replay) {
  const plan = JSON.parse(replay.quantitiesRaw);
  const selected = new Set(replay.settled.quantities.filter(entry => entry.role === 'control').map(entry => entry.id));
  return answer(JSON.stringify({
    ...plan,
    learningGoal: 'Explain how changing an input alters the split and the branch selected by the example.',
    playbackReason: 'Follow the example through each decision in the order the tree makes them.',
    controlCandidates: plan.quantities.filter(entry => entry.role === 'control').map(({ id, label }) => ({
      id, priority: selected.has(id) ? 'required' : 'optional', reason: `Vary ${label} and compare its effect on the decision.`,
    })),
  }));
}
// The job's own Design answers with checked comparisons for the current form.
const designAnswer = raw => {
  const design = JSON.parse(raw);
  design.lesson.evidence = [
    { control: 'x2', from: 0, to: 10, time: 4, output: 'pred_prob', expect: 'increases' },
    { control: 'time', from: 0, to: 4, output: 'q_y', expect: 'decreases' },
  ];
  return answer(JSON.stringify(design));
};
function provider() {
  const designs = [attempt1.answers.first, attempt1.answers.corrected], seen = { plan: 0, design: [] };
  const interact = async (role, args) => {
    if (role === 'blueprint_quantities') { seen.plan++; return planAnswer(attempt1); }
    seen.design.push(args.input);
    const next = designs.shift();
    if (!next) throw new InteractModelError('http_error', 'no more answers', { sent: true, providerStatus: 500 });
    return designAnswer(next);
  };
  return { interact, seen };
}

test('limits off: attempt 1\'s first Design answer passes Design with no correction; check 9\'s sentence is in the record\'s notes, never in a message to the model', async () => {
  const { interact, seen } = provider();
  const { blueprint, final } = await blueprintDesign(job, { interact, env: { INTERACT_BLUEPRINT_LIMITS: 'off' } });
  assert.deepEqual(blueprint.settled, attempt1.settled, 'the same selected controls as the recorded job');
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

// ---- Owner, 2026-12-02, later: Design's output allowance and the function's limits behind the same switch; Design's thinking effort behind INTERACT_BLUEPRINT_DESIGN_EFFORT ----
// Runs 2 and 3 of the limits-off set were cut off at 48,000 tokens (thinking and answer together); run 3's correction wrote a function of 4,031 characters with 29 outputs.
const ON = { INTERACT_SCENE_PLAN_ENABLED: 'true', GEMINI_API_KEY: 'g-test' };
const hydrogen = { id: 'c1', model: 'gemini-4-hydrogen', choices: [{ index: 0, message: { role: 'assistant', content: '{}' }, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 } };
// one Plan, one Design and one Build request through the job's own profile and the real adapter, to a fake fetch -> what each request carried, by role
async function requestsWith(extra) {
  const env = { ...ON, ...extra }, bodies = {};
  const fetch = async (url, init) => { const body = JSON.parse(init.body); bodies[body.messages[1].content] = { max_tokens: body.max_tokens, reasoning_effort: body.reasoning_effort }; return Response.json(hydrogen); };
  const ctx = { env, profile: interactProfileFor(env), adapters: interactAdapters({ env, fetch }), admit: async () => {}, settle: async () => {} };
  for (const role of ['blueprint_quantities', 'blueprint_design', 'blueprint_build']) await callInteractRole(ctx, role, { system: 's', schema: { type: 'object', properties: {} }, input: role });
  return bodies;
}

test("the requests: limits off raises the Design request's allowance to 65,536 (the model's largest for one synchronous call); Plan and Build carry 48,000; unset, all three carry 48,000 at high", async () => {
  const at = (design, effort = 'high') => ({ blueprint_quantities: { max_tokens: 48000, reasoning_effort: 'high' }, blueprint_design: { max_tokens: design, reasoning_effort: effort }, blueprint_build: { max_tokens: 48000, reasoning_effort: 'high' } });
  assert.deepEqual(await requestsWith({}), at(48000));
  assert.deepEqual(await requestsWith({ INTERACT_BLUEPRINT_LIMITS: 'off' }), at(65536));
  assert.equal(BLUEPRINT_DESIGN_TOKENS_LIMITS_OFF, 65536);
  // the effort: medium on the Design request only; a misspelling is refused, never silently high
  assert.deepEqual(await requestsWith({ INTERACT_BLUEPRINT_DESIGN_EFFORT: 'medium' }), at(48000, 'medium'));
  assert.deepEqual(await requestsWith({ INTERACT_BLUEPRINT_LIMITS: 'off', INTERACT_BLUEPRINT_DESIGN_EFFORT: 'medium' }), at(65536, 'medium'));
  assert.throws(() => interactProfileFor({ INTERACT_BLUEPRINT_DESIGN_EFFORT: 'med' }), { code: 'invalid_profile' });
});

test("the reservation follows the allowance (the Design call's bound and the blueprint preparation reservation); the job's profile resolves again to the hash pinned on it", async () => {
  const unset = interactProfileFor({}), env = { INTERACT_BLUEPRINT_LIMITS: 'off', INTERACT_BLUEPRINT_DESIGN_EFFORT: 'medium' }, off = interactProfileFor(env);
  assert.equal(await interactProfileHash(unset), await interactProfileHash(resolveInteractProfile('opus-baseline')), "unset: the registry's profile, unchanged");
  assert.deepEqual([roleBoundMicros(unset.roles.blueprint_design), interactReservation(unset, 'blueprint').preparationMicros], [480000, 2880000]);
  assert.deepEqual([roleBoundMicros(off.roles.blueprint_design), interactReservation(off, 'blueprint').preparationMicros], [611520, 3143040]); // 80,000 bytes at $1.50 and 65,536 tokens at $7.50 a million; two Design calls
  assert.equal(await interactProfileHash(interactJobProfile('opus-baseline', env)), await interactProfileHash(off));
  assert.notEqual(await interactProfileHash(interactJobProfile('opus-baseline', {})), await interactProfileHash(off), 'a setting changed mid-job stops it (profile_changed)');
});

test('the record: every call says the effort it ran with; the record names the Design effort when it is not high', async () => {
  const { blueprint } = await blueprintDesign(job, { interact: provider().interact, env: { INTERACT_BLUEPRINT_LIMITS: 'off', INTERACT_BLUEPRINT_DESIGN_EFFORT: 'medium' } });
  assert.deepEqual([blueprint.effort, blueprint.designEffort, blueprint.calls.map(call => [call.kind, call.effort])], ['high', 'medium', [['quantities', 'high'], ['blueprint', 'medium']]]);
  const unset = (await blueprintDesign(job, { interact: provider().interact, env: {} })).blueprint;
  assert.deepEqual(['designEffort' in unset, unset.calls.map(call => call.effort)], [false, ['high', 'high', 'high']]);
});

const run3 = JSON.parse(readFileSync(new URL('../../web/src/__fixtures__/blueprint-design-ej_d91206f.json', import.meta.url), 'utf8'));
// The copy sent drops item counts (withoutBounds, as since MVP 1), so the model reads the characters in both the prompt and the schema, and the outputs' count in neither; check 1 holds both.
test("the prompt and the form's provider schema state the numbers check 1 holds: 8,000 characters and 48 outputs with the limits off, 3,000 and 24 unset", () => {
  assert.match(blueprintPrompt('detailed'), /the source of one JavaScript function, at most 3000 characters/);
  assert.match(blueprintPrompt('detailed', FORM_LIMITS_OFF), /the source of one JavaScript function, at most 8000 characters/);
  assert.equal(blueprintPrompt('detailed', FORM_LIMITS_OFF).replace('at most 8000 characters', 'at most 3000 characters'), blueprintPrompt('detailed'), 'nothing else differs');
  const math = limits => providerSchema(limits).properties.math.properties;
  assert.deepEqual([math().code.maxLength, math().outputs.maxItems, math(FORM_LIMITS_OFF).code.maxLength, math(FORM_LIMITS_OFF).outputs.maxItems], [3000, 24, 8000, 48]);
});

test("the seal: a card whose data says it was designed with the limits off is refused by a server without the switch, and not by one with it", async () => {
  const { blueprint, buildSchema } = JSON.parse(readFileSync(new URL('../../web/src/__fixtures__/blueprint-build-ej_8fe11cd.json', import.meta.url), 'utf8'));
  const { capabilities } = await interactFixtures(), plan = planFromBlueprint(blueprint, buildSchema, 'detailed', { limitsOff: true });
  plan.scene.runtime.catalogueHash = capabilities.catalogueHash;
  const sealWith = async env => (await validateBuildOutput({ plan, capabilities, planHash: await planHash(plan) }, { main: { kind: 'program', program: {} }, supporting: [] }, { env })).details.map(detail => detail.message);
  assert.deepEqual(await sealWith({}), ['panel "main" was designed with INTERACT_BLUEPRINT_LIMITS=off, which this server does not set']);
  assert.equal((await sealWith({ INTERACT_BLUEPRINT_LIMITS: 'off' })).some(message => message.includes('INTERACT_BLUEPRINT_LIMITS')), false);
});

// Run 3's answer passing check 1 with the limits off is in the web test (interact-blueprint-limits.test.mjs): its whole checker run takes over a minute (all nine checks pass).
test("Design's requests carry the raised numbers with the limits off; unset, check 1 refuses run 3's corrected answer (4,031 characters, 29 outputs) as the live job did, and its correction heard both sentences", async () => {
  const { interact, seen } = provider();
  await blueprintDesign(job, { interact: async (role, args) => { if (role === 'blueprint_design') seen.system = args.system, seen.schema = args.schema; return interact(role, args); }, env: { INTERACT_BLUEPRINT_LIMITS: 'off' } });
  assert.match(seen.system, /at most 8000 characters/);
  assert.equal(seen.schema.properties.math.properties.code.maxLength, 8000);
  const asked = [], run3Answers = async role => (role === 'blueprint_quantities' ? planAnswer(run3) : (asked.push(role), answer(run3.answers.corrected)));
  const unset = (await blueprintDesign(job, { interact: async (role, args) => { asked.input = args.input; return run3Answers(role); }, env: {} })).blueprint;
  assert.deepEqual([unset.checks.first.failed, unset.checks.first.problems.map(problem => problem.message), asked.length], [1, run3.recordedProblems.corrected, 2]);
  assert.match(asked.input, /`math.code` is 4031 characters; at most 3000\./);
});
