// The blueprint checker (Brief 38 spec section 5): code only, no model. checkBlueprint(value) -> { ok, problems, notes, measured, failed }. Each problem is { code, path, message, check }; the message is one sentence
// that names the field and that the model can act on, built from the blueprint's own ids and numbers (no subject word lives here). At most 12 problems are returned. The checks run in order and a later group runs
// only when the earlier ones pass. The model's function runs only in the pinned QuickJS engine (interact-blueprint-run.js). Texts that go into an /explain spec are counted by /explain's own parser
// (the interactive diagram parser shares its text limits); a picture's room is measured with the diagram renderer and figureOptions, and the card's own texts with the layout module (arrangeText).
import { checkForm } from './interact-blueprint-form.js';
import { FORM_LIMITS_OFF, LIMITS } from './interact-blueprint.js';
import { checkLearningEvidence } from './interact-blueprint-evidence.js';
import { blueprintRunner } from './interact-blueprint-run.js';
import { checkRedundantControls } from './interact-blueprint-controls-check.js';
import {
  FRAME_MS, MAX_PROBLEMS, MIN_MOVE_PX, REL_TOLERANCE, SAMPLE_POSITIONS, SAMPLE_TIMES, SELECT_BUTTON_PAD_PX, SELECT_GAP_PX, SELECT_ROW_PX, STAGE_MIN_HEIGHT, TURN_LIMIT, WINDOW_PAD_PX, WINDOW_TIMES, GRAPH_SAMPLES, KEPT_SAMPLES, PROGRAM_GRAPH_SAMPLES,
} from './interact-blueprint-constants.js';
import { curveOf, defaultsOf, fitWindow, linesAt, outputsOfPart, pointsOf, reachOf, resolve, rolesOf, settingsGrid, specOf, timesOf, turnsOf, valueText, yRangeOf } from './interact-blueprint-build.js';
import { landmarkCurve, landmarkGrid, landmarkSpec, plotTurns } from './interact-plot-samples.js';
import { place } from './interact-templates/blueprint.js';
import { DRAWN_TEXT_SIZES, LayoutError, figureOptions, layoutById, pickLayout } from './interact-layout.js';
import { renderInteractiveDiagram } from './tutor-diagrams/TutorDiagram.js';
import { parseInteractiveDiagram } from './tutor-diagrams/spec.js';
import { textWidth } from './tutor-diagrams/primitives.js';

const code = text => `\`${text}\``;
const num = value => (Number.isInteger(value) ? String(value) : String(Math.round(value * 1000) / 1000));
const near = (a, b) => Math.abs(a - b) <= REL_TOLERANCE * Math.max(1, Math.abs(a), Math.abs(b));
const grid = (a, b, n) => Array.from({ length: n }, (_, k) => a + (b - a) * k / (n - 1));
const describe = (setting, time) => (time === null || time === undefined ? setting.name : `${setting.name}, t = ${num(time)}`);

