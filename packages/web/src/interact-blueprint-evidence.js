import { blueprintDuration, defaultsOf, outputsOfPart } from './interact-blueprint-build.js';
import { REL_TOLERANCE } from './interact-blueprint-constants.js';

const equal = (a, b) => typeof a === 'number' && typeof b === 'number'
  ? Math.abs(a - b) <= REL_TOLERANCE * Math.max(1, Math.abs(a), Math.abs(b))
  : a === b;

function settingFits(value, input) {
  if (input.type === 'select') return input.options.some(option => option.value === value);
  if (input.type === 'boolean') return typeof value === 'boolean';
  if (typeof value !== 'number' || value < input.min || value > input.max) return false;
  const tick = (value - input.min) / input.step;
  return Math.abs(Math.round(tick) - tick) < 1e-6;
}

function matches(before, after, expected) {
  if (expected === 'same') return equal(before, after);
  if (equal(before, after)) return false;
  if (expected === 'changes') return true;
  return typeof before === 'number' && typeof after === 'number' && (expected === 'increases' ? after > before : after < before);
}

export function evidenceParts(blueprint, output) {
  return blueprint.pictures.main.parts.filter(part => outputsOfPart(part).includes(output));
}

function visibleOutput(blueprint, output) {
  return blueprint.values.some(value => value.value === output)
    || blueprint.pictures.panel?.series.some(series => series.value === output)
    || blueprint.explanation.cases.some(entry => entry.when === output)
    || evidenceParts(blueprint, output).length > 0;
}

// Evaluate the two settings a learner is meant to compare, with all other inputs held at defaults.
export async function checkLearningEvidence(blueprint, runner, {
  required = false, duration = blueprintDuration(blueprint),
} = {}) {
  const comparisons = [], problems = [], evidence = blueprint.lesson.evidence;
  const bad = (path, message) => problems.push({ code: 'learning_evidence', path, message });
  if (!evidence) {
    if (required) bad('lesson.evidence', 'Give a comparison the learner can perform for each control and for Play if the lesson has playback.');
    return { comparisons, problems };
  }
  const defaults = defaultsOf(blueprint);
  const controls = new Map(blueprint.inputs.map(input => [input.id, input]));
  if (controls.has('time')) bad('inputs', 'Use another id for the input named time. The evidence uses time for playback.');
  if (duration > 0) controls.set('time', null);
  for (const control of controls.keys()) {
    if (!evidence.some(item => item.control === control)) {
      bad('lesson.evidence', `Show what a learner can observe by changing ${control}.`);
    }
  }
  for (const [index, item] of evidence.entries()) {
    const { control, from, to, time = 0, output, expect } = item;
    const path = `lesson.evidence[${index}]`;
    const input = controls.get(control), playback = control === 'time';
    if (!controls.has(control) || !blueprint.math.outputs.some(entry => entry.id === output) || !visibleOutput(blueprint, output)) {
      bad(path, `Choose a declared control and an output shown in the scene. The learner cannot observe ${output} through ${control} here.`);
      continue;
    }
    const validPair = playback
      ? item.time === undefined && typeof from === 'number' && typeof to === 'number' && from >= 0 && to > from && to <= duration && expect !== 'same'
      : time <= duration && from !== to && input && settingFits(from, input) && settingFits(to, input);
    if (!validPair) {
      bad(path, `Compare two reachable settings of ${control}${playback ? ' in playback order with a visible change' : ' at the same available moment'}.`);
      continue;
    }
    const cases = [from, to].map(value => ({
      inputs: playback ? defaults : { ...defaults, [control]: value },
      time: playback ? value : time,
    }));
    const states = await Promise.all(cases.map(state => runner.run(state.inputs, [state.time])));
    const values = states.map(result => result.rows[0]?.[output]);
    if (states.some(result => !result.ok || result.problems.length) || values.some(value => value === undefined)) {
      bad(path, `Compute ${output} successfully for both settings of ${control}.`);
    } else if (!matches(values[0], values[1], expect)) {
      bad(path, `${output} reads ${values[0]} and ${values[1]} at the proposed settings of ${control}. Choose a comparison that demonstrates the expected result (${expect}).`);
    } else {
      comparisons.push({ control, output, expect, from, to, values, cases });
    }
  }
  return { comparisons, problems };
}

// Check the same output after placement. A changed value must survive rounding, clipping and dropped decoration.
export function showsLearningEvidence(comparison, blueprint, buildSchema, frames) {
  const { output, expect } = comparison;
  const pair = read => frames.map(read);
  const readObject = (frame, id) => frame?.objects.find(object => object.id === id);
  const enough = ([first, second]) => first !== undefined && second !== undefined && ((first === second) === (expect === 'same'));

  const valueIndex = buildSchema.texts.values.findIndex(value => value.id === output);
  if (valueIndex >= 0 && enough(pair(frame => readObject(frame, `value.${valueIndex}`)?.text))) return true;

  const seriesIndex = blueprint.pictures.panel?.series.findIndex(series => series.value === output) ?? -1;
  if (seriesIndex >= 0 && enough(pair(frame => {
    const marker = readObject(frame, `dot.${seriesIndex}`);
    return marker ? Math.round(marker.y) : undefined;
  }))) return true;

  for (const part of evidenceParts(blueprint, output)) {
    if (enough(pair(frame => {
      const object = readObject(frame, `part.${part.id}`);
      return object ? JSON.stringify(object, (_, value) => typeof value === 'number' ? Math.round(value) : value) : undefined;
    }))) return true;
  }

  const caseText = buildSchema.texts.explanation.cases.find(entry => entry.when === output)?.text;
  if (caseText) {
    const shown = pair(frame => frame?.objects.some(object => (
      (object.id === 'note' || object.id.startsWith('line.')) && object.text?.endsWith(caseText)
    )));
    if (shown.includes(true) && enough(shown)) return true;
  }
  return false;
}
