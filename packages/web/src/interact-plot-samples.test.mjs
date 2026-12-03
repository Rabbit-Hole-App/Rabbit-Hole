import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { BLUEPRINT_CARDS } from './interact-blueprint-cards.js';
import { programFromBuild } from './interact-blueprint-build.js';
import { sample, sampleGraph, sampledPlotSpec } from './interact-blueprint-check.js';
import { getEngine } from './interact-blueprint-run.js';
import { KEPT_SAMPLES } from './interact-blueprint-constants.js';
import { parseFrame, parseGuestResult } from './explain-program/contract.js';
import { normalizeFrame } from './explain-program/frame.js';
import { runProgram } from './explain-program/runtime.js';
import { seriesAt } from './tutor-diagrams/derived.js';
import { renderInteractiveDiagram, renderTutorDiagram } from './tutor-diagrams/TutorDiagram.js';
import { parseInteractiveDiagram, parseTutorDiagram } from './tutor-diagrams/spec.js';

// First five positive heights of critical-line zeros of the Riemann zeta function.
// The computation below uses Euler–Maclaurin summation, with no root comparisons.
const roots = [14.134725141734695, 21.022039638771556, 25.01085758014569, 30.424876125859512, 32.93506158773919];
function zetaMagnitude(real, height) {
  const n = 32, coefficients = [1 / 12, -1 / 720, 1 / 30240, -1 / 1209600, 1 / 47900160, -691 / 1307674368000, 1 / 74724249600];
  let re = 0, im = 0;
  for (let k = 1; k < n; k++) {
    const w = k ** (-real), phase = height * Math.log(k);
    re += w * Math.cos(phase);
    im -= w * Math.sin(phase);
  }
  const denom = (real - 1) ** 2 + height ** 2;
  let tailRe = n * (real - 1) / denom + 0.5, tailIm = -n * height / denom, prodRe = 1, prodIm = 0;
  for (let k = 0; k < 13; k++) {
    const nextRe = ((real + k) * prodRe - height * prodIm) / n;
    prodIm = ((real + k) * prodIm + height * prodRe) / n;
    prodRe = nextRe;
    if (k % 2 === 0) { tailRe += coefficients[k / 2] * prodRe; tailIm += coefficients[k / 2] * prodIm; }
  }
  const a = n ** (-real) * Math.cos(height * Math.log(n)), b = -(n ** (-real)) * Math.sin(height * Math.log(n));
  return Math.hypot(re + a * tailRe - b * tailIm, im + a * tailIm + b * tailRe);
}

function card(landmarks, math) {
  const { blueprint, buildSchema } = structuredClone(BLUEPRINT_CARDS['b41-pendulum-2']);
  blueprint.inputs = [
    { id: 'real', label: 'Real part', type: 'number', unit: '', min: 0, max: 1, default: 0.5, step: 0.01 },
    { id: 'height', label: 'Height', type: 'number', unit: '', min: 10, max: 35, default: 20, step: 0.1 },
  ];
  blueprint.things = [{ id: 'probe', label: 'Probe' }];
  blueprint.math = {
    code: math,
    outputs: [{ id: 'x', kind: 'number' }, { id: 'y', kind: 'number' }, { id: 'magnitude', kind: 'number' }],
  };
  blueprint.pictures.main.parts = [{ type: 'dot', id: 'probe-dot', at: ['x', 'y'], size: 'small', of: 'probe' }];
  const panel = blueprint.pictures.panel;
  panel.title = 'Distance from zero';
  panel.x = { over: 'height', label: 'Height', unit: '', ...(landmarks ? { landmarks } : {}) };
  panel.y = { label: 'Magnitude', unit: '' };
  panel.series = [{ value: 'magnitude', label: 'Magnitude', of: 'probe', style: 'line' }];
  blueprint.values = [{ value: 'magnitude', label: 'Magnitude', of: 'probe' }];
  buildSchema.pictures.main = { ...buildSchema.pictures.main, fixedParts: [], labels: [], arrows: [] };
  buildSchema.pictures.panel = { ...buildSchema.pictures.panel, texts: { labels: ['Magnitude'] }, ranges: {} };
  buildSchema.texts.values = [{ id: 'magnitude', label: 'Magnitude', decimals: 3 }];
  buildSchema.texts.formula = null;
  buildSchema.texts.explanation = { always: ['Current magnitude'], cases: [] };
  return { blueprint, buildSchema };
}

const engine = await getEngine();
const interactive = { allowPlotBreaks: true };
function run(source, inputs) {
  const result = runProgram(engine, { source, sdkVersion: 'sdk-8', request: { requestId: 'plot-test', inputs, time: 0, seed: 1, state: null } });
  assert.ok(result.ok, result.detail);
  const frame = result.value.frame;
  const parsed = parseFrame(frame, null, interactive);
  assert.ok(parsed.ok, parsed.issue);
  return frame;
}
const plotObject = objects => objects.find(object => object.kind === 'diagram');
const samplesOf = ({ objects }) => plotObject(objects).spec.diagram.series[0].samples;