// ---- check 2: names ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------
export function checkNames(blueprint, seeded = null) {
  const out = [], bad = (path, message) => out.push({ code: 'names', path, message });
  const dups = (ids, path, group) => ids.forEach((id, k) => { if (ids.indexOf(id) !== k) bad(path(k), `${code(path(k))} repeats ${code(id)}; an id is unique among ${group}.`); });
  dups(blueprint.quantities.map(entry => entry.id), k => `quantities[${k}].id`, 'the quantities');
  dups(blueprint.things.map(entry => entry.id), k => `things[${k}].id`, 'the things');
  const controlsAndOutputs = [...blueprint.inputs.map((entry, k) => [entry.id, `inputs[${k}].id`]), ...blueprint.math.outputs.map((entry, k) => [entry.id, `math.outputs[${k}].id`])];
  controlsAndOutputs.forEach(([id, path], k) => { if (controlsAndOutputs.findIndex(([other]) => other === id) !== k) bad(path, `${code(path)} repeats ${code(id)}; an id is unique among the controls and the outputs together.`); });
  dups(blueprint.pictures.main.parts.map(entry => entry.id), k => `pictures.main.parts[${k}].id`, 'the parts');
  const outputs = new Map(blueprint.math.outputs.map(entry => [entry.id, entry.kind])), inputs = new Map(blueprint.inputs.map(entry => [entry.id, entry])), things = new Set(blueprint.things.map(entry => entry.id));
  const number = (id, path) => { if (!outputs.has(id)) bad(path, `${code(path)} names ${code(id)}, which is not a declared output.`); else if (outputs.get(id) !== 'number') bad(path, `${code(path)} names ${code(id)}, a ${outputs.get(id)} output; a number output is needed here.`); };
  const thing = (id, path) => { if (!things.has(id)) bad(path, `${code(path)} names ${code(id)}, which is not one of the things.`); };
  const coordinate = (entry, path) => { if (typeof entry === 'string') number(entry, path); };
  blueprint.pictures.main.parts.forEach((part, k) => {
    const base = `pictures.main.parts[${k}]`;
    for (const key of ['from', 'to', 'at']) if (part[key] && part.type !== 'rect') part[key].forEach((entry, i) => (part.type === 'trace' ? number(entry, `${base}.${key}[${i}]`) : coordinate(entry, `${base}.${key}[${i}]`)));
    if (part.type === 'dot' && !['small', 'medium', 'large'].includes(part.size)) number(part.size, `${base}.size`);
    if (part.drag) {
      const axes = Object.entries(part.drag);
      if (!axes.length) bad(`${base}.drag`, 'A draggable dot needs an x or y binding.');
      if (axes.length === 2 && part.drag.x.input === part.drag.y.input) bad(`${base}.drag`, 'The x and y axes of a draggable dot need different number inputs.');
      for (const [axis, binding] of axes) {
        const path = `${base}.drag.${axis}`;
        if (inputs.get(binding.input)?.type !== 'number') bad(path, `${code(binding.input)} must name a number input.`);
        if (binding.from === binding.to) bad(path, 'A drag axis needs two distinct coordinate endpoints.');
        if (typeof part.at[axis === 'x' ? 0 : 1] !== 'string') bad(path, 'A draggable coordinate has to be a number output.');
      }
    }
    if (part.of !== undefined) thing(part.of, `${base}.of`);
    // brief 43: a label names the part it is near; that part exists and is not a label (a stored label that still has `at` names none)
    if (part.type === 'label' && part.near !== undefined) {
      const target = blueprint.pictures.main.parts.find(other => other.id === part.near);
      if (!target) bad(`${base}.near`, `${code(`${base}.near`)} names ${code(part.near)}, which is not a part of the picture.`);
      else if (target.type === 'label') bad(`${base}.near`, `${code(`${base}.near`)} names ${code(part.near)}, a label; a label is near a part that is not a label.`);
    }
  });
  const timed = blueprint.time.mode === 'continuous';
  if (!timed && !blueprint.inputs.length) bad('inputs', 'An exploration without playback needs at least one control.');
  if (!timed && blueprint.pictures.main.parts.some(part => part.type === 'trace')) {
    bad('pictures.main.parts', 'A time trace needs playback. Use a plot over a numeric control for a still exploration.');
  }
  const panel = blueprint.pictures.panel;
  if (panel) {
    const over = panel.x.over;
    if (!timed && over === 'time') bad('pictures.panel.x.over', 'A time-free exploration must plot over one of its numeric controls.');
    if (over !== 'time' && inputs.get(over)?.type !== 'number') bad('pictures.panel.x.over', `${code('pictures.panel.x.over')} is ${code(over)}; it must be "time" or the id of a number control.`);
    panel.series.forEach((series, k) => { number(series.value, `pictures.panel.series[${k}].value`); thing(series.of, `pictures.panel.series[${k}].of`); });
  }
  blueprint.values.forEach((entry, k) => { number(entry.value, `values[${k}].value`); thing(entry.of, `values[${k}].of`); });
  blueprint.explanation.cases.forEach((entry, k) => { if (!outputs.has(entry.when)) bad(`explanation.cases[${k}].when`, `${code(`explanation.cases[${k}].when`)} names ${code(entry.when)}, which is not a declared output.`); else if (outputs.get(entry.when) !== 'flag') bad(`explanation.cases[${k}].when`, `${code(`explanation.cases[${k}].when`)} names ${code(entry.when)}, a ${outputs.get(entry.when)} output; a flag output is needed here.`); });
  let namesAnInput = false;
  blueprint.claims.forEach((claim, k) => {
    const base = `claims[${k}]`, control = (id, key, numberOnly) => {
      namesAnInput = true;
      if (!inputs.has(id)) bad(`${base}.${key}`, `${code(`${base}.${key}`)} names ${code(id)}, which is not a control.`);
      else if (numberOnly && inputs.get(id).type !== 'number') bad(`${base}.${key}`, `${code(`${base}.${key}`)} names ${code(id)}, a ${inputs.get(id).type} control; a claim that a value rises or falls needs a number control.`);
    };
    number(claim.value, `${base}.value`);
    if (claim.type === 'unchanged') control(claim.when, 'when', false);
    if (claim.type === 'increases' || claim.type === 'decreases') control(claim.with, 'with', true);
    if (claim.type === 'equal') number(claim.to, `${base}.to`);
    (claim.at ?? []).forEach((held, i) => {
      const input = inputs.get(held.input), path = `${base}.at[${i}]`;
      if (!input) bad(`${path}.input`, `${code(`${path}.input`)} names ${code(held.input)}, which is not a control.`);
      else if (input.type === 'number' && typeof held.value !== 'number') bad(`${path}.value`, `${code(`${path}.value`)} must be a number for the number control ${code(held.input)}.`);
      else if (input.type === 'number' && (held.value < input.min || held.value > input.max)) bad(`${path}.value`, `${code(`${path}.value`)} is ${num(held.value)}, outside the range ${num(input.min)} to ${num(input.max)} of ${code(held.input)}.`);
      else if (input.type === 'select' && !input.options.some(option => option.value === held.value)) bad(`${path}.value`, `${code(`${path}.value`)} is not one of the options of ${code(held.input)}.`);
      else if (input.type === 'boolean' && typeof held.value !== 'boolean') bad(`${path}.value`, `${code(`${path}.value`)} must be true or false for the switch ${code(held.input)}.`);
    });
  });
  if (!namesAnInput && blueprint.inputs.length && !blueprint.lesson.evidence) bad('claims', `${code('claims')}: at least one claim must name a control (unchanged "when", increases or decreases "with").`);
  blueprint.inputs.forEach((input, k) => {
    const base = `inputs[${k}]`;
    if (input.type === 'number') {
      if (!(input.min < input.max)) bad(base, `${code(base)}: the minimum ${num(input.min)} must be below the maximum ${num(input.max)}.`);
      else if (input.default < input.min || input.default > input.max) bad(`${base}.default`, `${code(`${base}.default`)} is ${num(input.default)}, outside the range ${num(input.min)} to ${num(input.max)}.`);
    }
    if (input.type === 'select') {
      const values = input.options.map(option => option.value);
      values.forEach((value, i) => { if (values.indexOf(value) !== i) bad(`${base}.options[${i}].value`, `${code(`${base}.options[${i}].value`)} repeats ${code(value)}; option values are unique.`); });
      if (!values.includes(input.default)) bad(`${base}.default`, `${code(`${base}.default`)} is ${code(input.default)}, which is not one of the options.`);
      const row = input.options.reduce((sum, option) => sum + textWidth(option.label, DRAWN_TEXT_SIZES.value) + SELECT_BUTTON_PAD_PX, 0) + SELECT_GAP_PX * (input.options.length - 1);
      if (row > SELECT_ROW_PX) bad(`${base}.options`, `${code(`${base}.options`)}: the option labels need about ${Math.round(row)} px in one row; a row has ${SELECT_ROW_PX} px. Shorten the labels or use fewer options.`);
    }
  });
  blueprint.quantities.forEach((quantity, k) => {
    const path = `quantities[${k}]`, isInput = inputs.has(quantity.id), isOutput = outputs.has(quantity.id);
    if (quantity.role === 'control' && !isInput) bad(`${path}.id`, `${code(`${path}.id`)} is a control quantity (${code(quantity.id)}) but no control has that id.`);
    if (quantity.role === 'result' && !isOutput) bad(`${path}.id`, `${code(`${path}.id`)} is a result quantity (${code(quantity.id)}) but no output of the math function has that id.`);
    if (quantity.role === 'fixed' && (isInput || isOutput)) bad(`${path}.id`, `${code(`${path}.id`)} is a fixed quantity (${code(quantity.id)}) but ${isInput ? 'a control' : 'an output'} has that id; a fixed quantity is held as a constant inside the function.`);
  });
  blueprint.inputs.forEach((input, k) => { if (!blueprint.quantities.some(quantity => quantity.id === input.id && quantity.role === 'control')) bad(`inputs[${k}].id`, `${code(`inputs[${k}].id`)} (${code(input.id)}) has no control quantity of that id; every control is a quantity with the role "control".`); });
  if ((blueprint.pictures.panel !== null) !== (blueprint.layout.pictureCount === 'two')) bad('layout.pictureCount', `${code('layout.pictureCount')} is "${blueprint.layout.pictureCount}" but ${blueprint.pictures.panel === null ? 'there is no panel' : 'there is a panel'}; it is "two" exactly when there is a panel.`);
  if (seeded) {
    if (JSON.stringify(blueprint.relationship) !== JSON.stringify(seeded.relationship)) bad('relationship', `${code('relationship')} is not the one you were given; use it exactly as given.`);
    if (JSON.stringify(blueprint.quantities) !== JSON.stringify(seeded.quantities)) bad('quantities', `${code('quantities')} are not the ones you were given; use them exactly as given, with their roles.`);
  }
  return out;
}

