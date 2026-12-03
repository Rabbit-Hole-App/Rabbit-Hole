import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkBuilt } from '../../web/src/interact-build-frames.js';
import { checkBlueprint } from '../../web/src/interact-blueprint-check.js';
import { planFromBlueprint } from '../../web/src/interact-blueprint-plan.js';
import { planHash } from '../../web/src/interact-plan.js';
import { buildTemplate } from '../src/interact-template.js';
import { buildCard } from '../src/interact-blueprint-build-call.js';
import { designCapabilities } from '../src/interact-design.js';

const modes = [
  { name: 'Explore', adjustable: true, timed: false },
  { name: 'Animate', adjustable: false, timed: true },
  { name: 'Combined', adjustable: true, timed: true },
];
function design(adjustable, timed) {
  return {
    version: 1,
    relationship: { statement: 'A stronger push moves the cart farther over the same interval.', formula: null, assumptions: ['The track is level.'] },
    quantities: [
      { id: 'push', label: 'Push', role: adjustable ? 'control' : 'fixed', unit: '', meaning: 'Strength of the push.' },
      { id: 'distance', label: 'Distance', role: 'result', unit: 'm', meaning: 'Distance the object has moved.' },
    ],
    things: [{ id: 'cart', label: 'Cart' }],
    inputs: adjustable ? [{ id: 'push', type: 'number', label: 'Push', min: 1, max: 3, step: 0.5, default: 2, unit: '' }] : [],
    time: timed ? { mode: 'continuous', label: 'Time', duration: 6, unit: 's' } : { mode: 'none' },
    math: {
      code: `function compute(inputs, t) {
        const power = ${adjustable ? 'inputs.push' : '2'};
        const elapsed = ${timed ? 't' : '2'};
        return { distance: power * elapsed, power, difference: power * elapsed, fixedPush: power };
      }`,
      outputs: ['distance', 'power', 'difference', 'fixedPush'].map(id => ({ id, kind: 'number', unit: '', meaning: id })),
    },
    pictures: { main: { type: 'parts', unit: 'm', parts: [
      { type: 'line', id: 'track', from: [0, -1], to: [20, -1] },
      { type: 'dot', id: 'cart', at: ['distance', 0], size: 'large', of: 'cart' },
    ] }, panel: null },
    values: [{ value: 'distance', label: 'Distance', unit: 'm', decimals: 1, of: 'cart' }, { value: 'power', label: 'Push', of: 'cart' }],
    explanation: { always: ['Compare how far the cart moves.'], cases: [] },
    layout: { pictureCount: 'one', runs: 'left-to-right', panelRole: 'none' },
    claims: [{ type: 'equal', value: 'distance', to: 'difference' }, { type: 'equal', value: 'power', to: 'fixedPush' }],
    lesson: {
      title: 'What changes how far a cart rolls?',
      description: 'The dot shows the cart and marks how far it has moved along the track. Compare two settings to see how the distance depends on the push.',
      instructions: adjustable ? 'Compare the distance for Push 1 and Push 3.' : 'Scrub from the start to 3 seconds to compare the distance.',
      goal: 'See how far the cart moves.',
      evidence: [
        ...(adjustable ? [{ control: 'push', from: 1, to: 3, ...(timed ? { time: 2 } : {}), output: 'distance', expect: 'increases' }] : []),
        ...(timed ? [{ control: 'time', from: 0, to: 3, output: 'distance', expect: 'increases' }] : []),
      ],
    },
  };
}
const placement = {
  version: 1,
  layout: 'wide',
  pictures: { main: { type: 'parts', mapping: { pxPerUnit: 18, originPx: [45, 169] }, fixedParts: [], labels: [], arrows: [], dropped: [] }, panel: null },
  texts: { arrangement: 'rows', values: [{ id: 'distance', label: 'Distance', decimals: 1 }, { id: 'power', label: 'Push' }],
    formula: null, explanation: { always: ['Compare how far the cart moves.'], cases: [] } },
  time: {},
  changes: [],
};
const env = { EXPLAIN_PROGRAM_ENABLED: 'true', INTERACT_BUILD_KIND: 'template', INTERACT_SCENE_PLAN_ENABLED: 'true', INTERACT_BLUEPRINT_LIMITS: 'off', INTERACT_INPUTS_V2: 'on', INTERACT_SEEK: 'on' };

