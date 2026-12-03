import assert from 'node:assert/strict';
import test from 'node:test';
import { parseManifest, sealProgram } from './contract.js';
import { inputChanges } from './program-card.js';
import { pointerControl, pointerSetting } from './pointer-controls.js';
import { loadEngine, runProgram } from './runtime.js';
import { FIGURES_PROGRAM_STAMPS } from './stamps.js';
import { runtimeLimits } from '../interact-blueprint-limits.js';
import { BLUEPRINT_CARDS } from '../interact-blueprint-cards.js';
import { checkBlueprint } from '../interact-blueprint-check.js';
import { planFromBlueprint } from '../interact-blueprint-plan.js';
import { controlDeclarations, timelineBrief } from '../interact-composition.js';
import { generateProgram } from '../interact-templates/generate.js';

const authoredCard = () => structuredClone(BLUEPRINT_CARDS['b41-pendulum-2']);
const programFor = ({ blueprint, buildSchema }) => {
  const plan = planFromBlueprint(blueprint, buildSchema, 'balanced', { limitsOff: true });
  return generateProgram(plan, { controlBindings: controlDeclarations(plan).declarations, timeline: timelineBrief(plan) });
};
const asNumber = (id, min, max, step, initial = min) => ({ type: 'number', id, label: id, min, max, step, default: initial });

test('only declared objects and the graph interior respond; sliders round from their minimum and clamp at both ends', () => {
  const dot = { id: 'part.cursor', x: { input: 'width', at: [20, 120] }, y: { input: 'height', at: [160, 60] } };
  const plot = { over: 'height', area: [200, 40, 500, 300], range: [0.2, 1.2] };
  const controls = { dots: [dot], plot };
  assert.equal(pointerControl(controls, 'part.cursor', { x: 40, y: 140 }), dot);
  assert.equal(pointerControl(controls, 'part.different', { x: 40, y: 140 }), null);
  assert.equal(pointerControl(controls, null, { x: 199, y: 290 }), null);
  assert.equal(pointerControl(controls, null, { x: 350, y: 30 }), null);
  assert.equal(pointerControl(controls, null, { x: 350, y: 190 }), plot);
  const inputs = [asNumber('width', 2, 9, 1), asNumber('height', 0.2, 1.2, 0.2)];
  assert.deepEqual(pointerSetting(dot, { x: 49, y: 121 }, inputs), { values: { width: 4, height: 0.6 } });
  assert.deepEqual(pointerSetting(dot, { x: -10, y: 0 }, inputs), { values: { width: 2, height: 1.2 } });
  assert.deepEqual(pointerSetting(plot, { x: 326, y: 190 }, inputs), { values: { height: 0.6 } });
  assert.deepEqual(pointerSetting({ ...plot, over: 'time', range: [0, 10] }, { x: 275, y: 190 }, inputs), { time: 2.5 });
});

test('a drag commits the two sliders together with a single revision and keeps unrelated values and time', () => {
  const manifest = { inputs: [asNumber('width', 0, 10, 1), asNumber('height', 0, 10, 1), asNumber('offset', 0, 10, 1)] };
  const block = { inputs: { width: 2, height: 5, offset: 3 }, inputRevision: 6 };
  const composition = { main: { onInputChange: 'recompute_still' } };
  const next = inputChanges(block, manifest, { width: 3, height: 7 }, composition, 1.25);
  assert.deepEqual(next, { block: { inputs: { width: 3, height: 7, offset: 3 }, inputRevision: 7 }, time: 1.25, playing: false });
  assert.equal(inputChanges(next.block, manifest, { width: 3, height: 7 }, composition, 1.25), null);
});

test('a generated Blueprint seals both bindings and its evaluated dot follows the same slider coordinates', async () => {
  const card = authoredCard();
  assert.equal(programFor(card).manifest.pointerControls, undefined, 'a previous card has no pointer bindings');
  const { blueprint } = card;
  const dot = blueprint.pictures.main.parts.find(part => part.id === 'test_bob');
  dot.drag = { x: { input: 'm', from: -1.8, to: -1.2 }, y: { input: 'L', from: -0.8, to: -2 } };
  blueprint.math.code = blueprint.math.code
    .replace('var bob_x = -1.0 + L * Math.sin(thetaRad)', 'var bob_x = -1.8 + (m - 0.5) * 0.6 / 4.5')
    .replace('var bob_y = -L * Math.cos(thetaRad)', 'var bob_y = -0.8 - (L - 0.5) * 0.6');
  blueprint.pictures.panel.x.interactive = true;
  const sourceLimit = runtimeLimits(true).sourceBytes, built = programFor(card);
  const sealed = await sealProgram(built, FIGURES_PROGRAM_STAMPS, sourceLimit);
  assert.equal(sealed.ok, true, sealed.issue);
  const manifest = sealed.value.manifest, controls = manifest.pointerControls;
  const hit = controls.dots[0];
  assert.equal(hit.id, 'part.test_bob');
  const point = { x: hit.x.at[0], y: hit.y.at[1] };
  const { values } = pointerSetting(hit, point, manifest.inputs);
  assert.deepEqual(values, { m: 0.5, L: 2.5 });
  const inputs = { ...Object.fromEntries(manifest.inputs.map(input => [input.id, input.default])), ...values };
  const engine = await loadEngine();
  const out = runProgram(engine, { source: built.source, sdkVersion: FIGURES_PROGRAM_STAMPS.sdkVersion,
    request: { requestId: '1', inputs, time: 1, seed: 0, state: null } }, runtimeLimits(true));
  assert.equal(out.ok, true, out.detail);
  const drawn = out.value.frame.objects.find(object => object.id === hit.id);
  assert.ok(Math.abs(drawn.x - point.x) < 0.01);
  assert.ok(Math.abs(drawn.y - point.y) < 0.01);
  const [left, top, right, bottom] = controls.plot.area;
  const middle = { x: (left + right) / 2, y: (top + bottom) / 2 };
  const [start, end] = controls.plot.range;
  assert.deepEqual(pointerSetting(pointerControl(controls, 'diagram', middle), middle, inputs), { time: (start + end) / 2 });

  const refused = structuredClone(built.manifest);
  refused.pointerControls.dots[0].x.input = 'missing';
  assert.equal(parseManifest(refused).ok, false);
});

test('the blueprint checker rejects a dot whose drag axis also depends on time or another input', async () => {
  const { blueprint } = authoredCard();
  const dot = blueprint.pictures.main.parts.find(part => part.id === 'test_bob');
  dot.drag = { x: { input: 'L', from: -0.5, to: 1.5 } };
  const result = await checkBlueprint(blueprint, { limitsOff: true });
  assert.ok(result.problems.some(problem => problem.path.endsWith('.drag.x') && problem.message.includes('linearly')), JSON.stringify(result.problems));
});