// ---- sampling: the function run over the grid (check 3) ---------------------------------------------------------------------------------------------------------------------------------
export async function sample(blueprint) {
  const runner = blueprintRunner(blueprint), settings = settingsGrid(blueprint), problems = [], seen = new Set();
  const checkTimes = timesOf(blueprint, SAMPLE_TIMES), fineTimes = timesOf(blueprint, WINDOW_TIMES), graphTimes = blueprint.pictures.panel?.x.over === 'time' ? timesOf(blueprint, GRAPH_SAMPLES) : [], all = [...checkTimes, ...fineTimes, ...graphTimes];
  const points = [], add = (key, message, path = 'math.code') => { if (!seen.has(key)) { seen.add(key); problems.push({ code: 'function', path, message }); } };
  for (const setting of settings) {
    const run = await runner.run(setting.inputs, all);
    if (run.error) { add(`engine:${run.error.code}`, run.error.code === 'runtime_limit' ? `${code('compute')} runs longer than ${FRAME_MS} ms for one call at ${describe(setting, 0)}; make it cheaper.` : `${code('compute')} does not load or run: ${run.error.detail}.`); break; }
    if (run.thrown) { add(`thrown:${run.thrown}`, `${code('compute')} throws at ${describe(setting, run.at)}: ${run.thrown}.`); break; }
    for (const problem of run.problems) add(`${problem.why}:${problem.id}`, problem.why === 'missing' ? `${code('compute')} returns no ${code(problem.id)} at ${describe(setting, problem.at)}.` : problem.why === 'not_finite' ? `${code(problem.id)} is not a finite number (it is ${problem.got}) at ${describe(setting, problem.at)}.` : `${code(problem.id)} is declared a flag but is ${problem.got} at ${describe(setting, problem.at)}; a flag is true or false.`);
    points.push({ ...setting, ms: run.ms, check: run.rows.slice(0, checkTimes.length), fine: run.rows.slice(checkTimes.length, checkTimes.length + fineTimes.length), graph: run.rows.slice(checkTimes.length + fineTimes.length) });
  }
  if (!problems.length) {
    const again = await runner.run(settings[0].inputs, checkTimes);
    if (JSON.stringify(again.rows) !== JSON.stringify(points[0].check)) add('deterministic', `${code('compute')} gives different outputs for the same inputs and time; it must be deterministic (no Math.random, no state kept between calls).`);
  }
  return { problems, points, runner, checkTimes, fineTimes };
}

