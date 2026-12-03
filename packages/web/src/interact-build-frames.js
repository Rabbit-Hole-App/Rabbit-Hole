// Brief 46 (spec section 11): the Program for a blueprint and its build-schema is written (interact-blueprint-build.js programFromBuild), validated against the card contract, run headless in the pinned QuickJS engine at the sampled settings and times,
// and its frames are tested against the frame rules (explain-program/frame-overlap.js). A safety net: if the Build model placed well, nothing fires. No repair. This is check 10 of the checker made independent of how the Program is written
// (the loop is the one that check ran, brief 38). Every collision comes out as a sentence naming the two things, the setting and the time; what the Program leaves out of a frame (a label with no clear spot, a short arrow) is counted.
import { programFromBuild, stepSeries } from './interact-blueprint-build.js';
import { sample, sampleGraph } from './interact-blueprint-check.js';
import { getEngine } from './interact-blueprint-run.js';
import { runProgram } from './explain-program/runtime.js';
import { CONTRACT_LIMITS } from './explain-program/contract.js';
import { LIMITS } from './explain-program/limits.js';
import { FRAME_MS } from './interact-blueprint-constants.js';

const num = value => (Number.isInteger(value) ? String(value) : String(Math.round(value * 1000) / 1000));
const describe = (setting, time) => `${setting.name}, t = ${num(time)}`;

// The first drawn part (an object whose id starts "part." and is not a text) that reaches more than 1 px outside `region` = [x0, y0, x1, y1] -> { id, box } or null.
const r1 = value => Math.round(value * 10) / 10;
function partOutside(objects, [x0, y0, x1, y1]) {
  for (const o of objects) {
    if (!String(o.id).startsWith('part.') || o.kind === 'text') continue;
    const box = o.kind === 'circle' ? [o.x - o.w / 2, o.y - o.w / 2, o.x + o.w / 2, o.y + o.w / 2] : o.kind === 'box' ? [o.x, o.y, o.x + o.w, o.y + o.h]
      : o.points ? [Math.min(...o.points.map(p => p[0])), Math.min(...o.points.map(p => p[1])), Math.max(...o.points.map(p => p[0])), Math.max(...o.points.map(p => p[1]))]
      : o.from ? [Math.min(o.from.x, o.to.x), Math.min(o.from.y, o.to.y), Math.max(o.from.x, o.to.x), Math.max(o.from.y, o.to.y)] : null;
    if (box && (box[0] < x0 - 1 || box[1] < y0 - 1 || box[2] > x1 + 1 || box[3] > y1 + 1)) return { id: o.id.slice('part.'.length), box: box.map(r1) };
  }
  return null;
}

// 'step' or 'line' for each series of the graph: a series is a step line when it is piecewise constant on every curve sampled at the default settings (stepSeries; the halving runs the function in the pinned engine).
// shortcut: only the default settings' curves are halved (one curve against time, or one per checked time against a control), so a series that is constant in steps only there is drawn as steps everywhere; halve every setting's curves if a card shows it.
async function seriesKindsOf(blueprint, sampled, graph) {
  const panel = blueprint.pictures.panel, over = panel.x.over, defaults = graph.curves.filter(entry => entry.setting.name === 'the defaults'), kinds = [];
  for (const [k, series] of panel.series.entries()) {
    let step = defaults.length > 0;
    for (const entry of defaults) {
      if (!step) break;
      const evaluate = async xs => { const run = over === 'time' ? await sampled.runner.run(entry.setting.inputs, xs) : await sampled.runner.sweep(entry.setting.inputs, over, xs, entry.time); return run.rows.map(row => row[series.value]); };
      step = await stepSeries(graph.xs, entry.ys[k], evaluate);
    }
    kinds.push(step ? 'step' : 'line');
  }
  return kinds;
}

