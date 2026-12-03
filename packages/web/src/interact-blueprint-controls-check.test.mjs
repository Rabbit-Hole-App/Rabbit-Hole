import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkBlueprint } from './interact-blueprint-check.js';

const examples = JSON.parse(readFileSync(new URL('../../../docs/features/interact/interactive-blueprint-examples.json', import.meta.url), 'utf8'));
const gravity = "const g = inputs.planet === 'mars' ? 3.71 : 9.81;";
const redundancy = result => result.problems.filter(problem => problem.code === 'inputs_redundant');

function withThirdSlider(control, code) {
  const blueprint = structuredClone(examples.throw);
  blueprint.quantities.find(quantity => quantity.id === 'planet').role = 'fixed';
  blueprint.quantities.push({ id: control.id, role: 'control', meaning: control.label, label: control.label, unit: control.unit });
  blueprint.inputs[2] = { type: 'number', ...control };
  blueprint.math.code = blueprint.math.code.replace(gravity, code + '\n  const g = 9.81;');
  return blueprint;
}

const timeOffset = { id: 'offset', label: 'Time offset', unit: 's', min: 0, max: 8, default: 0, step: 0.1 };

test('a time-offset slider that only advances the flight clock is refused', async () => {
  const result = await checkBlueprint(withThirdSlider(timeOffset, 't += inputs.offset;'), { limitsOff: true });
  assert.equal(result.ok, false);
  assert.equal(result.failed, 5);
  assert.deepEqual(redundancy(result).map(({ path, check }) => [path, check]), [['inputs.offset', 5]]);
  assert.match(redundancy(result)[0].message, /repeats the same evidence as playback/);
});

test('a progress slider that seeks to the playback states is refused', async () => {
  const control = { ...timeOffset, label: 'Progress', unit: '%', max: 100, step: 1 };
  const result = await checkBlueprint(withThirdSlider(control, 'if (inputs.offset !== 0) t = inputs.offset / 100 * 8;'), { limitsOff: true });
  assert.deepEqual(redundancy(result).map(problem => problem.path), ['inputs.offset']);
});

test('a control that looks like a clock at the defaults can have different evidence at another setting', async () => {
  const blueprint = withThirdSlider(timeOffset, 't += inputs.offset;');
  blueprint.math.code = blueprint.math.code.replace('range: across * flightTime,', 'range: across * flightTime + (inputs.speed > 12 ? inputs.offset : 0),');
  const result = await checkBlueprint(blueprint, { limitsOff: true });
  assert.equal(result.ok, true, JSON.stringify(result.problems));
});

test('two sliders for the same launch speed are refused', async () => {
  const extra = { id: 'extra', label: 'Second speed', unit: 'm/s', min: 6, max: 14, default: 10, step: 0.5 };
  const blueprint = withThirdSlider(extra, 'const speed = inputs.speed + inputs.extra - 10;');
  blueprint.math.code = blueprint.math.code.replace('const across = inputs.speed * Math.cos(tilt), up = inputs.speed * Math.sin(tilt);', 'const across = speed * Math.cos(tilt), up = speed * Math.sin(tilt);');
  const result = await checkBlueprint(blueprint, { limitsOff: true });
  assert.deepEqual(redundancy(result).map(problem => problem.path), ['inputs.extra']);
  assert.match(redundancy(result)[0].message, /repeats the same evidence as `speed`/);
});

test('the original launch speed and angle have distinct effects', async () => {
  const result = await checkBlueprint(structuredClone(examples.throw), { limitsOff: true });
  assert.equal(result.ok, true, JSON.stringify(result.problems));
});