test('the compiled Blueprint curve preserves the five computed zero minima at their declared heights', async () => {
  const code = zetaMagnitude.toString() + '\nfunction compute({ real, height }) { return { x: real, y: height / 25, magnitude: zetaMagnitude(real, height) }; }';
  const fixture = card(roots.map(x => ({ x, kind: 'sample' })), code);
  const { blueprint } = fixture;
  const sampled = await sample(blueprint);
  assert.deepEqual(sampled.problems, []);
  const graph = await sampleGraph(blueprint, sampled);
  assert.deepEqual(graph.out, []);
  const written = programFromBuild({ ...fixture, yRange: graph.yRange });
  const at = real => samplesOf(run(written.source, { real, height: 20 }));
  const centered = at(0.5), offset = at(0.6);
  assert.equal(centered.x.length, KEPT_SAMPLES);
  const checked = sampledPlotSpec(graph, graph.curves[0]).diagram.series[0].samples;
  assert.deepEqual(centered, checked);
  for (const zero of roots) {
    const index = centered.x.indexOf(zero);
    assert.notEqual(index, -1, 'the exact height survived decimation');
    assert.ok(centered.y[index] < 1e-9, 'the evaluated magnitude reaches zero');
    assert.ok(offset.y[offset.x.indexOf(zero)] > 0.07, 'the same height off the line is not made into a zero');
  }

  const legacy = card(null, code);
  const withoutLandmarks = programFromBuild({ ...legacy, yRange: graph.yRange });
  assert.ok(Math.min(...samplesOf(run(withoutLandmarks.source, { real: 0.5, height: 20 })).y) > 0.08);
  fixture.buildSchema.pictures.panel.ranges.x = [10, 30];
  assert.throws(() => programFromBuild({ ...fixture, yRange: graph.yRange }), /automatic axes/);
});

test('a declared jump yields two rendered branches and no interpolated value in the break', async () => {
  const code = 'function compute({ real, height }) { return { x: real, y: height / 25, magnitude: height < 21 ? (height - 17.6) ** 2 / 25 : 3 + real }; }';
  const fixture = card([{ x: 17.6, kind: 'sample' }, { x: 21, kind: 'gap' }], code);
  const graph = await sampleGraph(fixture.blueprint, await sample(fixture.blueprint));
  assert.deepEqual(graph.out, []);
  const written = programFromBuild({ ...fixture, yRange: graph.yRange });
  const frame = run(written.source, { real: 0.5, height: 21 });
  const { objects } = frame, samples = samplesOf(frame);
  assert.equal(samples.y[samples.x.indexOf(17.6)], 0, 'the minimum is retained');
  assert.equal(samples.breaks.length, 1);
  const [right] = samples.breaks;
  assert.ok(samples.x[right - 1] < 21 && samples.x[right] > 21, 'each branch ends before the break');
  assert.equal(objects.some(object => object.id === 'dot.0'), false, 'the playhead omits the value marker in the break');
  const { spec, w } = plotObject(objects);
  const manifest = { capabilities: ['figures'], readouts: [], targets: [] };
  const rejectsBreaks = error => error.issues?.some(issue => issue.code === 'unrecognized_keys' && issue.keys.includes('breaks'));
  assert.throws(() => parseTutorDiagram(spec), rejectsBreaks);
  assert.throws(() => renderTutorDiagram(spec, w), rejectsBreaks);
  assert.match(parseFrame(frame).issue, /Unrecognized key: "breaks"/);
  assert.match(parseGuestResult({ frame }, manifest, 'sdk-8').issue, /Unrecognized key: "breaks"/);
  assert.ok(parseGuestResult({ frame }, manifest, 'sdk-8', interactive).ok);
  assert.equal(normalizeFrame(frame, null, interactive).state.objects.find(object => object.type === 'figure').allowPlotBreaks, true);
  assert.match(seriesAt(spec.diagram.series[0], 21).error, /lies in a break/);
  const svg = renderToStaticMarkup(renderInteractiveDiagram(spec, w).element);
  const drawnPath = svg.match(/<path[^>]* d="([^"]+)"[^>]* data-tutor-plot-series="Magnitude"/)?.[1];
  assert.equal((drawnPath?.match(/M/g) ?? []).length, 2, 'the renderer moves without drawing across the break');

  const malformed = structuredClone(spec);
  malformed.diagram.series[0].samples.breaks = [23, 24];
  assert.throws(() => parseInteractiveDiagram(malformed), /Breaks must leave at least two samples/);
  fixture.blueprint.pictures.panel.x.landmarks.push({ x: 35, kind: 'gap' });
  const refused = await sampleGraph(fixture.blueprint, {});
  assert.match(refused.out[0].message, /gap must be strictly inside/);
});