// -> { written, source?, bytes?, validate: { ok, problems }, frames: { ok, firstSentence, list: [{ setting, time, ok, objects, ms, dropped: { labels, arrows }, sentence? }] }, dropped: { labels: n, arrows: n }, error? }
// sourceBytes: the Program's size limit, the contract's 16,384 unless INTERACT_BLUEPRINT_LIMITS=off raises it (interact-blueprint-limits.js); the headless runs below take the same.
export async function checkBuilt({ blueprint, buildSchema, sourceBytes = CONTRACT_LIMITS.sourceBytes }) {
  const result = { written: false, validate: { ok: false, problems: [] }, frames: { ok: false, firstSentence: null, list: [] }, dropped: { labels: 0, arrows: 0 } };
  let program;
  try {
    // a graph with no range in the build-schema is drawn over the range measured from the function (the writer takes it as given)
    const needsRange = !!blueprint.pictures.panel && buildSchema.pictures.panel?.ranges?.y === undefined;
    const sampled = await sample(blueprint); if (sampled.problems.length) { result.error = `the function does not run: ${sampled.problems[0].message}`; return result; }
    const graph = blueprint.pictures.panel ? await sampleGraph(blueprint, sampled) : null, yRange = needsRange ? graph.yRange : null;
    result.yRange = yRange;
    // owner, 2026-12-03: a graph series that is piecewise constant is drawn as a step line, decided here once (the card carries it, interact-templates/blueprint-schema.js seriesKinds), never per frame
    const seriesKinds = graph ? await seriesKindsOf(blueprint, sampled, graph) : null;
    if (seriesKinds?.includes('step')) result.seriesKinds = seriesKinds;
    program = programFromBuild({ blueprint, buildSchema, yRange, seriesKinds: result.seriesKinds ?? null });
    result.sampled = sampled;
  } catch (error) { result.error = `the Program could not be written: ${error.message}`; return result; }
  result.written = true; result.source = program.source; result.placed = program.placed;
  const bytes = new TextEncoder().encode(program.source).length; result.bytes = bytes;
  const problems = [], validate = message => problems.push(message);
  if (bytes > sourceBytes) validate(`The Program is ${bytes} bytes; at most ${sourceBytes}.`);
  const limits = sourceBytes === CONTRACT_LIMITS.sourceBytes ? LIMITS : { ...LIMITS, sourceBytes };
  const { parseFrame } = await import('./explain-program/contract.js'), { normalizeFrame } = await import('./explain-program/frame.js'), { frameOverlaps, layoutProblems } = await import('./explain-program/frame-overlap.js');
  const engine = await getEngine(), sampled = result.sampled, settings = [sampled.points[0], sampled.points.at(-1), sampled.points.at(-2)].filter(Boolean), times = [0, blueprint.time.duration / 2, blueprint.time.duration];
  const main = buildSchema.pictures.main, dropped = new Set(main.dropped.map(entry => entry.id)), byId = Object.fromEntries(blueprint.pictures.main.parts.map(part => [part.id, part]));
  const labelEntries = main.labels.filter(entry => ['label', 'arrow'].includes(byId[entry.id]?.type) && !dropped.has(entry.id)).map(entry => ({ id: entry.id, object: byId[entry.id].type === 'label' ? `part.${entry.id}` : `part.${entry.id}.label` })), labelIds = labelEntries.map(entry => entry.id), arrowIds = blueprint.pictures.main.parts.filter(part => part.type === 'arrow' && !dropped.has(part.id)).map(part => part.id);
  for (const setting of settings) for (const time of times) {
    const entry = { setting: setting.name, time, ok: false, objects: null, ms: null, dropped: { labels: [], arrows: [] } };
    result.frames.list.push(entry);
    // the engine's limit is wall-clock (50 ms a frame), so a busy machine can fail a frame the Program would pass: a frame that hits the limit is run again, up to three times, and the best run counts
    let run, started;
    for (let attempt = 0; attempt < 3; attempt++) { started = performance.now(); run = runProgram(engine, { source: program.source, request: { requestId: '1', inputs: setting.inputs, time, seed: 1, state: null }, sdkVersion: 'sdk-8' }, limits); entry.ms = Math.round((performance.now() - started) * 10) / 10; entry.attempts = attempt + 1; if (run.ok || run.code !== 'runtime_limit') break; }
    if (!run.ok) { entry.sentence = run.code === 'runtime_limit' ? `One frame takes longer than ${FRAME_MS} ms at ${describe(setting, time)}.` : `The Program does not run at ${describe(setting, time)}: ${run.detail}.`; validate(entry.sentence); continue; }
    const frame = run.value.frame; entry.objects = frame.objects.length;
    // the host refuses a frame result with more quantities than the contract takes (the job's headless run reads the whole result, not only the frame)
    if (Object.keys(run.value.quantities ?? {}).length > CONTRACT_LIMITS.quantities) { entry.sentence = `The Program reports ${Object.keys(run.value.quantities).length} quantities at ${describe(setting, time)}; at most ${CONTRACT_LIMITS.quantities}.`; validate(entry.sentence); continue; }
    if (frame.objects.length >= CONTRACT_LIMITS.objects) validate(`One frame has ${frame.objects.length} objects; at most ${CONTRACT_LIMITS.objects - 1}.`);
    const parsed = parseFrame(frame); if (!parsed.ok) { entry.sentence = `The frame is refused by the host at ${describe(setting, time)}: ${parsed.error ?? JSON.stringify(parsed).slice(0, 160)}.`; validate(entry.sentence); continue; }
    if (!normalizeFrame(frame).ok) { entry.sentence = `The frame cannot be normalized at ${describe(setting, time)}.`; validate(entry.sentence); continue; }
    const drawn = new Set(frame.objects.map(object => object.id));
    entry.dropped.labels = labelEntries.filter(item => !drawn.has(item.object)).map(item => item.id); entry.dropped.arrows = arrowIds.filter(id => !drawn.has(`part.${id}`));
    result.dropped.labels += entry.dropped.labels.length; result.dropped.arrows += entry.dropped.arrows.length;
    const found = [...frameOverlaps({ ...frame, bodySize: 14 }), ...layoutProblems({ ...frame, bodySize: 14 })];
    if (found.length) { entry.sentence = `Things overlap in the frame at ${describe(setting, time)}: ${JSON.stringify(found[0]).slice(0, 200)}.`; continue; }
    // a parts picture with axes (owner, 2026-12-03): every drawn part stays inside the region the axes enclose, or it sits on the tick numbers and titles; the sentence names the part and both boxes, so Build's repair can move the mapping
    const outside = program.placed.axesBox ? partOutside(frame.objects, program.placed.axesBox) : null;
    if (outside) { entry.sentence = `A part is drawn outside the axes at ${describe(setting, time)}: ${outside.id} spans x ${outside.box[0]} to ${outside.box[2]} px and y ${outside.box[1]} to ${outside.box[3]} px; the axes enclose x ${program.placed.axesBox[0]} to ${program.placed.axesBox[2]} px and y ${program.placed.axesBox[1]} to ${program.placed.axesBox[3]} px. Map the parts' whole reach inside that region.`; continue; }
    entry.ok = true;
  }
  result.validate = { ok: problems.length === 0, problems };
  const firstBad = result.frames.list.find(entry => !entry.ok && entry.sentence);
  result.frames.ok = result.validate.ok && !firstBad; result.frames.firstSentence = firstBad?.sentence ?? null;
  delete result.sampled;
  return result;
}