for (const { name, adjustable, timed } of modes) {
  test(`${name} survives checks, placement, sealing and composition with only its own controls`, async () => {
    const blueprint = design(adjustable, timed), build = { ...placement, time: timed ? { duration: 5 } : {} };
    const checked = await checkBlueprint(blueprint, { requireLearningEvidence: true, limitsOff: true });
    assert.equal(checked.ok, true, JSON.stringify(checked.problems));
    assert.equal(checked.measured.learningEvidence.length, Number(adjustable) + Number(timed));
    const frames = await checkBuilt({ blueprint, buildSchema: build, sourceBytes: 65536 });
    assert.equal(frames.frames.ok, true, JSON.stringify(frames.validate.problems) + ' ' + frames.frames.firstSentence);
    const plan = planFromBlueprint(blueprint, build, 'balanced', { limitsOff: true });
    assert.deepEqual(plan.controls.map(c => c.type), [...(timed ? ['playback', 'scrubber'] : []), ...(adjustable ? ['number', 'reset'] : [])]);
    const capabilities = await designCapabilities(env, { evidence: [] });
    plan.scene.runtime.catalogueHash = capabilities.catalogueHash;
    const compiled = await buildTemplate({ plan, planHash: await planHash(plan), capabilities }, { env, capabilities });
    assert.ok(compiled.composition, JSON.stringify(compiled.problems));
    assert.equal(compiled.composition.main.timeline !== null, timed);
    assert.deepEqual(Object.keys(compiled.composition.main.inputDefaults), adjustable ? ['push'] : []);
    assert.equal(compiled.artifacts.main.program.manifest.duration, timed ? 5 : undefined);
  });
}

test('rejects comparisons that cannot be performed or seen', async () => {
  const unobservable = design(true, false);
  unobservable.lesson.evidence[0].output = 'difference';
  assert.match((await checkBlueprint(unobservable, { limitsOff: true })).problems[0].message, /cannot observe/);
  const falseDirection = design(true, false);
  falseDirection.lesson.evidence[0].expect = 'decreases';
  assert.match((await checkBlueprint(falseDirection, { limitsOff: true })).problems[0].message, /demonstrates the expected result/);
  const invalidTick = design(true, false);
  invalidTick.lesson.evidence[0].from = 1.2;
  assert.match((await checkBlueprint(invalidTick, { limitsOff: true })).problems[0].message, /reachable settings/);
  const missing = design(true, true);
  missing.lesson.evidence.pop();
  assert.match((await checkBlueprint(missing, { limitsOff: true })).problems[0].message, /changing time/);
  const dropped = structuredClone(placement);
  dropped.pictures.main.dropped.push({ id: 'cart', why: 'Removes the evidence for this test.' });
  dropped.texts.values.shift();
  const result = await checkBuilt({ blueprint: design(true, false), buildSchema: dropped, sourceBytes: 65536 });
  assert.match(result.validate.problems.join(' '), /distance visibly readable/);
});

test('uses the existing Build call to assess the question and the learner comparison', async () => {
  const blueprint = design(true, false);
  const question = 'Show me how the strength of a push changes the distance travelled.';
  const job = { id: 'quality-test', prompt: question, depth: 'balanced' };
  const capabilities = await designCapabilities(env, { evidence: [] });
  let asked = 0;
  const assessment = { verdict: 'revise_design', reason: 'The visible outcome must answer the question.' };
  const ctx = { env, capabilities, interact: async (role, request) => {
    asked++;
    assert.equal(role, 'blueprint_build');
    assert.ok(request.schema.required.includes('teachingReview'));
    assert.ok(request.input.includes(question));
    assert.ok(request.input.includes('increases'));
    const output = { ...placement, teachingReview: assessment };
    return { output, raw: JSON.stringify(output) };
  } };
  const result = await buildCard(job, ctx, blueprint, { learningGoal: blueprint.lesson.goal });
  assert.equal(asked, 1);
  assert.match(result.stop, /visible outcome/);
  assert.equal(result.record.first.raw.includes('revise_design'), true);
});