// ---- checks 4 to 6: the parts -----------------------------------------------------------------------------------------------------------------------------------------------------------------
function checkParts(blueprint, sampled) {
  const out = [], bad = (check, path, message) => out.push({ code: check, path, message }), parts = blueprint.pictures.main.parts, base = sampled.points[0], first = base.check[0];
  // a part moves when its position at ANY checked time differs from its position at the first (the first and last alone read a motion that comes back to its start, one full loop, as no motion; job ej_318bdf4291f94c7a8a9cb1109471e36f)
  const moved = parts.some(part => pointsOf(part).some(point => { const a = resolve(point, first); return base.check.some(row => { const b = resolve(point, row); return !near(a[0], b[0]) || !near(a[1], b[1]); }); }));
  if (blueprint.time.mode === 'continuous' && !moved && !blueprint.lesson.evidence) return [{ code: 'moves', path: 'pictures.main', message: 'No part moves during the run at the default settings; make something move over time (a dot, a line end, an arrow).' }];
  // every control matters: it changes a part, a graph line or a shown value
  const used = new Set([...parts.flatMap(outputsOfPart), ...(blueprint.pictures.panel?.series.map(series => series.value) ?? []), ...blueprint.values.map(entry => entry.value)]);
  for (const input of blueprint.inputs) {
    if (blueprint.pictures.panel?.x.over === input.id) continue;
    const changed = sampled.points.filter(setting => setting.changed.length === 1 && setting.changed[0] === input.id);
    const matters = changed.some(setting => setting.check.some((row, k) => {
      if ([...used].some(id => !near(row[id], base.check[k][id]))) return true;
      return Boolean(blueprint.lesson.evidence) && JSON.stringify(linesAt(blueprint, row)) !== JSON.stringify(linesAt(blueprint, base.check[k]));
    }));
    if (!matters) bad('inputs_matter', `inputs.${input.id}`, `${code(input.id)} changes nothing the learner can see: no part, graph line or shown value depends on it.`);
  }
  if (out.length) return out;
  // drawable
  const rows = sampled.points.flatMap(setting => [...setting.check, ...setting.fine]), reach = reachOf(blueprint, rows);
  parts.forEach((part, k) => {
    for (const [axis, binding] of Object.entries(part.drag ?? {})) {
      const input = blueprint.inputs.find(input => input.id === binding.input);
      const output = part.at[axis === 'x' ? 0 : 1];
      const mismatch = sampled.points.some(setting => {
        const fraction = (setting.inputs[input.id] - input.min) / (input.max - input.min);
        const expected = binding.from + (binding.to - binding.from) * fraction;
        return [...setting.check, ...setting.fine].some(row => Math.abs(row[output] - expected) > REL_TOLERANCE * Math.abs(binding.to - binding.from));
      });
      if (mismatch) bad('parts_drawable', `pictures.main.parts[${k}].drag.${axis}`,
        `${code(output)} must follow only ${code(input.id)}, increasing or decreasing linearly from ${num(binding.from)} to ${num(binding.to)}.`);
    }
  });
  parts.forEach((part, k) => { if (part.type === 'dot' && !['small', 'medium', 'large'].includes(part.size)) { const values = rows.map(row => row[part.size]), low = Math.min(...values), high = Math.max(...values); if (low < -REL_TOLERANCE || high > 1 + REL_TOLERANCE) bad('parts_drawable', `pictures.main.parts[${k}].size`, `${code(`pictures.main.parts[${k}].size`)} names ${code(part.size)}, which must stay between 0 and 1; it reaches ${num(low)} to ${num(high)}.`); } });
  let box = null;
  try { box = layoutById(pickLayout(blueprint.layout, { hasPanel: blueprint.pictures.panel !== null })).slots.stage.box; } catch { /* check 9 reports a layout the module does not take */ }
  if (box) {
    const window = fitWindow(reach, box, WINDOW_PAD_PX);
    if (!window) return [...out, { code: 'parts_drawable', path: 'pictures.main', message: 'The parts reach a single point at every setting and time, so there is nothing to draw at a scale; spread the parts out.' }];
    let best = { px: 0, id: null };
    parts.forEach(part => pointsOf(part).forEach(point => {
      const at = rows.map(row => resolve(point, row)), spanX = Math.max(...at.map(p => p[0])) - Math.min(...at.map(p => p[0])), spanY = Math.max(...at.map(p => p[1])) - Math.min(...at.map(p => p[1])), px = Math.hypot(spanX, spanY) * window.s;
      if (px > best.px) best = { px, id: part.id };
    }));
    if (blueprint.time.mode === 'continuous' && moved && best.px < MIN_MOVE_PX) bad('parts_drawable', 'pictures.main', `The parts move ${Math.round(best.px)} px at the scale needed to show all of them (${num(window.s)} px per unit); bring the parts closer together or make the motion larger. The part that moves most is ${code(best.id)}.`);
  }
  return out;
}

