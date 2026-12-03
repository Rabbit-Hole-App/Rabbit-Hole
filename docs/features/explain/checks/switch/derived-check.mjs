// For the kind-derived references: given one delivered diagram (the harness's `diagrams[i]`), recompute its derived fields with derived.js (DERIVED_ROWS, the rows the server fills and checks
// with: spec.js parseTutorDiagram -> fillDerived, validator -> checkDerived) and say whether the card's own fields equal them. The diagram is read through the schema WITHOUT the fill, so what
// is compared is what the author wrote. Child diagrams (panels, a visual transformation) are checked too.
// Per derived field: equal (written = computed) | within (not identical, but inside the server's tolerance: no problem raised) | filled (not written; the server computes it) |
// replaced (a raw input the server rewrites, e.g. counts -> proportions, raw weights -> normalised) | differs (the server's own check raises a problem). ok = no field differs.
// usage: import { derivedCheck } from './derived-check.mjs' (derived.js and spec.js are read from TREE, default C:/s/sw1-int); node derived-check.mjs runs the self-test.
import { pathToFileURL } from 'node:url';
const TREE = process.env.TREE ?? 'C:/s/sw1-int';
const lib = f => import(pathToFileURL(`${TREE}/packages/web/src/tutor-diagrams/${f}`).href);
const [{ DERIVED_ROWS }, { childDiagrams, tutorDiagramSchema }] = await Promise.all([lib('derived.js'), lib('spec.js')]);

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function fieldsOf(d, prefix) {
  return DERIVED_ROWS.filter(row => row.kind === d.kind).flatMap(row => row.compute(d)).map(inst => {
    const path = [...prefix, ...inst.at].join('.'), problems = (inst.problems ?? []).map(p => p.message);
    const status = problems.length ? 'differs' : inst.computed === undefined ? 'checked' : inst.written === undefined ? 'filled' : inst.replace && !same(inst.written, inst.computed) ? 'replaced'
      : same(inst.written, inst.computed) ? 'equal' : 'within';
    return { path, written: inst.written, computed: inst.computed, status, ...(problems.length ? { problems } : {}) };
  });
}
// The validator itself runs checkDerived, so a diagram whose derived field is wrong fails the schema: it is then read as written (parseError says why), and its fields still get compared.
export function derivedCheck(diagram) {
  let parsed, parseError;
  try { parsed = tutorDiagramSchema.parse({ version: 1, diagram: structuredClone(diagram) }).diagram; } catch (error) { parsed = structuredClone(diagram); parseError = String(error.message).slice(0, 300); }
  const walk = (d, prefix) => [...fieldsOf(d, prefix), ...childDiagrams(d).flatMap(child => walk(child.diagram, [...prefix, ...child.path]))];
  let fields;
  try { fields = walk(parsed, []); } catch (error) { return { kind: diagram?.kind ?? null, ok: null, error: String(error.message).slice(0, 200), parseError, fields: [] }; } // not readable as its kind
  return { kind: parsed.kind, ok: fields.every(f => f.status !== 'differs'), ...(parseError ? { parseError } : {}), fields };
}

// Self-test: node derived-check.mjs
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const assert = (await import('node:assert/strict')).default;
  const hist = values => ({ kind: 'histogram', title: 'Drift', xLabel: 'Value', binEdges: [0, 1, 2, 3, 4], measure: 'proportion', series: [{ label: 'Baseline', values }] });
  assert.deepEqual(derivedCheck(hist([0.1, 0.4, 0.4, 0.1])), { kind: 'histogram', ok: true, fields: [] }, 'proportions already: nothing derived');
  const counts = derivedCheck(hist([1, 4, 4, 1]));
  assert.equal(counts.ok, true); assert.equal(counts.fields[0].status, 'replaced'); assert.deepEqual(counts.fields[0].computed, [0.1, 0.4, 0.4, 0.1]);
  const links = weights => ({ kind: 'token-links', title: 'Links', source: ['a', 'b'], target: ['a', 'b', 'c'], queries: [{ index: 0, weights }], normalized: true });
  assert.deepEqual(derivedCheck(links([0.5, 0.25, 0.25])).fields, [], 'weights that sum to 1 need nothing');
  assert.equal(derivedCheck(links([2, 1, 1])).fields[0].status, 'replaced', 'raw weights are normalised by the server');
  const box = fences => ({ kind: 'box-plot', title: 'Box', x: { label: 'v', min: -2, max: 12 }, boxes: [{ label: 'M', whiskerLow: 0, q1: 2, median: 3, q3: 4, whiskerHigh: 6, ...(fences ? { fences } : {}), outliers: [{ label: 'o', value: 10 }] }] });
  const good = derivedCheck(box({ lower: -1, upper: 7 }));
  assert.equal(good.ok, true); assert.deepEqual(good.fields.map(f => f.status).sort(), ['equal', 'filled'], 'written fences equal 1.5 IQR; IQR is filled');
  const bad = derivedCheck(box({ lower: -3, upper: 9 }));
  assert.equal(bad.ok, false); assert.equal(bad.fields.find(f => f.path === 'boxes.0.fences').status, 'differs');
  assert.equal(derivedCheck(box(null)).fields.find(f => f.path === 'boxes.0.fences').status, 'filled');
  const heat = range => ({ kind: 'heatmap', title: 'H', columns: ['x', 'y'], rows: [{ label: 'r', cells: [1, 8] }], ...(range ? { range } : {}) });
  assert.deepEqual(derivedCheck(heat({ min: 0, max: 8 })).fields, [], 'an explicit range is the author\'s');
  assert.deepEqual(derivedCheck(heat(null)).fields[0], { path: 'range', written: undefined, computed: { min: 1, max: 8 }, status: 'filled' });
  const panels = { kind: 'comparison', variant: 'panels', title: 'P', panels: [{ heading: 'A', diagram: hist([1, 1, 2, 0]) }, { heading: 'B', diagram: hist([0.5, 0.5, 0, 0]) }] };
  assert.equal(derivedCheck(panels).fields[0].path, 'panels.0.diagram.series.0.values', 'a panel child is checked');
  assert.equal(typeof bad.parseError, 'string', 'the validator refused the wrong fences, as the server would');
  assert.equal(derivedCheck({ kind: 'histogram', measure: 'proportion' }).ok, null, 'a diagram not readable as its kind says so');
  console.log('derived-check self-test ok:', JSON.stringify(bad.fields.find(f => f.path === 'boxes.0.fences')));
}
