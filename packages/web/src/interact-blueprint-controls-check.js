import { linesAt, outputsOfPart } from './interact-blueprint-build.js';
import { REL_TOLERANCE } from './interact-blueprint-constants.js';

// Compare the evidence actually displayed: part coordinates and sizes, graph
// series, readouts, and the text of the active explanation. Unused outputs and
// the numbers on the control widgets cannot make two effects distinct.
function compareRows(blueprint) {
  const ids = [...new Set([
    ...blueprint.pictures.main.parts.flatMap(outputsOfPart),
    ...(blueprint.pictures.panel?.series ?? []).map(series => series.value),
    ...blueprint.values.map(entry => entry.value),
  ])];
  const same = (a, b) => ids.every(id =>
    Math.abs(a[id] - b[id]) <= REL_TOLERANCE * Math.max(1, Math.abs(a[id]), Math.abs(b[id])))
    && JSON.stringify(linesAt(blueprint, a)) === JSON.stringify(linesAt(blueprint, b));
  return (left, right) => left.length === right.length && left.every((row, k) => same(row, right[k]));
}

const singleChanges = (sampled, id) => sampled.points.filter(setting => setting.changed.length === 1 && setting.changed[0] === id);
const atEnds = values => (values.length < 2 ? values : [values[0], values.at(-1)]);

function otherSettings(blueprint, sampled, excluded) {
  return blueprint.inputs.filter(input => !excluded.includes(input.id))
    .flatMap(input => atEnds(singleChanges(sampled, input.id)).map(setting => setting.inputs));
}

// Try the common ways a slider duplicates a clock: advancing its time by a
// displacement (in seconds or in fractions of the run), or seeking to an
// absolute moment. A single mapping must explain every tested slider position.
async function repeatsPlayback(blueprint, sampled, input, variants, sameRows) {
  const duration = blueprint.time.duration, base = sampled.points[0];
  const timeRate = duration / (input.max - input.min);
  const maps = [
    (value, t) => t + (value - input.default),
    (value, t) => t - (value - input.default),
    (value, t) => t + (value - input.default) * timeRate,
    (value, t) => t - (value - input.default) * timeRate,
    value => value,
    value => (value - input.min) * timeRate,
    value => (input.max - value) * timeRate,
  ];
  // A few of the finer samples catch changes between the regular check times,
  // including the first available picture just after time zero.
  const fine = sampled.fineTimes.flatMap((_, k) => (k % 13 === 1 ? [k] : []));
  const times = [...sampled.checkTimes, ...fine.map(k => sampled.fineTimes[k])];
  const rowsOf = setting => [...setting.check, ...fine.map(k => setting.fine[k])];
  const check = async (inputs, value, map, target) => {
    const shifted = times.map(t => Math.max(0, Math.min(duration, map(value, t))));
    if (shifted.some(t => !Number.isFinite(t))) return false;
    const original = await sampled.runner.run(inputs, shifted);
    return original.ok && !original.problems.length && sameRows(target, original.rows);
  };

  for (const map of maps) {
    let matches = true;
    for (const setting of variants) {
      if (await check(base.inputs, setting.inputs[input.id], map, rowsOf(setting))) continue;
      matches = false;
      break;
    }
    if (!matches) continue;
    // A slider can look like the clock at the defaults while changing the
    // experiment independently at some other setting. Check those too.
    for (const inputs of otherSettings(blueprint, sampled, [input.id])) {
      for (const setting of atEnds(variants)) {
        const value = setting.inputs[input.id];
        const actual = await sampled.runner.run({ ...inputs, [input.id]: value }, times);
        if (actual.ok && !actual.problems.length && await check(inputs, value, map, actual.rows)) continue;
        matches = false;
        break;
      }
      if (!matches) break;
    }
    if (matches) return true;
  }
  return false;
}

// Pair two controls only if the sampled settings match in both directions.
// That keeps a control with an additional outcome, or a graph it independently
// scrubs, even when some of its settings happen to resemble the other control.
async function repeatsControl(blueprint, sampled, previous, input, sameRows) {
  const [a, b] = [previous.id, input.id];
  const over = blueprint.pictures.panel?.x.over;
  if (over === a || over === b) return false;
  const left = singleChanges(sampled, a), unmatched = singleChanges(sampled, b);
  if (!left.length || left.length !== unmatched.length) return false;

  const pairs = [];
  for (const setting of left) {
    const index = unmatched.findIndex(other => sameRows(setting.check, other.check)
      && sameRows(setting.fine, other.fine) && sameRows(setting.graph ?? [], other.graph ?? []));
    if (index < 0) return false;
    pairs.push([setting.inputs[a], unmatched[index].inputs[b]]);
    unmatched.splice(index, 1);
  }

  const [base] = sampled.points;
  const sameAt = async (leftInputs, rightInputs) => {
    const leftTrace = await sampled.runner.run(leftInputs, sampled.checkTimes);
    const rightTrace = await sampled.runner.run(rightInputs, sampled.checkTimes);
    return leftTrace.ok && !leftTrace.problems.length
      && rightTrace.ok && !rightTrace.problems.length && sameRows(leftTrace.rows, rightTrace.rows);
  };
  const first = pairs[0], last = pairs.at(-1);
  if (first !== last && !await sameAt(
    { ...base.inputs, [a]: first[0], [b]: last[1] },
    { ...base.inputs, [a]: last[0], [b]: first[1] },
  )) return false;
  for (const inputs of otherSettings(blueprint, sampled, [a, b])) {
    for (const [x, y] of atEnds(pairs)) {
      if (!await sameAt({ ...inputs, [a]: x }, { ...inputs, [b]: y })) return false;
    }
  }
  return true;
}

export async function checkRedundantControls(blueprint, sampled) {
  const problems = [], evidenceMatches = compareRows(blueprint), earlier = [], [base] = sampled.points;
  for (const input of blueprint.inputs) {
    const variants = singleChanges(sampled, input.id);
    const changesEvidence = variants.some(setting =>
      !evidenceMatches(base.check, setting.check) || !evidenceMatches(base.fine, setting.fine));
    if (!changesEvidence) continue;
    const add = message => problems.push({ code: 'inputs_redundant', path: `inputs.${input.id}`, message });
    if (input.type === 'number' && blueprint.time.mode === 'continuous'
      && await repeatsPlayback(blueprint, sampled, input, variants, evidenceMatches)) {
      add(`\`${input.id}\` repeats the same evidence as playback. Use the slider as the progression in an untimed card or make it change a distinct condition or result.`);
      continue;
    }
    for (const previous of earlier) {
      if (!await repeatsControl(blueprint, sampled, previous, input, evidenceMatches)) continue;
      add(`\`${input.id}\` repeats the same evidence as \`${previous.id}\`. Show what each control changes independently when the other settings stay fixed.`);
      break;
    }
    earlier.push(input);
  }
  return problems;
}