// ---- check 7: a kind picture is drawable ------------------------------------------------------------------------------------------------------------------------------------------------------
function graphLandmarks(landmarks, [min, max]) {
  const problems = [], seen = new Set();
  const bad = (path, message) => problems.push({ code: 'graph', path: 'pictures.panel.x.landmarks' + path, message });
  for (const [i, mark] of landmarks.entries()) {
    if (seen.has(mark.x)) bad('[' + i + ']', 'Graph landmarks need distinct x positions.');
    seen.add(mark.x);
    if (mark.x < min || mark.x > max || (mark.kind === 'gap' && (mark.x === min || mark.x === max))) {
      bad('[' + i + ']', 'A graph landmark must be in the axis range; a gap must be strictly inside it.');
    }
  }
  if (landmarks.filter(mark => mark.kind === 'gap').length > 4) bad('', 'Use at most four gaps in one graph.');
  return problems;
}

export async function sampleGraph(blueprint, sampled) {
  const panel = blueprint.pictures.panel;
  if (!panel) return { out: [], plot: null };
  const over = panel.x.over, input = blueprint.inputs.find(entry => entry.id === over);
  const xRange = over === 'time' ? [0, blueprint.time.duration ?? 0] : [input.min, input.max];
  const landmarks = panel.x.landmarks;
  let anchored = null;
  if (landmarks) {
    const out = graphLandmarks(landmarks, xRange);
    if (out.length) return { out, plot: null };
    try { anchored = landmarkGrid(xRange, PROGRAM_GRAPH_SAMPLES, landmarks); }
    catch (error) { return { out: [{ code: 'graph', path: 'pictures.panel.x.landmarks', message: error.message }], plot: null }; }
  }
  const xs = anchored?.xs ?? grid(...xRange, GRAPH_SAMPLES), values = panel.series.map(series => series.value);
  const curves = []; // { setting, time, ys: [per series] }
  const recordRun = (run, setting, time) => {
    if (run.ok && !run.problems.length && run.rows.length === xs.length) {
      curves.push({ setting, time, ys: values.map(id => run.rows.map(row => row[id])) });
      return null;
    }
    const detail = run.error?.detail ?? run.thrown ?? run.problems[0]?.id ?? 'incomplete samples';
    return { out: [{ code: 'graph', path: 'pictures.panel', message: 'The graph could not be sampled at ' + describe(setting, time) + '. Check compute for ' + detail + '.' }], plot: null };
  };
  for (const setting of sampled.points) {
    if (over === 'time') {
      const run = anchored ? await sampled.runner.run(setting.inputs, xs) : { ok: true, problems: [], rows: setting.graph };
      const failure = recordRun(run, setting, null);
      if (failure) return failure;
    } else for (const time of sampled.checkTimes) {
      const failure = recordRun(await sampled.runner.sweep(setting.inputs, over, xs, time), setting, time);
      if (failure) return failure;
    }
  }
  const yRange = yRangeOf(curves.flatMap(entry => entry.ys.flat()));
  const plot = { title: panel.title, over, x: { label: panel.x.label, unit: panel.x.unit }, xRange: anchored ? xRange : [xs[0], xs.at(-1)],
    y: { label: panel.y.label, unit: panel.y.unit }, yRange, series: anchored ? panel.series : rolesOf(blueprint).series };
  return { out: [], plot, curves, xs, yRange, values, ...(anchored ? { anchored } : {}) };
}

