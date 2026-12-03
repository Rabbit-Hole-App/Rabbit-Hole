// Build, the pure half (Brief 38 spec section 6): what code works out from a checked blueprint and what the Program is made of. No model, no renderer, no layout here: interact-templates/blueprint.js places
// the card with the layout module, interact-blueprint-check.js measures. Nothing in this file names a subject or branches on an id, a label or a title of a blueprint.
import { ARROW_DOT_GAP_PX, AXIS_BOTTOM_PX, AXIS_LEFT_PX, DEFAULT_DECIMALS, LABEL_GAPS_PX, LEGEND_ROW_PX, DOT_MAX_PX, DOT_MIN_PX, DOT_NAMED_PX, GRAPH_SAMPLES, PROGRAM_GRAPH_SAMPLES, PROGRAM_TRACE_POINTS, KEPT_SAMPLES, RECT_OPACITY, RECT_ROW_PX, SAMPLE_POSITIONS, SAMPLE_TIMES, STEP_ROUNDS, THING_ROLES, TRACE_POINTS, Y_MARGIN } from './interact-blueprint-constants.js';

export const defaultsOf = blueprint => Object.fromEntries(blueprint.inputs.map(input => [input.id, input.default]));
const evenly = (min, max, count) => Array.from({ length: count }, (_, k) => (count === 1 ? min : min + (max - min) * k / (count - 1)));
const clean = value => Math.round(value * 1e9) / 1e9; // 0.1 + 0.2 is shown and compared as 0.3
// A scene with no timeline (time mode "none", owner 2026-12-03) is sampled at one time, 0.
export const timesOf = (blueprint, count) => (blueprint.time.mode === 'none' ? [0] : evenly(0, blueprint.time.duration, count).map(clean));

// The settings the checks try (spec section 5): the defaults; each control in turn at every sampled position with the others at their defaults; every number control at its minimum together, then at its maximum together.
export function settingsGrid(blueprint) {
  const base = defaultsOf(blueprint), grid = [{ name: 'the defaults', inputs: base, changed: [] }];
  for (const input of blueprint.inputs) {
    const values = input.type === 'number' ? evenly(input.min, input.max, SAMPLE_POSITIONS).map(clean) : input.type === 'select' ? input.options.map(option => option.value) : [false, true];
    for (const value of values) if (value !== base[input.id]) grid.push({ name: `${input.id} = ${value}`, inputs: { ...base, [input.id]: value }, changed: [input.id] });
  }
  const numbers = blueprint.inputs.filter(input => input.type === 'number');
  if (numbers.length > 1) for (const end of ['min', 'max']) grid.push({ name: `every number control at its ${end === 'min' ? 'minimum' : 'maximum'}`, inputs: { ...base, ...Object.fromEntries(numbers.map(input => [input.id, input[end]])) }, changed: numbers.map(input => input.id) });
  return grid;
}

// ---- parts ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
// The points of a part, each a pair of coordinates (a number or an output id). A dot is one point; a line or an arrow two; a trace the point it follows. A label has no position of its own (it is near a part, and code places it, brief 43);
// a stored blueprint whose label still has `at` (brief 41's) contributes that point.
// A dots part (owner, 2026-12-03) is every row's typed at, so the reach that scales a picture with axes and check 6 cover the rows.
export const pointsOf = part => (part.type === 'line' || part.type === 'arrow' ? [part.from, part.to] : part.type === 'label' ? (part.at ? [part.at] : []) : part.type === 'dots' ? part.rows.map(row => row.at) : [part.at]);
// Every output a part reads: its coordinates, a dot's size, a rect's size, its `when` flag, a label's `textFrom` and a dots part's `shown` and `thingFrom` lists (owner, 2026-12-03).
export const outputsOfPart = part => [...pointsOf(part).flat(), ...(part.type === 'dot' ? [part.size] : []), ...(part.type === 'rect' ? part.size : []), ...(part.when !== undefined ? [part.when] : []), ...(part.textFrom !== undefined ? [part.textFrom] : []),
  ...(part.shown !== undefined ? [part.shown] : []), ...(part.thingFrom !== undefined ? [part.thingFrom] : [])]
  .filter(entry => typeof entry === 'string' && !['small', 'medium', 'large'].includes(entry));
const at = (entry, out) => (typeof entry === 'number' ? entry : out[entry]);
export const resolve = (point, out) => [at(point[0], out), at(point[1], out)];
// A part is drawn at a state when it has no `when`, or its flag is true there (owner, 2026-12-03).
export const shownAt = (part, out) => part.when === undefined || out[part.when] === true;
// The points a part covers at one state, in the lesson's units: a rect its two corners (at, and at plus size), any other part its points; a part hidden at that state none.
export function pointsAt(part, out) {
  if (!shownAt(part, out)) return [];
  if (part.type === 'rect') { const [x, y] = resolve(part.at, out), [w, h] = resolve(part.size, out); return [[x, y], [x + w, y + h]]; }
  return pointsOf(part).map(point => resolve(point, out));
}

// The reach of all the parts over every row: the smallest box (x and y in the lesson's units, y up) that holds every point drawn at every setting and time.
export function reachOf(blueprint, rows) {
  const reach = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  for (const out of rows) for (const part of blueprint.pictures.main.parts) for (const [x, y] of pointsAt(part, out)) {
    reach.minX = Math.min(reach.minX, x); reach.maxX = Math.max(reach.maxX, x); reach.minY = Math.min(reach.minY, y); reach.maxY = Math.max(reach.maxY, y);
  }
  return reach;
}

// One scale for both axes (y up) fits the reach into the picture's box with room all round, centred. A reach that is one point has no scale.
export function fitWindow(reach, box, pad) {
  const spanX = reach.maxX - reach.minX, spanY = reach.maxY - reach.minY, room = [box[2] - 2 * pad, box[3] - 2 * pad];
  const candidates = [spanX > 0 ? room[0] / spanX : Infinity, spanY > 0 ? room[1] / spanY : Infinity], s = Math.min(...candidates);
  if (!Number.isFinite(s) || s <= 0) return null;
  const r4 = value => Math.round(value * 1e4) / 1e4;
  return { s: r4(s), ox: r4(box[0] + pad + (room[0] - spanX * s) / 2 - reach.minX * s), oy: r4(box[1] + pad + (room[1] - spanY * s) / 2 + reach.maxY * s) };
}

// ---- roles ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
// A thing's colour comes from its position, as the renderer colours the lines of a graph: the series are ordered by the position of their thing, the things that have a line take the first colours in that
// order and the others follow in their own order. So a line, its dot and every part and value that is of the same thing agree whenever each line has a thing of its own.
export function rolesOf(blueprint) {
  const position = Object.fromEntries(blueprint.things.map((thing, k) => [thing.id, k]));
  const series = (blueprint.pictures.panel?.series ?? []).map((entry, k) => ({ ...entry, k })).sort((a, b) => (position[a.of] ?? 99) - (position[b.of] ?? 99) || a.k - b.k);
  const order = [...new Set([...series.map(entry => entry.of), ...blueprint.things.map(thing => thing.id)])].filter(id => id in position);
  return { things: Object.fromEntries(order.map((id, k) => [id, THING_ROLES[k]])), series: series.map((entry, k) => ({ value: entry.value, label: entry.label, of: entry.of, role: THING_ROLES[k] })) };
}

// ---- texts ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
const unitText = unit => (!unit ? '' : unit === '°' || unit === '%' ? unit : ` ${unit}`);
export const valueText = (entry, number) => `${entry.label}: ${number.toFixed(entry.decimals ?? DEFAULT_DECIMALS)}${unitText(entry.unit)}`;

