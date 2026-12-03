// Brief 46 (spec section 11): the Program for a blueprint and its build-schema is written (interact-blueprint-build.js programFromBuild), validated against the card contract, run headless in the pinned QuickJS engine at the sampled settings and times,
// and its frames are tested against the frame rules (explain-program/frame-overlap.js). A safety net: if the Build model placed well, nothing fires. No repair. This is check 10 of the checker made independent of how the Program is written
// (the loop is the one that check ran, brief 38). Every collision comes out as a sentence naming the two things, the setting and the time; what the Program leaves out of a frame (a label with no clear spot, a short arrow) is counted.
import { programFromBuild, reachOf, shownAt, stepSeries } from './interact-blueprint-build.js';
import { sample, sampleGraph } from './interact-blueprint-check.js';
import { getEngine } from './interact-blueprint-run.js';
import { runProgram } from './explain-program/runtime.js';
import { CONTRACT_LIMITS } from './explain-program/contract.js';
import { FRAME_OBJECTS_HARD_MAX } from './explain-program/frame-budget.js';
import { LIMITS } from './explain-program/limits.js';
import { FRAME_MS } from './interact-blueprint-constants.js';

const num = value => (Number.isInteger(value) ? String(value) : String(Math.round(value * 1000) / 1000));
const describe = (setting, time) => `${setting.name}, t = ${num(time)}`;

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
    // owner, 2026-12-03: a parts picture with axes is scaled by code from the reach of its parts over the sampled states (the card carries it, blueprint-schema.js reach)
    if (blueprint.pictures.main.axes) result.reach = reachOf(blueprint, sampled.points.flatMap(setting => [...setting.check, ...setting.fine]));
    program = programFromBuild({ blueprint, buildSchema, yRange, seriesKinds: result.seriesKinds ?? null, reach: result.reach ?? null });
    result.sampled = sampled;
  } catch (error) { result.error = `the Program could not be written: ${error.message}`; return result; }
  result.written = true; result.source = program.source; result.placed = program.placed;
  const bytes = new TextEncoder().encode(program.source).length; result.bytes = bytes;
  const problems = [], validate = message => problems.push(message);
  if (bytes > sourceBytes) validate(`The Program is ${bytes} bytes; at most ${sourceBytes}.`);
  const limitsOff = sourceBytes !== CONTRACT_LIMITS.sourceBytes, limits = limitsOff ? { ...LIMITS, sourceBytes } : LIMITS;
  // with the limits off a card may hold 48 parts, so its plan declares the hard maximum of objects a frame (interact-blueprint-plan.js) and the frames are held to it
  const budget = limitsOff ? FRAME_OBJECTS_HARD_MAX : CONTRACT_LIMITS.objects, manifest = limitsOff ? { frameObjects: budget } : null;
  const { parseFrame } = await import('./explain-program/contract.js'), { normalizeFrame } = await import('./explain-program/frame.js'), { frameOverlaps, layoutProblems } = await import('./explain-program/frame-overlap.js');
  const engine = await getEngine(), sampled = result.sampled, settings = [sampled.points[0], sampled.points.at(-1), sampled.points.at(-2)].filter(Boolean), times = blueprint.time.mode === 'none' ? [0] : [0, blueprint.time.duration / 2, blueprint.time.duration];
  const main = buildSchema.pictures.main, dropped = new Set(main.dropped.map(entry => entry.id)), bpParts = blueprint.pictures.main.parts, byId = Object.fromEntries(bpParts.map(part => [part.id, part]));
  const labelEntries = main.labels.filter(entry => ['label', 'arrow'].includes(byId[entry.id]?.type) && !dropped.has(entry.id)).map(entry => ({ id: entry.id, near: entry.near, object: byId[entry.id].type === 'label' ? `part.${entry.id}` : `part.${entry.id}.label` })), labelIds = labelEntries.map(entry => entry.id), arrowIds = bpParts.filter(part => part.type === 'arrow' && !dropped.has(part.id)).map(part => part.id);
  // owner, 2026-12-03: nothing of the lesson is left out silently. A part or label Build drops goes back as a problem; so does one drawn in none of the sampled frames. The frames are every chosen setting at every time, and for each
  // part or label shown only while a flag is true, a sampled setting and time where that flag is true (so a part that shows only in some states is looked at in one of them).
  for (const entry of main.dropped) validate(`The build-schema drops \`${entry.id}\` (${entry.why}). Nothing of the lesson is left out: take it out of dropped and place it.`);
  const frames = settings.flatMap(setting => times.map(time => ({ setting, time })));
  for (const part of bpParts) {
    if (part.when === undefined || dropped.has(part.id) || frames.some(({ setting, time }) => setting.check[sampled.checkTimes.indexOf(time)]?.[part.when] === true)) continue;
    const at = sampled.points.flatMap(setting => setting.check.map((row, k) => ({ setting, time: sampled.checkTimes[k], row }))).find(item => shownAt(part, item.row));
    if (at) frames.push({ setting: at.setting, time: at.time });
  }
  const seen = new Set();
  for (const { setting, time } of frames) {
    const entry = { setting: setting.name, time, ok: false, objects: null, ms: null, dropped: { labels: [], arrows: [] } };
    result.frames.list.push(entry);
    // the engine's limit is wall-clock (50 ms a frame), so a busy machine can fail a frame the Program would pass: a frame that hits the limit is run again, up to three times, and the best run counts
    let run, started;
    for (let attempt = 0; attempt < 3; attempt++) { started = performance.now(); run = runProgram(engine, { source: program.source, request: { requestId: '1', inputs: setting.inputs, time, seed: 1, state: null }, sdkVersion: 'sdk-8' }, limits); entry.ms = Math.round((performance.now() - started) * 10) / 10; entry.attempts = attempt + 1; if (run.ok || run.code !== 'runtime_limit') break; }
    if (!run.ok) { entry.sentence = run.code === 'runtime_limit' ? `One frame takes longer than ${FRAME_MS} ms at ${describe(setting, time)}.` : `The Program does not run at ${describe(setting, time)}: ${run.detail}.`; validate(entry.sentence); continue; }
    const frame = run.value.frame; entry.objects = frame.objects.length;
    // the host refuses a frame result with more quantities than the contract takes (the job's headless run reads the whole result, not only the frame)
    if (Object.keys(run.value.quantities ?? {}).length > CONTRACT_LIMITS.quantities) { entry.sentence = `The Program reports ${Object.keys(run.value.quantities).length} quantities at ${describe(setting, time)}; at most ${CONTRACT_LIMITS.quantities}.`; validate(entry.sentence); continue; }
    if (frame.objects.length >= budget) validate(`One frame has ${frame.objects.length} objects; at most ${budget - 1}.`);
    const parsed = parseFrame(frame, manifest); if (!parsed.ok) { entry.sentence = `The frame is refused by the host at ${describe(setting, time)}: ${parsed.error ?? JSON.stringify(parsed).slice(0, 160)}.`; validate(entry.sentence); continue; }
    if (!normalizeFrame(frame).ok) { entry.sentence = `The frame cannot be normalized at ${describe(setting, time)}.`; validate(entry.sentence); continue; }
    const drawn = new Set(frame.objects.map(object => object.id));
    for (const id of drawn) seen.add(id);
    entry.dropped.labels = labelEntries.filter(item => !drawn.has(item.object)).map(item => item.id); entry.dropped.arrows = arrowIds.filter(id => !drawn.has(`part.${id}`));
    result.dropped.labels += entry.dropped.labels.length; result.dropped.arrows += entry.dropped.arrows.length;
    const found = [...frameOverlaps({ ...frame, bodySize: 14 }), ...layoutProblems({ ...frame, bodySize: 14 })];
    if (found.length) { entry.sentence = `Things overlap in the frame at ${describe(setting, time)}: ${JSON.stringify(found[0]).slice(0, 200)}.`; continue; }
    entry.ok = true;
  }
  // what no sampled frame drew: a part (its own object, or an arrow's shaft) or a label
  const ran = result.frames.list.filter(entry => entry.objects !== null).length;
  if (ran === result.frames.list.length) {
    const undrawnParts = bpParts.filter(part => part.type !== 'label' && !dropped.has(part.id) && !seen.has(`part.${part.id}`)).map(part => part.id), undrawnLabels = labelEntries.filter(item => !seen.has(item.object));
    for (const id of undrawnParts) validate(`\`${id}\` is drawn in none of the ${ran} sampled frames; every part of the lesson is drawn where its lesson places it.`);
    for (const item of undrawnLabels) validate(`The label \`${item.id}\` finds no clear spot beside \`${item.near}\` in any of the ${ran} sampled frames; give it another side, or move what is in its way.`);
    result.undrawn = [...undrawnParts, ...undrawnLabels.map(item => item.id)];
  }
  result.validate = { ok: problems.length === 0, problems };
  const firstBad = result.frames.list.find(entry => !entry.ok && entry.sentence);
  result.frames.ok = result.validate.ok && !firstBad; result.frames.firstSentence = firstBad?.sentence ?? null;
  delete result.sampled;
  return result;
}