export function sampledPlotSpec(graph, entry) {
  const { anchored, plot, xs } = graph;
  if (!anchored) return specOf(plot, entry.ys.map(ys => curveOf(xs, ys, plot.yRange, KEPT_SAMPLES)));
  const curves = entry.ys.map(ys => landmarkCurve(anchored, ys, plot.yRange, KEPT_SAMPLES));
  return landmarkSpec(plot, curves, specOf);
}

function checkGraph(blueprint, graph) {
  const out = [], bad = (path, message) => out.push({ code: 'graph', path, message });
  if (!graph.plot) return graph.out;
  const panel = blueprint.pictures.panel, { curves, anchored } = graph, turnCount = new Map();
  panel.series.forEach((series, k) => {
    const defaults = curves.filter(entry => entry.setting.name === 'the defaults'), flat = defaults.every(entry => Math.max(...entry.ys[k]) - Math.min(...entry.ys[k]) <= REL_TOLERANCE * Math.max(1, Math.abs(entry.ys[k][0])));
    if (flat) bad(`pictures.panel.series[${k}]`, `${code(`pictures.panel.series[${k}]`)} (${code(series.value)}) is a flat line at the default settings; draw a quantity that changes.`);
    for (const entry of curves) {
      const turns = plotTurns(entry.ys[k], anchored?.breaks ?? [], turnsOf);
      if (turns > (turnCount.get(series.value)?.turns ?? -1)) turnCount.set(series.value, { turns, at: entry });
    }
  });
  for (const [id, { turns, at }] of turnCount) if (turns > TURN_LIMIT) bad('pictures.panel', `${code(id)} turns ${turns} times ${panel.x.over === 'time' ? `in ${num(blueprint.time.duration)} s` : `across the range of ${code(panel.x.over)}`} at ${describe(at.setting, at.time)}; at most ${TURN_LIMIT} can be drawn. ${panel.x.over === 'time' ? 'Shorten the run.' : 'Narrow the range.'}`);
  if (out.length) return out;
  for (const entry of curves) {
    const spec = sampledPlotSpec(graph, entry);
    try { parseInteractiveDiagram(spec); } catch (error) {
      let message = String(error.message);
      try { const issues = JSON.parse(message); message = issues.map(issue => `${issue.path.slice(1).join('.')}: ${issue.message}`).slice(0, 2).join('; '); } catch { /* not JSON */ }
      return [{ code: 'graph', path: 'pictures.panel', message: `The graph is refused by the diagram parser at ${describe(entry.setting, entry.time)}: ${message}.` }];
    }
  }
  return out;
}

// ---- check 8: the claims hold --------------------------------------------------------------------------------------------------------------------------------------------------------------------
async function checkClaims(blueprint, sampled) {
  const out = [], defaults = defaultsOf(blueprint), times = sampled.checkTimes, positions = input => (input.type === 'number' ? grid(input.min, input.max, SAMPLE_POSITIONS).map(v => Math.round(v * 1e9) / 1e9) : input.type === 'select' ? input.options.map(option => option.value) : [false, true]);
  const held = claim => ({ ...defaults, ...Object.fromEntries((claim.at ?? []).map(entry => [entry.input, entry.value])) });
  for (const [k, claim] of blueprint.claims.entries()) {
    const label = `Claim ${k + 1}`;
    if (claim.type === 'equal') {
      const run = await sampled.runner.run(held(claim), times);
      const miss = run.rows.findIndex(row => !near(row[claim.value], row[claim.to]));
      if (miss >= 0) out.push({ code: 'claims', path: `claims[${k}]`, message: `${label} fails: ${code(claim.value)} is not equal to ${code(claim.to)}${claim.at ? ` at ${claim.at.map(entry => `${entry.input} = ${entry.value}`).join(', ')}` : ' at the defaults'} (${num(run.rows[miss][claim.value])} against ${num(run.rows[miss][claim.to])} at t = ${num(times[miss])}).` });
      continue;
    }
    const id = claim.type === 'unchanged' ? claim.when : claim.with, input = blueprint.inputs.find(entry => entry.id === id), values = positions(input), columns = [];
    for (const value of values) { const run = await sampled.runner.run({ ...held(claim), [id]: value }, times); columns.push(run.rows.map(row => row[claim.value])); }
    for (let t = 0; t < times.length; t++) {
      const series = columns.map(column => column[t]);
      if (claim.type === 'unchanged') { const lo = Math.min(...series), hi = Math.max(...series); if (!near(lo, hi)) { out.push({ code: 'claims', path: `claims[${k}]`, message: `${label} fails: ${code(claim.value)} is not unchanged when ${code(id)} goes from ${num(values[0])} to ${num(values.at(-1))} (${num(lo)} to ${num(hi)}${times[t] ? ` at t = ${num(times[t])}` : ''}).` }); break; } }
      else {
        // level stretches are allowed (owner, 2026-12-08): the value never moves the wrong way and moves the right way at least once across the control's range
        const up = claim.type === 'increases', moves = series.slice(1).map((v, i) => ({ at: i + 1, v, was: series[i] })).filter(step => !near(step.v, step.was));
        const wrong = moves.find(step => (up ? step.v < step.was : step.v > step.was)), anywhere = moves.some(step => (up ? step.v > step.was : step.v < step.was));
        if (wrong) { out.push({ code: 'claims', path: `claims[${k}]`, message: `${label} fails: ${code(claim.value)} ${up ? 'drops' : 'rises'} as ${code(id)} rises from ${num(values[wrong.at - 1])} to ${num(values[wrong.at])} (${num(wrong.was)} to ${num(wrong.v)}${times[t] ? ` at t = ${num(times[t])}` : ''}); a claim that it ${up ? 'increases' : 'decreases'} allows level stretches but never a move the other way.` }); break; }
        if (!anywhere) { out.push({ code: 'claims', path: `claims[${k}]`, message: `${label} fails: ${code(claim.value)} does not ${up ? 'rise' : 'fall'} anywhere as ${code(id)} goes from ${num(values[0])} to ${num(values.at(-1))} (${num(series[0])} to ${num(series.at(-1))}${times[t] ? ` at t = ${num(times[t])}` : ''}).` }); break; }
      }
    }
  }
  return out;
}