// The active line at one state: the text of the first case whose flag is true (its own text, or its text output's value), else `otherwise`; undefined when neither.
export const activeLineAt = (explanation, out) => {
  const hit = explanation.cases.find(entry => out[entry.when] === true);
  return hit ? (hit.textFrom !== undefined ? out[hit.textFrom] : hit.text) : explanation.otherwise;
};
// The lines the explanation shows at one state: every `always` line, then the active line.
export const linesAt = (blueprint, out) => { const active = activeLineAt(blueprint.explanation, out); return [...blueprint.explanation.always, ...(active !== undefined ? [active] : [])]; };

// ---- the guest functions: plain functions with no free variable, written once, run natively by the checker and embedded in the Program text with toString() ---------------------------
// Indices of the samples to keep: both ends, every turning point, then midpoints of the widest gaps while room remains (at most `max`); each index at most once, in order, so no two samples share an x.
export function keepIndices(ys, max) {
  const n = ys.length, spread = Math.max(...ys) - Math.min(...ys), eps = 1e-9 * (spread || 1), keep = new Set([0, n - 1]);
  let last = 0;
  for (let i = 1; i < n; i++) { const d = ys[i] - ys[i - 1], sign = Math.abs(d) <= eps ? 0 : d > 0 ? 1 : -1; if (sign !== 0) { if (last !== 0 && sign !== last) keep.add(i - 1); last = sign; } }
  let kept = [...keep].sort((a, b) => a - b);
  if (kept.length > max) kept = kept.filter((_, k) => k === 0 || k === kept.length - 1 || k % Math.ceil(kept.length / (max - 1)) === 0).slice(0, max - 1).concat(n - 1).filter((v, k, all) => all.indexOf(v) === k);
  while (kept.length < max) {
    let gap = 0, from = -1;
    for (let k = 1; k < kept.length; k++) if (kept[k] - kept[k - 1] > gap) { gap = kept[k] - kept[k - 1]; from = k - 1; }
    if (gap < 2) break;
    kept.splice(from + 1, 0, kept[from] + Math.floor(gap / 2));
  }
  return kept;
}
// The number of turning points of a line sampled at equal steps (a change of direction between two moves, a rest in between ignored).
export function turnsOf(ys) {
  const spread = Math.max(...ys) - Math.min(...ys), eps = 1e-9 * (spread || 1);
  let last = 0, turns = 0;
  for (let i = 1; i < ys.length; i++) { const d = ys[i] - ys[i - 1], sign = Math.abs(d) <= eps ? 0 : d > 0 ? 1 : -1; if (sign !== 0) { if (last !== 0 && sign !== last) turns++; last = sign; } }
  return turns;
}
// One curve for the plot from samples at equal steps of x: the kept samples, y clamped to the range as the last guard, x rounded so it still rises.
export function curveOf(xs, ys, range, max) {
  const out = { x: [], y: [] };
  for (const i of keepIndices(ys, max)) {
    const x = Math.round(xs[i] * 1e6) / 1e6, y = Math.round(Math.min(range[1], Math.max(range[0], ys[i])) * 1e4) / 1e4;
    if (out.x.length && x <= out.x[out.x.length - 1]) continue;
    out.x.push(x); out.y.push(y);
  }
  return out;
}
// The /explain coordinate-plot spec: the same structure at every setting and time, only the samples differ. An empty unit is left out (the parser refuses blank text). Every series is a line; a piecewise-constant one
// (stepSeries) is that line drawn through its staircase with straight segments (staircase).
// A step series (stepSeries) is its two end points here, marked as a line's two ends are; the Program draws its staircase itself (programSource), so the plot never has to hold two corners a level.
export function specOf(plot, curves) {
  const axis = (a, range) => ({ label: a.label, min: range[0], max: range[1], ...(a.unit ? { unit: a.unit } : {}) });
  return { version: 1, diagram: { kind: 'coordinate-plot', title: plot.title, x: axis(plot.x, plot.xRange), y: axis(plot.y, plot.yRange), series: plot.series.map((entry, k) => ({ label: entry.label, kind: entry.kind === 'step' ? 'scatter' : 'line', samples: { x: curves[k].x, y: curves[k].y } })) } };
}
// The answer line in the card's heading weight: the frame's text objects take no weight, so it is set as math in KaTeX's bold sans-serif, its text escaped (owner, 2026-12-03).
export function boldLine(text) {
  return '\\textsf{\\textbf{' + String(text).replace(/[\\{}#$%&_~^]/g, ch => (ch === '\\' ? '\\textbackslash{}' : ch === '~' ? '\\textasciitilde{}' : ch === '^' ? '\\textasciicircum{}' : '\\' + ch)) + '}}';
}
// The drawn step line at x (the renderer holds each sample's y until the next sample's x, tutor-diagrams/ml-plot-layouts.js stepPoints): where a marker dot sits on a step line.
export function stepAt(xs, ys, t) { let i = 0; while (i < xs.length - 1 && xs[i + 1] <= t + 1e-9) i++; return ys[i]; }
// Whether a sampled series is piecewise constant (owner, 2026-12-03): for every pair of neighbouring samples that differ, halving the gap again and again always lands on one of the two end values. Decided once when the card is built,
// never per frame. evaluate(xs) -> the series' values at those x, one batch for each round of halving. A series with no change at all is a plain line.
export async function stepSeries(xs, ys, evaluate, rounds = STEP_ROUNDS) {
  const spread = Math.max(...ys) - Math.min(...ys), same = (a, b) => Math.abs(a - b) <= 1e-9 * (spread || 1);
  let gaps = [];
  for (let i = 1; i < xs.length; i++) if (!same(ys[i], ys[i - 1])) gaps.push([xs[i - 1], ys[i - 1], xs[i], ys[i]]);
  if (!gaps.length) return false;
  for (let round = 0; round < rounds; round++) {
    const mids = gaps.map(([a, , b]) => (a + b) / 2), got = await evaluate(mids), next = [];
    for (let k = 0; k < gaps.length; k++) {
      const [a, ya, b, yb] = gaps[k], y = got[k];
      if (typeof y !== 'number') return false;
      if (same(y, ya)) next.push([mids[k], ya, b, yb]); else if (same(y, yb)) next.push([a, ya, mids[k], yb]); else return false;
    }
    gaps = next;
  }
  return true;
}
// The drawn curve of the renderer (a Steffen monotone cubic, tutor-diagrams/plot-lines.js monotoneLinePath) at x: where a marker dot sits so it stays on the line.
export function splineAt(xs, ys, t) {
  const n = xs.length;
  if (n < 2) return ys[0];
  const dx = [], s = [], m = [];
  for (let i = 1; i < n; i++) { dx.push(xs[i] - xs[i - 1]); s.push((ys[i] - ys[i - 1]) / dx[i - 1]); }
  for (let i = 1; i < n - 1; i++) { const l = s[i - 1], r = s[i], sign = Math.sign(l); m.push(sign !== Math.sign(r) ? 0 : sign * Math.min(2 * Math.abs(l), 2 * Math.abs(r), Math.abs((l * dx[i] + r * dx[i - 1]) / (dx[i - 1] + dx[i])))); }
  if (n === 2) return ys[0] + (ys[1] - ys[0]) * (t - xs[0]) / dx[0];
  m.unshift((3 * s[0] - m[0]) / 2); m.push((3 * s[n - 2] - m[m.length - 1]) / 2);
  let i = 0;
  while (i < n - 2 && t > xs[i + 1]) i++;
  const h = dx[i], u = (t - xs[i]) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * h * m[i] + (3 * u2 - 2 * u3) * ys[i + 1] + (u3 - u2) * h * m[i + 1];
}
// A dot's diameter in px: a named size, or an output between 0 and 1 mapped across the dot range (clamped).
export function diameterOf(size, out, named, low, high) { return named[size] !== undefined ? named[size] : low + Math.min(1, Math.max(0, out[size])) * (high - low); }

// The y range of a graph: the sampled range widened by Y_MARGIN each side, then rounded outward to a step of one tenth of the range's order of magnitude.
export function yRangeOf(values) {
  const lo = Math.min(...values), hi = Math.max(...values), spread = hi - lo || Math.max(Math.abs(hi), 1), pad = spread * Y_MARGIN;
  const step = 10 ** (Math.floor(Math.log10(spread + 2 * pad)) - 1);
  const down = Math.floor((lo - pad) / step) * step, up = Math.ceil((hi + pad) / step) * step, r = value => Math.round(value * 1e9) / 1e9;
  return [r(down), r(up)];
}

// ---- the Program writer (Brief 46, spec section 11) ------------------------------------------------------------------------------------------------------------------------------------
// Every placement decision comes from the build-schema: the layout id (its boxes are the config's), the mapping (scene px, y down: x_px = originPx[0] + x*pxPerUnit, y_px = originPx[1] - y*pxPerUnit), the fixed parts in units, each label beside its `near` part on
// its side, each arrow's lengthFactor and startAtEdge, the kind picture's parts, texts and ranges, the values and explanation in the given arrangement, the time. Computed parts come from the model's function through the mapping every frame.
// The writer has no judgment: no window from the reach, no search for a label's place, no wrapping of a note. It keeps ONE rule, once, for motion decoration: a label that would land on a part in a frame, and an arrow shorter than its dot's radius, are left out of that frame.
// Owner, 2026-12-03: the formula is not drawn on the card (the card's "Formula and assumptions" row holds it, interact-composition.js foldOut); the active explanation line is a headline row under the pictures; general parts (rect, a part's
// `when`, a dot's `mark`, a parts picture's axes and legend, text outputs) and step lines.
// -> { source, placed } ; `placed` is what the writer worked out from the config (boxes, the plot's measured geometry), for the host's manifest and the reports.
import CONFIG from './interact-card.config.json' with { type: 'json' };
import { VALUE_DOT, valueBoxes } from './interact-layout.js';
import { textWidthPx } from './interact-description-fit.js';
import { renderTutorDiagram } from './tutor-diagrams/TutorDiagram.js';
import { CONTRACT_LIMITS } from './explain-program/contract.js';
import { tablesOf } from './interact-blueprint-run.js';

const r2 = value => Math.round(value * 100) / 100;
const FRAME = [0, 0, CONFIG.scene.width, CONFIG.scene.height];
const labelWidth = text => Math.ceil(Math.max(String(text).length * CONFIG.text.bodySize * 0.6, textWidthPx(String(text), CONFIG.text.bodySize))) + 2;

// Where a label's text box is on one side of the extent `ext` = [x0, y0, x1, y1] of the part it is near (px, y down), at `gap` px; `side` is one of eight. The box is the text's ink and its estimate together (8 px clear of a line is the frame rule, the gap is that and 4 px).
// -> { x, y } (x the middle of the text, y the centre of its line: the text is drawn at y + 4.9) or null when the box is outside `bounds` or touches an obstacle ({ s: [x1, y1, x2, y2] } a segment kept 8 px away, a mark under 16 px not touched; { b: [xMin, yMin, xMax, yMax] } a box not touched).
export function labelAt(ext, w, side, gap, obstacles, bounds) {
  const up = 5.9, down = 10.8, cx = (ext[0] + ext[2]) / 2, cy = (ext[1] + ext[3]) / 2;
  const above = ext[1] - gap - down, below = ext[3] + gap + up, right = ext[2] + gap + w / 2, left = ext[0] - gap - w / 2, middle = cy - 2.45;
  const spot = { above: [cx, above], below: [cx, below], right: [right, middle], left: [left, middle], 'above-right': [right, above], 'above-left': [left, above], 'below-right': [right, below], 'below-left': [left, below] }[side];
  if (!spot) return null;
  const distance = (s, box) => {
    const a = { x: s[0], y: s[1] }, b = { x: s[2], y: s[3] }, inside = p => p.x >= box[0] && p.x <= box[2] && p.y >= box[1] && p.y <= box[3];
    if (inside(a) || inside(b)) return 0;
    const corners = [{ x: box[0], y: box[1] }, { x: box[2], y: box[1] }, { x: box[2], y: box[3] }, { x: box[0], y: box[3] }];
    const crosses = (p, q, r, t) => { const d = (q.x - p.x) * (t.y - r.y) - (q.y - p.y) * (t.x - r.x); if (!d) return false; const u = ((r.x - p.x) * (t.y - r.y) - (r.y - p.y) * (t.x - r.x)) / d, v = ((r.x - p.x) * (q.y - p.y) - (r.y - p.y) * (q.x - p.x)) / d; return u >= 0 && u <= 1 && v >= 0 && v <= 1; };
    if (corners.some((c, i) => crosses(a, b, c, corners[(i + 1) % 4]))) return 0;
    const onSegment = p => { const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy, u = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0; return Math.hypot(p.x - (a.x + u * dx), p.y - (a.y + u * dy)); };
    const toBox = p => Math.hypot(Math.max(box[0] - p.x, 0, p.x - box[2]), Math.max(box[1] - p.y, 0, p.y - box[3]));
    return Math.min(toBox(a), toBox(b), ...corners.map(onSegment));
  };
  const [x, y] = spot, box = [x - w / 2, y - up, x + w / 2, y + down];
  if (box[0] < bounds[0] || box[1] < bounds[1] || box[2] > bounds[2] || box[3] > bounds[3]) return null;
  const blocked = obstacles.some(o => (o.s ? distance(o.s, box) < (Math.hypot(o.s[2] - o.s[0], o.s[3] - o.s[1]) < 16 ? 1 : 9) : Math.min(box[2], o.b[2]) - Math.max(box[0], o.b[0]) > -1 && Math.min(box[3], o.b[3]) - Math.max(box[1], o.b[1]) > -1));
  return blocked ? null : { x, y };
}
// The width of a text the function returns (a label's textFrom), worked out in the Program each frame: the larger of 0.6 em a character and the per-character classes the card's text measure uses (card-facts.js), and 2 px.
export function widthOf(text) {
  let w = 0;
  for (const ch of String(text)) w += " .,:;!ilI'|’".includes(ch) ? 0.38 : 'MW@%&#mw'.includes(ch) ? 0.94 : ch.codePointAt(0) > 0x2ff ? 1.03 : 0.68;
  return Math.ceil(Math.max(String(text).length * 14 * 0.6, w * 14)) + 2;
}

// The card's boxes for a build-schema, all from the config: the pictures' boxes (a text area three rows tall takes the last picture row), the values and the explanation's `always` lines in the given arrangement, and the answer
// line (owner, 2026-12-03): the active case's text or `otherwise`, one headline row directly under the pictures; everything under the pictures moves down by that row and the frame grows by it. No cases and no `otherwise`: no
// headline. The formula has no place on the card (owner, 2026-12-03).
export function placeFromBuild(blueprint, build) {
  const layoutId = build.layout, slots = CONFIG.layouts[layoutId];
  if (!slots) throw Object.assign(new Error(`the build-schema names layout "${layoutId}", which the config does not have`), { code: 'layout_unknown' });
  const arrangement = build.texts.arrangement, ex = build.texts.explanation, columns = CONFIG.boxes.columns, grid = CONFIG.scene.grid;
  const lineCount = ex.always.length, answer = ex.cases.length > 0 || ex.otherwise !== undefined;
  let valueCount = build.texts.values.length, rowsTall = null;
  const capacity = tall => ({ values: tall === 2 ? 2 : 3, lines: Math.floor(columns.heights[tall].h / columns.lineHeight) });
  if (arrangement === 'columns') {
    if (!['wide', 'side-by-side', 'equal-split', 'stacked'].includes(layoutId)) throw Object.assign(new Error(`layout ${layoutId} has no columns arrangement`), { code: 'arrangement' });
    rowsTall = valueCount <= 2 && lineCount <= capacity(2).lines ? 2 : 3; // owner, 2026-12-02: no value is left out for lack of room any more (the text area grows below)
  }
  // the card grows to fit its text: every value and every explanation line is drawn; a text area with no room grows downward and the frame by exactly that height (nothing above moves)
  let grow = 0;
  const picture = slot => { const box = slots[slot]; if (!box) return null; const bottom = box[1] + box[3]; return arrangement === 'columns' && rowsTall === 3 && Math.abs(bottom - 311.2) < 0.5 ? [box[0], box[1], box[2], r2(box[3] - grid.rowHeight)] : box; };
  const centred = ([x, y, w, h]) => [x, r2(y + (h - CONFIG.boxes.valueHeight) / 2), w, CONFIG.boxes.valueHeight];
  const out = { layout: layoutId, arrangement, rowsTall, stage: picture('stage'), panel: picture('panel'), valueCount };
  if (arrangement === 'rows') {
    const boxes = valueBoxes(layoutId, valueCount), note = slots.note;
    Object.assign(out, {
      valueBoxes: boxes.map(entry => centred(entry.box)), valueDots: boxes.map(({ box: [x, y, , h] }) => [x + VALUE_DOT.centreX, r2(y + h / 2), VALUE_DOT.diameter]),
      explanation: { kind: 'box', box: layoutId === 'tall' ? note : layoutId === 'tall-with-panel' ? [note[0], r2(note[1] + note[3] - CONFIG.boxes.noteTwoLines), note[2], CONFIG.boxes.noteTwoLines] : centred(note) },
    });
    // the note box holds the first line; every further line is a bullet line of its own under the card, full width, the frame one line taller for each
    if (lineCount > 1) {
      const top = CONFIG.scene.height - CONFIG.scene.padding;
      out.explanation.more = { x: CONFIG.scene.padding + grid.inset + CONFIG.boxes.textClear, ys: Array.from({ length: lineCount - 1 }, (_, i) => r2(top + columns.lineHeight * (i + 0.5))) };
      grow = r2((lineCount - 1) * columns.lineHeight);
    }
  } else {
    // a text area that cannot hold every value (each in the slot it has at capacity) or every line grows downward by what is missing
    const cap = capacity(rowsTall), area = columns.heights[rowsTall], gap = CONFIG.boxes.valueGap, capSlot = (area.h - gap * (cap.values - 1)) / cap.values;
    const valuesHeight = valueCount <= cap.values ? area.h : valueCount * capSlot + gap * (valueCount - 1), linesHeight = lineCount <= cap.lines ? area.h : lineCount * columns.lineHeight;
    grow = r2(Math.max(valuesHeight, linesHeight) - area.h);
    const slot = (valuesHeight - gap * (valueCount - 1)) / valueCount, left = columns.textBox[0] + CONFIG.boxes.textClear;
    const boxes = Array.from({ length: valueCount }, (_, i) => { const top = area.y + i * (slot + CONFIG.boxes.valueGap); return { box: [columns.valuesBox[0], r2(top + (slot - CONFIG.boxes.valueHeight) / 2), columns.valuesBox[1], CONFIG.boxes.valueHeight], dot: [columns.valuesBox[0] + VALUE_DOT.centreX, r2(top + slot / 2), VALUE_DOT.diameter] }; });
    Object.assign(out, {
      valueBoxes: boxes.map(entry => entry.box), valueDots: boxes.map(entry => entry.dot),
      explanation: { kind: 'lines', x: left, ys: Array.from({ length: lineCount }, (_, i) => r2(area.y + columns.lineHeight * (i + 0.5))) },
    });
  }
  out.textGrow = grow;
  // the answer line: one headline row directly under the pictures, everything under them one row lower
  const bottom = Math.max(...[out.stage, out.panel].filter(Boolean).map(box => box[1] + box[3])), row = answer ? grid.rowHeight : 0;
  if (answer) {
    const down = y => (y >= bottom ? r2(y + row) : y);
    out.valueBoxes = out.valueBoxes.map(([x, y, w, h]) => [x, down(y), w, h]); out.valueDots = out.valueDots.map(([x, y, d]) => [x, down(y), d]);
    if (out.explanation.kind === 'box') { const [x, y, w, h] = out.explanation.box; out.explanation.box = [x, down(y), w, h]; if (out.explanation.more) out.explanation.more.ys = out.explanation.more.ys.map(down); }
    else out.explanation.ys = out.explanation.ys.map(down);
    out.answer = { x: CONFIG.scene.padding + grid.inset + CONFIG.boxes.textClear, y: r2(bottom + row / 2) };
  }
  out.frame = { width: CONFIG.scene.width, height: r2(CONFIG.scene.height + grow + row) };
  return out;
}

// What the host draws a kind picture with (the same shape as interact-layout.js figureOptions, which takes a layout's answers where this takes the build-schema's decisions): the picture's box, the 14 px sizes, the optional parts.
const figureOptionsOf = (box, parts) => ({ box: { width: box[2], height: box[3] }, sizes: { title: CONFIG.text.bodySize, heading: CONFIG.text.bodySize, body: CONFIG.text.bodySize, small: CONFIG.text.bodySize }, parts: { ...(parts ?? {}) } });

// The legend and the axes of a parts picture (owner, 2026-12-03), worked out once from the picture's box and the mapping. The legend: one pill per thing that has at least one drawn part, in the things' order, in the thing's colour
// with its label, as the graph's legend; drawn only when two or more things are drawn, in rows from the picture's top left. The axes: an x axis AXIS_BOTTOM_PX above the box's bottom and a y axis AXIS_LEFT_PX inside its
// left edge, tick numbers from the picture's own coordinate range (the mapping read backwards), the two titles. Both are boxes a label keeps off (`keepOff`).
// The legend's pills from the top left of a box at (x0, y0), `width` wide: each pill 22 px tall and its label's width and 16 px wide, 8 px apart, in rows that wrap at the box's width less 8 px, each row 26 px under the last.
// -> { pills: [{ label, box }], band } ; band is the height the legend takes at the top of the box (4 px above the first row, 4 px under the last). The Build measurements give the same band (interact-build-measure.js).
export const legendThings = (blueprint, parts = blueprint.pictures.main.parts.filter(part => part.type !== 'label')) => { const things = blueprint.things.filter(thing => parts.some(part => part.of === thing.id || part.rows?.some(row => row.of === thing.id))); return things.length >= 2 ? things : []; }; // a dots part's rows count as drawn
export function legendPills(labels, x0, y0, width) {
  const pills = [];
  let x = x0 + 8, y = y0 + 4;
  for (const label of labels) { const w = labelWidth(label) + 16; if (pills.length && x + w > x0 + width - 8) { x = x0 + 8; y += 26; } pills.push({ label, box: [r2(x), r2(y), w, 22] }); x += w + 8; }
  return { pills, band: pills.length ? r2(y - y0 + LEGEND_ROW_PX - 4) : 0 };
}
// A tick step of 1, 2 or 5 times a power of ten that cuts lo to hi into about five, and the range rounded outward to it: -> [lo', hi', step]. A range of one value is widened by 1 each side first.
export function tickRange(lo, hi) {
  if (!(hi - lo > 1e-9)) { lo -= 1; hi += 1; }
  const raw = (hi - lo) / 5, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map(factor => factor * mag).find(candidate => candidate >= raw - 1e-12);
  return [clean(Math.floor(lo / step + 1e-9) * step), clean(Math.ceil(hi / step - 1e-9) * step), step];
}
const ticksOf = (lo, hi, step) => { const out = []; for (let k = Math.round(lo / step); k <= Math.round(hi / step); k++) out.push(clean(k * step)); return out; };

// The mapping of a parts picture and what stands around it. A picture without axes takes the build-schema's mapping. A picture with axes is scaled by code (owner, 2026-12-03; Build sets no mapping for it): its range on each
// axis is the reach of every part over the sampled states (`reach`, interact-build-frames.js) rounded outward to the tick step, and it fills its box inside the axes' margins and under the legend's band, each axis at its own
// scale; a dot's radius is room in pixels round that range, never a wider range. -> { mapping, legend, axes, keepOff }
function pictureFrame(blueprint, main, parts, roles, stage, reach) {
  const [sx, sy, sw, sh] = stage, keepOff = [], things = legendThings(blueprint, parts), placedPills = legendPills(things.map(thing => thing.label), sx, sy, sw);
  const legend = placedPills.pills.map((pill, k) => ({ id: `legend.${k}`, box: pill.box, text: pill.label, role: roles.things[things[k].id] }));
  const top = r2(sy + placedPills.band);
  if (legend.length) keepOff.push([sx, sy, sx + sw, top]);
  const named = blueprint.pictures.main.axes;
  if (!named) {
    if (!main.mapping) throw Object.assign(new Error('the build-schema gives the parts picture no mapping; a picture without axes needs one'), { code: 'mapping' });
    return { mapping: main.mapping, legend, axes: null, keepOff };
  }
  if (!reach) throw Object.assign(new Error('a parts picture with axes is scaled from the reach of its parts, and none was measured'), { code: 'reach' });
  const left = sx + AXIS_LEFT_PX, right = sx + sw - 12, base = sy + sh - AXIS_BOTTOM_PX, high = top + 24, unit = blueprint.pictures.main.unit ? { unit: blueprint.pictures.main.unit } : {};
  const pad = Math.max(4, ...parts.filter(part => part.type === 'dot').map(part => (DOT_NAMED_PX[part.size] ?? DOT_MAX_PX) / 2 + 2));
  const [x0, x1, xStep] = tickRange(reach.minX, reach.maxX), [y0, y1, yStep] = tickRange(reach.minY, reach.maxY);
  const kx = (right - left - 2 * pad) / (x1 - x0), ky = (base - high - 2 * pad) / (y1 - y0), r4 = value => Math.round(value * 1e4) / 1e4;
  const mapping = { pxPerUnit: r4(kx), pxPerUnitY: r4(ky), originPx: [r4(left + pad - x0 * kx), r4(base - pad + y0 * ky)] };
  const axes = [
    { id: 'axis.x', x: left, y: base, length: r2(right - left), orientation: 'x', min: clean(x0 - pad / kx), max: clean(x1 + pad / kx), ticks: ticksOf(x0, x1, xStep), label: named.x.label, ...unit },
    { id: 'axis.y', x: left, y: base, length: r2(base - high), orientation: 'y', min: clean(y0 - pad / ky), max: clean(y1 + pad / ky), ticks: ticksOf(y0, y1, yStep), label: named.y.label, ...unit },
  ];
  keepOff.push([sx, sy, left, sy + sh], [sx, base, sx + sw, sy + sh], [sx, high - 24, r2(left + labelWidth(named.y.label)), high]);
  return { mapping, legend, axes, keepOff };
}

// The number and flag outputs the Program reports as its frame's quantities (the job's headless run reads them). The contract takes at most CONTRACT_LIMITS.quantities (32) and a function may have 48 outputs with the limits
// off (job ej_5debac4c77ea43f39d2e681345352756: 34, every frame refused), so the outputs the card draws or reads come first: the parts', the values', the graph's and the cases' flags.
export function quantityIdsOf(blueprint) {
  const read = new Set([...blueprint.pictures.main.parts.flatMap(outputsOfPart), ...blueprint.values.map(entry => entry.value), ...(blueprint.pictures.panel?.series.map(series => series.value) ?? []), ...blueprint.explanation.cases.map(entry => entry.when)]);
  const ids = blueprint.math.outputs.filter(output => output.kind === 'number' || output.kind === 'flag').map(output => output.id);
  return [...ids.filter(id => read.has(id)), ...ids.filter(id => !read.has(id))].slice(0, CONTRACT_LIMITS.quantities);
}

// the guest part of the Program: the model's function embedded as written inside a wrapper that hides everything of ours, then our own evaluate
// seriesKinds: 'line' or 'step' for each graph series (stepSeries, decided when the card is built, interact-build-frames.js); a card without it draws lines, as before. reach: { minX, maxX, minY, maxY } of the parts over the
// sampled states, which scales a parts picture with axes (pictureFrame).
export function programFromBuild({ blueprint, buildSchema: build, yRange: sampledRange = null, seriesKinds = null, reach = null }) {
  const placed = placeFromBuild(blueprint, build), main = build.pictures.main, panelBuild = build.pictures.panel, roles = rolesOf(blueprint);
  if (main.type !== 'parts') throw Object.assign(new Error('the main picture is a kind picture; the writer draws a parts picture there'), { code: 'main_kind' });
  const fixed =Object.fromEntries(main.fixedParts.map(part => [part.id, part])), arrows = Object.fromEntries(main.arrows.map(entry => [entry.id, entry]));
  const dropped = new Set(main.dropped.map(entry => entry.id)), bpParts = blueprint.pictures.main.parts, byId = Object.fromEntries(bpParts.map(part => [part.id, part]));
  const roleOf = part => (part.of ? roles.things[part.of] : 'neutral');
  // the drawn parts: the blueprint's non-label parts, a fixed part with the build-schema's coordinates; an arrow's label is the label entry that carries its id. Rects first: they are drawn behind the lines and dots.
  const labelOf = Object.fromEntries(main.labels.map(entry => [entry.id, entry]));
  const drawn = bpParts.filter(part => part.type !== 'label' && !dropped.has(part.id)), shown = [...drawn.filter(part => part.type === 'rect'), ...drawn.filter(part => part.type !== 'rect')];
  // a coordinate Build gives a fixed part is a number or the id of a number output of the lesson; any other id would draw nothing a frame can hold, so it is refused here with a sentence Build's repair can act on
  const numbers = new Set(blueprint.math.outputs.filter(output => output.kind === 'number').map(output => output.id));
  for (const own of main.fixedParts) for (const key of ['from', 'to', 'at']) for (const entry of own[key] ?? []) if (typeof entry === 'string' && !numbers.has(entry)) throw Object.assign(new Error(`fixedParts gives \`${own.id}\` the coordinate \`${entry}\`, which is not a number output of the lesson; use a number or one of its number outputs`), { code: 'fixed_coordinate' });
  const parts = shown.map(part => {
    const own = fixed[part.id] ?? {}, out = { type: part.type, id: part.id, role: roleOf(part) };
    for (const key of ['from', 'to', 'at', 'size']) if (part[key] !== undefined) out[key] = own[key] ?? part[key];
    // a dots part's rows: placed by code from their typed at (Build places none), each in its thing's role
    if (part.type === 'dots') Object.assign(out, { rows: part.rows.map(row => ({ at: row.at, role: roles.things[row.of] ?? 'neutral', ...(row.mark ? { mark: row.mark } : {}) })), ...(part.shown !== undefined ? { shown: part.shown } : {}), ...(part.thingFrom !== undefined ? { thingFrom: part.thingFrom } : {}) });
    if (part.when !== undefined) out.when = part.when;
    if (part.mark !== undefined) out.mark = part.mark;
    if (part.type === 'arrow') Object.assign(out, { factor: arrows[part.id]?.lengthFactor ?? 1, edge: arrows[part.id]?.startAtEdge === true });
    return out;
  });
  const labels = main.labels.filter(entry => ['label', 'arrow'].includes(byId[entry.id]?.type) && !dropped.has(entry.id)).map(entry => {
    const part = byId[entry.id], from = part.type === 'label' ? part.textFrom : undefined;
    return { id: entry.id, object: part.type === 'label' ? `part.${entry.id}` : `part.${entry.id}.label`, near: entry.near, side: entry.side, text: entry.text, role: roleOf(part), width: labelWidth(entry.text), ...(from !== undefined ? { from } : {}), ...(part.type === 'label' && part.when !== undefined ? { when: part.when } : {}) };
  });
  const around = pictureFrame(blueprint, main, drawn, roles, placed.stage, reach), mapping = around.mapping;
  // the graph
  let plot = null, plotGeometry = null, figure = null;
  const panel = blueprint.pictures.panel;
  if (panel && panelBuild) {
    if (panelBuild.type !== 'kind' || panelBuild.kind !== 'coordinate-plot') throw Object.assign(new Error('the writer draws a coordinate-plot in the panel'), { code: 'panel_kind' });
    const over = panel.x.over, input = blueprint.inputs.find(entry => entry.id === over), ranges = panelBuild.ranges ?? {};
    const xRange = ranges.x ?? (over === 'time' ? [0, build.time.duration ?? blueprint.time.duration] : [input.min, input.max]), yRange = ranges.y ?? sampledRange;
    if (!yRange) throw Object.assign(new Error('the build-schema gives no y range and none was measured'), { code: 'y_range' });
    const shown = panelBuild.parts?.title !== false, labelsShown = panelBuild.texts?.labels ?? [];
    plot = { title: panelBuild.texts?.title ?? panel.title, showTitle: shown, over, x: { label: panel.x.label, unit: panel.x.unit }, y: { label: panel.y.label, unit: panel.y.unit }, xRange, yRange,
      series: panel.series.map((entry, k) => ({ value: entry.value, label: labelsShown[k] ?? entry.label, role: roles.series.find(item => item.value === entry.value)?.role ?? 'neutral', ...(seriesKinds?.[k] === 'step' ? { kind: 'step' } : {}) })) };
    // a graph over a control that has no more values than the Program samples is sampled at the control's own values, so its marker always sits on a sample (owner, 2026-12-03); no evaluation is added to a frame
    if (input && !ranges.x) {
      const count = Math.floor((input.max - input.min) / input.step + 1e-9) + 1, own = Array.from({ length: count }, (_, k) => clean(input.min + k * input.step));
      if (own.at(-1) < input.max) own.push(input.max);
      if (own.length >= 2 && own.length <= PROGRAM_GRAPH_SAMPLES) plot.xs = own;
    }
    figure = { at: [placed.panel[0], placed.panel[1]], w: placed.panel[2], h: placed.panel[3] };
    const rendered = renderTutorDiagram(specOf(plot, plot.series.map(() => ({ x: [xRange[0], xRange[1]], y: [yRange[0], yRange[1]] }))), figure.w, figureOptionsOf(placed.panel, panelBuild.parts));
    const g = rendered.geometry; plotGeometry = { plotArea: g.plotArea, x: g.x, y: g.y, min: rendered.min };
  }
  const values = build.texts.values.slice(0, placed.valueCount).map((entry, k) => {
    const value = blueprint.values.find(candidate => candidate.value === entry.id);
    return { value: entry.id, label: entry.label, unit: value?.unit ?? '', decimals: entry.decimals ?? value?.decimals ?? DEFAULT_DECIMALS, box: placed.valueBoxes[k], dot: placed.valueDots[k], role: value ? roleOf({ of: value.of }) : 'neutral' };
  });
  const ex = build.texts.explanation;
  // a case's line: the build-schema's (shortened) text, or its text output when the blueprint's case has textFrom
  const cases = blueprint.explanation.cases.map((entry, k) => ({ when: entry.when, ...(entry.textFrom !== undefined ? { from: entry.textFrom } : { text: ex.cases[k]?.when === entry.when ? ex.cases[k].text : entry.text }) }));
  const P = {
    duration: blueprint.time.mode === 'none' ? 0 : build.time.duration ?? blueprint.time.duration, defaults: Object.fromEntries(blueprint.inputs.map(entry => [entry.id, entry.default])), mapping, parts, labels, plot,
    always: ex.always, cases, otherwise: ex.otherwise, quantityIds: quantityIdsOf(blueprint),
    ...(bpParts.some(part => part.type === 'dots') ? { tables: tablesOf(blueprint), thingRoles: blueprint.things.map(thing => roles.things[thing.id] ?? 'neutral') } : {}),
  };
  const L = { stageBounds: [placed.stage[0], placed.stage[1], placed.stage[0] + placed.stage[2], placed.stage[1] + placed.stage[3]], figure, plotGeometry, values, explanation: placed.explanation, bullet: CONFIG.boxes.columns.bullet,
    answer: placed.answer ?? null, legend: around.legend, axes: around.axes, keepOff: around.keepOff };
  return { source: programSource(blueprint.math.code, { P, L, frame: placed.frame }), placed: { ...placed, plotGeometry, dropped: [...dropped], mapping, ...(around.axes ? { axes: around.axes.map(({ min, max, ticks }) => ({ min, max, ticks })) } : {}) } };
}

function programSource(code, data) {
  // the Program must fit the contract's 16 KiB with the limits on: the code of a general block (a rect, a label's text output, a step line, the axes, the legend) is written only into a card that uses it
  const has = { dots: !!data.P.tables, rect: data.P.parts.some(part => part.type === 'rect'), from: data.P.labels.some(label => label.from !== undefined), step: !!data.P.plot?.series.some(entry => entry.kind === 'step'), axes: !!data.L.axes, legend: data.L.legend.length > 0 };
  const helpers = { keepIndices, curveOf, specOf, splineAt, ...(has.step ? { stepAt } : {}), diameterOf, labelAt, ...(has.from ? { widthOf } : {}), ...(data.L.answer ? { boldLine } : {}) };
  // A Worker bundle (esbuild keepNames) wraps the helper functions in __name(...) calls that toString() carries into the guest text; the guest gets the same no-op the bundler's own helper is.
  const text = `const __name = target => target;
const compute = (function (sdk, P, L, evaluate, keepIndices, curveOf, specOf, splineAt, stepAt, diameterOf, labelAt, widthOf, boldLine) {
${code}
;
return compute;
})(undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined);
const P = ${JSON.stringify(data.P)}, L = ${JSON.stringify(data.L)}, NAMED = ${JSON.stringify(DOT_NAMED_PX)};
${Object.entries(helpers).map(([name, fn]) => `const ${name} = ${fn.toString()};`).join('\n')}
const grid = (a, b, n) => { const out = []; for (let k = 0; k < n; k++) out.push(a + (b - a) * k / (n - 1)); return out; };
const X = x => P.mapping.originPx[0] + x * P.mapping.pxPerUnit, Y = y => P.mapping.originPx[1] - y * (P.mapping.pxPerUnitY ?? P.mapping.pxPerUnit);
export function evaluate({ inputs, time }) {
  // the dots parts' rows go in first (owner, 2026-12-03): the function reads them as inputs.<id>, the rows typed once in the blueprint
  const t = Math.min(Math.max(time || 0, 0), P.duration), set = { ${has.dots ? '...P.tables, ' : ''}...P.defaults, ...inputs }, out = compute(set, t), objects = [];
  // a part with a when flag is drawn only while that flag is true
  const num = v => (typeof v === 'number' ? v : out[v]), on = part => part.when === undefined || out[part.when] === true, extents = {}, obstacles = L.keepOff.map(b => ({ b }));
  const dots = P.parts.filter(part => part.type === 'dot' && on(part)).map(part => ({ x: X(num(part.at[0])), y: Y(num(part.at[1])), r: diameterOf(part.size, out, NAMED, ${DOT_MIN_PX}, ${DOT_MAX_PX}) / 2 }));
${has.axes ? `  L.axes.forEach(axis => objects.push(sdk.axis(axis.id, axis)));
` : ''}  for (const part of P.parts) {
    if (!on(part)) continue;
    const id = 'part.' + part.id, opts = { role: part.role };${has.rect ? `
    // a rect is background (owner, 2026-12-03): a pale wash in its thing's colour behind the lines and dots, drawn as one stroke run back and forth across it every ${RECT_ROW_PX} px, so a label or a mark may sit on it
    // (the frame rules keep a text off a box, not off a stroke)
    if (part.type === 'rect') {
      const ax = num(part.at[0]), ay = num(part.at[1]), x1 = X(ax), y1 = Y(ay), x2 = X(ax + num(part.size[0])), y2 = Y(ay + num(part.size[1])), x = Math.min(x1, x2), y = Math.min(y1, y2), w = Math.abs(x2 - x1), h = Math.abs(y2 - y1);
      if (w > 0 && h > 0) { const rows = Math.max(1, Math.round(h / ${RECT_ROW_PX})), run = []; for (let k = 0; k < rows; k++) { const yy = y + (k + 0.5) * h / rows, a = [x + Math.min(0.75, w / 2), yy], b = [x + w - Math.min(0.75, w / 2), yy]; run.push(...(k % 2 ? [b, a] : [a, b])); } objects.push(sdk.polyline(id, run, { role: part.role, opacity: ${RECT_OPACITY} })); extents[part.id] = [x, y, x + w, y + h]; }
    }
    else` : ''}
    if (part.type === 'line') { const x1 = X(num(part.from[0])), y1 = Y(num(part.from[1])), x2 = X(num(part.to[0])), y2 = Y(num(part.to[1])); objects.push(sdk.polyline(id, [[x1, y1], [x2, y2]], opts)); extents[part.id] = [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)]; obstacles.push({ s: [x1, y1, x2, y2] }); }
    else if (part.type === 'arrow') {
      // the arrow's tip is lengthFactor of the way along what the lesson computes; startAtEdge: from a dot's centre it starts at the dot's edge plus ${ARROW_DOT_GAP_PX} px; short of the dot's radius it is left out of this frame (motion decoration)
      let x1 = X(num(part.from[0])), y1 = Y(num(part.from[1])), x2 = X(num(part.to[0])), y2 = Y(num(part.to[1]));
      x2 = x1 + (x2 - x1) * part.factor; y2 = y1 + (y2 - y1) * part.factor;
      const whole = Math.hypot(x2 - x1, y2 - y1), dot = part.edge ? dots.find(d => Math.abs(d.x - x1) < 0.01 && Math.abs(d.y - y1) < 0.01) : null;
      if (dot) { if (whole < dot.r + ${ARROW_DOT_GAP_PX} + 1) continue; x1 += (x2 - x1) / whole * (dot.r + ${ARROW_DOT_GAP_PX}); y1 += (y2 - y1) / whole * (dot.r + ${ARROW_DOT_GAP_PX}); }
      const length = Math.hypot(x2 - x1, y2 - y1);
      // the head is the composed theme's: 12 px long, 4 px either side of the shaft, drawn as an open V of two strokes from the tip
      let head = null, wings = null;
      if (length) { const dx = (x2 - x1) / length, dy = (y2 - y1) / length, back = Math.min(12, length), bx = x2 - dx * back, by = y2 - dy * back; wings = [[bx - dy * 4, by + dx * 4], [x2, y2], [bx + dy * 4, by - dx * 4]]; head = [Math.min(...wings.map(p => p[0])), Math.min(...wings.map(p => p[1])), Math.max(...wings.map(p => p[0])), Math.max(...wings.map(p => p[1]))]; }
      // motion decoration, the same rule: an arrowhead that would land on a dot's box (the frame rules take a circle by its box) is left out of this frame
      if (head && dots.some(d => Math.min(head[2], d.x + d.r) - Math.max(head[0], d.x - d.r) > 0 && Math.min(head[3], d.y + d.r) - Math.max(head[1], d.y - d.r) > 0)) continue;
      objects.push(sdk.polyline(id, [[x1, y1], [x2, y2]], opts)); if (wings) objects.push(sdk.polyline(id + '.head', wings, opts)); extents[part.id] = [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)]; obstacles.push({ s: [x1, y1, x2, y2] });
      if (head) obstacles.push({ b: head });
    }
    // a dot's mark (1 or 2 characters) is the circle's own text, drawn centred in it
${has.dots ? `    // a dots part: each row that is on and shown is a small dot at its typed at, in its thing's role (or the thing its thingFrom value picks), with its mark
    else if (part.type === 'dots') {
      const shown = part.shown === undefined ? null : out[part.shown], pick = part.thingFrom === undefined ? null : out[part.thingFrom], d = NAMED.small, box = [Infinity, Infinity, -Infinity, -Infinity];
      part.rows.forEach((row, k) => { if (shown && shown[k] === 0) return; const x = X(row.at[0]), y = Y(row.at[1]), role = pick ? P.thingRoles[pick[k]] ?? row.role : row.role; objects.push(sdk.circle(id + '.' + k, x, y, d, row.mark ? { role, text: row.mark } : { role })); const b = [x - d / 2, y - d / 2, x + d / 2, y + d / 2]; obstacles.push({ b }); box[0] = Math.min(box[0], b[0]); box[1] = Math.min(box[1], b[1]); box[2] = Math.max(box[2], b[2]); box[3] = Math.max(box[3], b[3]); });
      if (box[0] < Infinity) extents[part.id] = box;
    }
` : ''}    else if (part.type === 'dot') { const x = X(num(part.at[0])), y = Y(num(part.at[1])), d = diameterOf(part.size, out, NAMED, ${DOT_MIN_PX}, ${DOT_MAX_PX}); objects.push(sdk.circle(id, x, y, d, part.mark ? { role: part.role, text: part.mark } : opts)); extents[part.id] = [x - d / 2, y - d / 2, x + d / 2, y + d / 2]; obstacles.push({ b: extents[part.id] }); }
    else if (part.type === 'trace' && t > 0) {
      const n = Math.min(${PROGRAM_TRACE_POINTS - 1}, Math.max(1, Math.round(t / P.duration * ${PROGRAM_TRACE_POINTS - 1}))), points = [];
      for (let k = 0; k <= n; k++) { const o = compute(set, t * k / n); points.push([X(o[part.at[0]]), Y(o[part.at[1]])]); }
      objects.push(sdk.polyline(id, points, opts)); extents[part.id] = [Math.min(...points.map(p => p[0])), Math.min(...points.map(p => p[1])), Math.max(...points.map(p => p[0])), Math.max(...points.map(p => p[1]))];
    }
  }
  // each label stands beside the part it is near, on its side; one that would land on a part in this frame is left out of this frame. A label's text may come from a text output (textFrom).
  for (const label of P.labels) {
    if (!on(label)) continue;
    const ext = extents[label.near]; if (!ext) continue;
    const ${has.from ? 'text = label.from === undefined ? label.text : out[label.from], width = label.from === undefined ? label.width : widthOf(text)' : 'text = label.text, width = label.width'};
    // the side Build chose first; where that is taken in this frame, the other sides (four, then the diagonals), at ${LABEL_GAPS_PX[0]} px, then at ${LABEL_GAPS_PX[1]} px (owner, 2026-12-03: nothing is left out
    // silently, and Build cannot see where a picture scaled by code puts its parts)
    let spot = null;
    for (const gap of ${JSON.stringify(LABEL_GAPS_PX)}) { for (const side of [label.side, 'above', 'below', 'right', 'left', 'above-right', 'above-left', 'below-right', 'below-left']) { spot = labelAt(ext, width, side, gap, obstacles, L.stageBounds); if (spot) break; } if (spot) break; }
    if (!spot) continue;
    objects.push(sdk.text(label.object, spot.x, spot.y + 4.9, text, { align: 'middle', role: label.role }));
    obstacles.push({ b: [spot.x - width / 2, spot.y - 5.9, spot.x + width / 2, spot.y + 10.8] });
  }
${has.legend ? `  // the legend of the parts picture: one pill per thing in its colour, as the graph's legend
  L.legend.forEach(entry => objects.push(sdk.box(entry.id, entry.box[0], entry.box[1], entry.box[2], entry.box[3], { role: entry.role, text: entry.text })));
` : ''}  if (P.plot) {
    const plot = P.plot, over = plot.over, xs = plot.xs ?? (over === 'time' ? grid(0, P.duration, ${PROGRAM_GRAPH_SAMPLES}) : grid(plot.xRange[0], plot.xRange[1], ${PROGRAM_GRAPH_SAMPLES})), nowX = over === 'time' ? t : set[over];
    const rows = xs.map(x => (over === 'time' ? compute(set, x) : compute({ ...set, [over]: x }, t))), curves = plot.series.map(entry => curveOf(xs, rows.map(row => row[entry.value]), plot.yRange, ${KEPT_SAMPLES}));${has.step ? `
    // a step line (owner, 2026-12-03): the plot keeps the series as its two end points, marked as a line's ends are, and the Program draws the staircase itself through every sample, as one stroke clipped to the plot
    // area, so it shows any number of levels (the plot takes at most ${KEPT_SAMPLES} samples a series, and a staircase has two corners a level)
    const levels = plot.series.map(entry => rows.map(row => Math.min(plot.yRange[1], Math.max(plot.yRange[0], row[entry.value]))));
    // its two ends, each given more than once: the plot prints every value of a single series of 8 samples or fewer (tutor-diagrams/ml-plot-layouts.js PLOT_VALUE_LABEL_MAX_SAMPLES), so 9 samples mark the two ends and print nothing
    plot.series.forEach((entry, k) => { if (entry.kind === 'step') { const a = levels[k][0], b = levels[k][levels[k].length - 1], x0 = xs[0], x1 = xs[xs.length - 1]; curves[k] = { x: [x0, x0, x0, x0, x0, x1, x1, x1, x1], y: [a, a, a, a, a, b, b, b, b] }; } });` : ''}
    objects.push(sdk.diagram(specOf(plot, curves), { x: L.figure.at[0], y: L.figure.at[1], w: L.figure.w }));
    const G = L.plotGeometry, A = G.plotArea, F = { left: L.figure.at[0] + A.left, right: L.figure.at[0] + A.right, top: L.figure.at[1] + A.top, bottom: L.figure.at[1] + A.bottom };
    const xPx = x => F.left + (x - G.x.min) / (G.x.max - G.x.min) * (F.right - F.left), nowPx = xPx(nowX), yPx = y => F.top + (G.y.max - y) / (G.y.max - G.y.min) * (F.bottom - F.top);${has.step ? `
    plot.series.forEach((entry, k) => { if (entry.kind !== 'step') return; const ys = levels[k], points = [[xPx(xs[0]), yPx(ys[0])]]; for (let i = 1; i < xs.length; i++) { if (ys[i] !== ys[i - 1]) points.push([xPx(xs[i]), yPx(ys[i - 1])]); points.push([xPx(xs[i]), yPx(ys[i])]); } objects.push(sdk.polyline('step.' + k, points, { role: entry.role, clip: { x: F.left, y: F.top, w: F.right - F.left, h: F.bottom - F.top } })); });` : ''}
    objects.push(sdk.line('now', nowPx, F.top, nowPx, F.bottom, { role: 'neutral' }));
    plot.series.forEach((entry, k) => objects.push(sdk.circle('dot.' + k, nowPx, yPx(${has.step ? "entry.kind === 'step' ? stepAt(xs, levels[k], nowX) : splineAt(curves[k].x, curves[k].y, nowX)" : 'splineAt(curves[k].x, curves[k].y, nowX)'}), ${DOT_MIN_PX}, { role: entry.role })));
  }
  L.values.forEach((entry, k) => {
    const unit = !entry.unit ? '' : entry.unit === '°' || entry.unit === '%' ? entry.unit : ' ' + entry.unit;
    objects.push(sdk.box('value.' + k, entry.box[0], entry.box[1], entry.box[2], entry.box[3], { role: 'neutral', text: entry.label + ': ' + out[entry.value].toFixed(entry.decimals) + unit }), sdk.circle('chip.' + k, entry.dot[0], entry.dot[1], entry.dot[2], { role: entry.role }));
  });
  // the answer line: the first case whose flag is true (its text, or its text output's value), else otherwise, as one headline row under the pictures; the always lines stay bullets
  const hit = P.cases.find(entry => out[entry.when] === true), answer = hit ? (hit.from === undefined ? hit.text : out[hit.from]) : P.otherwise, lines = P.always;
  if (L.answer && answer !== undefined) objects.push(sdk.math('answer', L.answer.x, L.answer.y + 5.25, boldLine(answer), { align: 'start', role: 'neutral' }));
  if (L.explanation.kind === 'box') { if (lines.length) objects.push(sdk.box('note', L.explanation.box[0], L.explanation.box[1], L.explanation.box[2], L.explanation.box[3], { role: 'neutral', text: lines[0] })); }${data.L.explanation.more ? `
  if (L.explanation.kind === 'box') L.explanation.more.ys.forEach((cy, k) => { if (lines[k + 1] !== undefined) objects.push(sdk.text('line.' + (k + 1), L.explanation.more.x, cy + 4.9, L.bullet + lines[k + 1], { align: 'start', role: 'neutral' })); });` : ''}
  else L.explanation.ys.forEach((cy, k) => { if (lines[k] !== undefined) objects.push(sdk.text('line.' + k, L.explanation.x, cy + 4.9, L.bullet + lines[k], { align: 'start', role: 'neutral' })); });
  const quantities = {};
  for (const id of P.quantityIds) quantities[id] = typeof out[id] === 'boolean' ? (out[id] ? 1 : 0) : out[id];
  return { frame: sdk.frame(objects, { width: ${data.frame.width}, height: ${data.frame.height} }), quantities };
}`;
  // brief 46: the Program must fit the contract's 16 KiB and a Worker bundle prints the helper functions with deeper indentation and keeps comments; everything after the model's function is stripped of comment lines and indentation (the model's own code is not touched)
  const at = text.lastIndexOf('\nconst P = ');
  return text.slice(0, at) + text.slice(at).replace(/^[ \t]*\/\/.*\n/gm, '').replace(/^[ \t]+/gm, '');
}