// ---- checks 9 and 10: the layout and the Program --------------------------------------------------------------------------------------------------------------------------------------------
function layoutProblem(error) { return { code: 'layout', path: Array.isArray(error.path) ? error.path.join('.') : String(error.path ?? 'layout'), message: `The layout refuses the scene (${error.code}): ${error.message}.` }; }
function measure(blueprint, sampled, graph) {
  const rows = sampled.points.flatMap(setting => [...setting.check, ...setting.fine]), reach = reachOf(blueprint, rows);
  const valueTexts = blueprint.values.map(entry => { const texts = [...new Set(rows.map(row => valueText(entry, row[entry.value])))]; return texts.sort((a, b) => textWidth(b, DRAWN_TEXT_SIZES.value) - textWidth(a, DRAWN_TEXT_SIZES.value))[0]; });
  const variants = [...new Set(rows.map(row => JSON.stringify(linesAt(blueprint, row))))].map(text => JSON.parse(text));
  return { reach, yRange: graph.plot ? graph.plot.yRange : null, valueTexts, variants, plot: null };
}
function renderPlot(blueprint, graph, height, figureParts = { legend: 'always' }) {
  const answers = { ...blueprint.layout, figureParts }, figure = figureOptions(answers, height ? { height } : undefined), { box } = figure.options;
  const entries = [graph.curves.find(entry => entry.setting.name === 'the defaults'), graph.curves.at(-1), graph.curves.at(-2)].filter(Boolean);
  const rendered = entries.map(entry => renderInteractiveDiagram(sampledPlotSpec(graph, entry), box.width, figure.options));
  const [first] = rendered, min = { width: Math.max(...rendered.map(r => r.min.width)), height: Math.max(...rendered.map(r => r.min.height)) };
  const result = { geometry: { min, plotArea: first.geometry.plotArea, x: { min: first.geometry.x.min, max: first.geometry.x.max }, y: { min: first.geometry.y.min, max: first.geometry.y.max } }, box };
  // brief 44: a graph that is too tall for its box by no more than its title's height is asked of the renderer again with parts.title false; if that fits, the graph is drawn without its title (figureParts is carried in the measured data for Build)
  const title = first.min.parts?.find(entry => entry.axis === 'height' && entry.part === 'title');
  if (!title || min.height <= box.height || min.height - box.height > title.px) return result;
  const again = renderPlot({ ...blueprint, layout: { ...blueprint.layout } }, graph, height, { legend: 'always', title: false });
  return again.geometry.min.height <= box.height ? { ...again, figureParts: { title: false } } : result;
}
function checkLayout(blueprint, sampled, graph) {
  const measured = measure(blueprint, sampled, graph);
  try {
    pickLayout(blueprint.layout, { hasPanel: blueprint.pictures.panel !== null });
    if (graph.plot) {
      const sized = renderPlot(blueprint, graph, undefined);
      measured.plot = { geometry: sized.geometry };
      const first = place({ blueprint, measured }), final = renderPlot(blueprint, graph, first.figure.h);
      measured.plot = { geometry: final.geometry, ...(final.figureParts ? { figureParts: final.figureParts } : {}) };
    }
    place({ blueprint, measured });
  } catch (error) { if (error instanceof LayoutError || error.name === 'LayoutError') return { problems: [layoutProblem(error)], measured }; throw error; }
  return { problems: [], measured };
}

// ---- the whole checker ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
// light: the form, the names, the function run over the grid, and the claims only (MVP 1 as cut by the owner, 2026-11-19): no moves, controls-matter, parts, graph, layout or Program checks and no measured facts.
// legacyLabels (offline only, brief 43): a stored blueprint whose label still has `at` (brief 41's) is checked as it is; its labels are placed around that point. The form check sees each such label with a stand-in `near`.
// The design checks are 1 to 9 (brief 46): check 10, building the Program and testing its frames, is Build's and runs on the build-schema (interact-build-frames.js).
const withStandIn = value => { const copy = structuredClone(value), first = copy.pictures?.main?.parts?.find(part => part.type !== 'label'); for (const part of copy.pictures?.main?.parts ?? []) if (part.type === 'label' && part.at && first) { delete part.at; part.near = first.id; } return copy; };
const withAtBack = (parsed, original) => { for (const part of parsed.pictures.main.parts) { const was = original.pictures.main.parts.find(other => other.id === part.id); if (part.type === 'label' && was?.at) { part.at = was.at; delete part.near; } } return parsed; };
export async function checkBlueprint(value, { seeded = null, light = false, legacyLabels = false, limitsOff = false, requireLearningEvidence = false } = {}) {
  const notes = [], done = (failed, problems, measured = null) => ({ ok: !failed, failed, problems: problems.slice(0, MAX_PROBLEMS).map(problem => ({ ...problem, check: failed })), notes, measured });
  const form = checkForm(legacyLabels ? withStandIn(value) : value, limitsOff ? FORM_LIMITS_OFF : LIMITS); // limitsOff: the math function's raised limits too (owner, 2026-12-02)
  if (!form.ok) return done(1, form.problems);
  const blueprint = legacyLabels ? withAtBack(form.value, value) : form.value;
  const names = checkNames(blueprint, seeded);
  if (names.length) return done(2, names);
  const sampled = await sample(blueprint);
  if (sampled.problems.length) return done(3, sampled.problems);
  if (light) { const lightClaims = await checkClaims(blueprint, sampled); return lightClaims.length ? done(8, lightClaims) : { ok: true, failed: 0, problems: [], notes, measured: null, blueprint }; }
  // owner, 2026-12-02: once checks 1 to 3 pass, checks 4 to 9 all run and every problem comes back with its own check number, so the one Design correction hears them all (job ej_dd10ac4216bf47c289a7326c3d8a0f88:
  // the correction fixed check 8, then check 9 failed with no correction left). `failed` is the lowest failing check. A check that needs what another failed to produce is skipped: the layout (9) needs a graph check 7 passed.
  const CHECK_OF = { moves: 4, inputs_matter: 5, parts_drawable: 6 };
  const parts = checkParts(blueprint, sampled).map(problem => ({ ...problem, check: CHECK_OF[problem.code] ?? 6 }));
  const redundant = (await checkRedundantControls(blueprint, sampled)).map(problem => ({ ...problem, check: 5 }));
  const graph = await sampleGraph(blueprint, sampled), graphProblems = checkGraph(blueprint, graph).map(problem => ({ ...problem, check: 7 }));
  const learning = await checkLearningEvidence(blueprint, sampled.runner, { required: requireLearningEvidence });
  const claims = [...await checkClaims(blueprint, sampled), ...learning.problems].map(problem => ({ ...problem, check: 8 }));
  const layout = graphProblems.length && graph.plot ? null : checkLayout(blueprint, sampled, graph), layoutProblems = (layout?.problems ?? []).map(problem => ({ ...problem, check: 9 }));
  // limitsOff (INTERACT_BLUEPRINT_LIMITS=off, owner 2026-12-02, interact-blueprint-limits.js): check 9 never fails a design; what it would have said is kept as notes, never sent to the model
  if (limitsOff) notes.push(...layoutProblems.map(problem => ({ ...problem, limitsOff: true })));
  const all = [...parts, ...redundant, ...graphProblems, ...claims, ...(limitsOff ? [] : layoutProblems)];
  if (all.length) { const failed = Math.min(...all.map(problem => problem.check)); return { ok: false, failed, problems: all.slice(0, MAX_PROBLEMS), notes, measured: layout?.measured ?? null }; }
  const turns = {};
  if (graph.plot) graph.plot.series.forEach((series, k) => { turns[series.value] = Math.max(...graph.curves.map(entry => plotTurns(entry.ys[k], graph.anchored?.breaks ?? [], turnsOf))); });
  return { ok: true, failed: 0, problems: [], notes, measured: { ...layout.measured, facts: { turns }, ...(learning.comparisons.length ? { learningEvidence: learning.comparisons } : {}) }, blueprint };
}
