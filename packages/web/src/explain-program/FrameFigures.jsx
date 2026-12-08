import { Children, cloneElement } from 'react';
import { FIGURE_BAND } from './contract.js';
import { LANE_AXIS_X, LANE_INSET } from './frame-look.js';
import { renderInteractiveDiagram, renderTutorDiagram } from '../tutor-diagrams/TutorDiagram.js';
import { plotTicks } from '../tutor-diagrams/plot-ticks.js';
import { FILLED_INK, PALETTE, connector, label, lineHeight, textWidth } from '../tutor-diagrams/primitives.js';
import { TEACHING as T, TEACHING_ACCENT, TEACHING_SERIES, TEACHING_TEXT, teachingConnector } from '../tutor-diagrams/teaching-theme.js';

// The semantic figures of a program frame (contract.js: axis, plot, diagram) drawn the way the written card draws them, for the composed /interactive card only (AnimatedScene.jsx,
// interact mode; the /animation frame draws nothing for these types, and validateScene refuses them there). Tick placement is the written plots' own (plot-ticks.js), tick labels and
// titles use the written card's text classes (13 px and 14 px bold), lines and arrowheads are the written connector (primitives.js), series colours are TEACHING_SERIES.
// Pure of any scene state: a figure is drawn from its own spec, in frame coordinates, so it scales with the frame like every other object.

const TICK = TEACHING_TEXT.caption.size, TITLE = TEACHING_TEXT.heading.size, TICK_LEN = 5;
const titleOf = (name, unit) => (unit ? `${name} (${unit})` : name);
const tickHeight = ticks => Math.max(1, ...ticks.map(tick => tick.lines.length)) * lineHeight(TICK);
const fromValues = (values, position) => values.map(value => ({ at: position(value), lines: [String(value)], anchor: 'middle' }));

// A value to a position: min at `start`, max at `end` (the y direction is the caller's: pass the larger pixel first).
const linear = ({ min, max }, start, end) => value => start + ((value - min) / (max - min)) * (end - start);

export function AxisFigure({ spec, id }) {
  const { orientation, x0, y0, length, label: name, unit, min, max } = spec;
  const horizontal = orientation === 'x';
  const position = horizontal ? linear({ min, max }, x0, x0 + length) : linear({ min, max }, y0, y0 - length);
  const ticks = spec.ticks ? fromValues(spec.ticks, position) : plotTicks({ min, max }, position, { horizontal, labelWidth: FIGURE_BAND.y - TICK_LEN - 12 });
  const title = titleOf(name, unit);
  const parts = [connector(horizontal ? [[x0, y0], [x0 + length, y0]] : [[x0, y0], [x0, y0 - length]], { arrow: true })];
  for (const { at, lines, anchor } of ticks) {
    parts.push(connector(horizontal ? [[at, y0], [at, y0 + TICK_LEN]] : [[x0 - TICK_LEN, at], [x0, at]], { arrow: false }));
    parts.push(horizontal ? label(lines, at, y0 + TICK_LEN + 4 + tickHeight(ticks) / 2, { anchor, size: TICK })
      : label(lines, x0 - TICK_LEN - 4, at, { anchor: 'end', size: TICK }));
  }
  parts.push(horizontal ? label(title, x0 + length, y0 + TICK_LEN + 4 + tickHeight(ticks) + 14, { anchor: 'end', size: TITLE, weight: 700 })
    : label(title, x0 - FIGURE_BAND.y + 4, y0 - length - 18, { anchor: 'start', size: TITLE, weight: 700 }));
  return <g data-frame-figure="axis" data-axis={id} role="img" aria-label={`${title}, ${min} to ${max}`}>{parts.map((part, index) => cloneElement(part, { key: index }))}</g>;
}

// The plot area inside the plot box: room on the left for the widest y tick label, 22 px above for the y title (and a legend row when there is more than one series), room below for the
// tick labels and the x title.
export function plotArea({ x, y, w, h, axes, series }) {
  const yRange = axes.y, xRange = axes.x;
  const yLabels = [yRange.min, yRange.max].map(value => textWidth(String(value), TICK));
  const left = x + Math.max(40, Math.ceil(Math.max(...yLabels)) + 18);
  const top = y + (series.length > 1 ? 44 : 24);
  const right = x + w - 16;
  const bottom = y + h - (lineHeight(TICK) + 8 + 24);
  return { left, top, right, bottom, xRange, yRange };
}

const stepPoints = points => points.flatMap((point, index) => (index === 0 ? [point] : [[point[0], points[index - 1][1]], point]));

export function PlotFigure({ spec, box, id }) {
  const { axes, series } = spec;
  const { left, top, right, bottom } = plotArea({ ...box, axes, series });
  const px = linear(axes.x, left, right), py = linear(axes.y, bottom, top);
  const xTicks = plotTicks(axes.x, px, { horizontal: true }), yTicks = plotTicks(axes.y, py, { labelWidth: left - box.x - 12 });
  const xTitle = titleOf(axes.x.label, axes.x.unit), yTitle = titleOf(axes.y.label, axes.y.unit);
  const parts = [<rect key="area" x={left} y={top} width={right - left} height={bottom - top} fill={T.surface} stroke={T.line} strokeWidth="1" data-frame-plot-area="" />];
  xTicks.forEach(({ at }, index) => parts.push(cloneElement(teachingConnector([[at, top], [at, bottom]], { dashed: true }), { key: `gx${index}` })));
  yTicks.forEach(({ at, lines, anchor }, index) => {
    parts.push(cloneElement(teachingConnector([[left, at], [right, at]], { dashed: true }), { key: `gy${index}` }));
    parts.push(cloneElement(label(lines, left - 8, at, { anchor, size: TICK, fill: T.muted }), { key: `ty${index}` }));
  });
  const xHeight = tickHeight(xTicks);
  xTicks.forEach(({ at, lines, anchor }, index) => parts.push(cloneElement(label(lines, at, bottom + 8 + xHeight / 2, { anchor, size: TICK, fill: T.muted }), { key: `tx${index}` })));
  parts.push(cloneElement(label(xTitle, right, bottom + 8 + xHeight + 14, { anchor: 'end', size: TITLE, weight: 600, fill: T.muted }), { key: 'xt' }));
  parts.push(cloneElement(label(yTitle, box.x + 4, box.y + 12, { anchor: 'start', size: TITLE, weight: 600, fill: T.muted }), { key: 'yt' }));
  let legendRight = right;
  series.forEach((entry, index) => {
    const color = TEACHING_SERIES[index];
    const mapped = entry.points.map(point => [px(point.x), py(point.y)]);
    // A scatter series of ONE point is the current point: a process-blue dot with dashed blue guides to both axes (the written card's moving marker).
    if (entry.kind === 'scatter' && mapped.length === 1) {
      const [cx, cy] = mapped[0], guide = points => cloneElement(connector(points, { arrow: false, dashed: true }), { stroke: T.blue });
      parts.push(cloneElement(guide([[cx, cy], [cx, bottom]]), { key: `s${index}gx` }), cloneElement(guide([[left, cy], [cx, cy]]), { key: `s${index}gy` }));
      parts.push(<circle key={`s${index}d`} cx={cx} cy={cy} r="6" fill={PALETTE.process} stroke={FILLED_INK} strokeWidth="1.3" data-frame-series={entry.label} data-frame-current="" />);
    } else if (entry.kind === 'scatter') mapped.forEach(([cx, cy], dot) => parts.push(<circle key={`s${index}d${dot}`} cx={cx} cy={cy} r="5" fill={color} stroke={T.surface} strokeWidth="1.1" data-frame-series={entry.label} />));
    else parts.push(<polyline key={`s${index}`} points={(entry.kind === 'step' ? stepPoints(mapped) : mapped).map(point => point.join(',')).join(' ')} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-frame-series={entry.label} />);
    // More than one series: a legend row above the plot area, right-aligned, each entry a colour swatch and its label.
    if (series.length > 1) {
      const width = textWidth(entry.label, TICK);
      legendRight -= width;
      parts.push(cloneElement(label(entry.label, legendRight, box.y + 34, { anchor: 'start', size: TICK }), { key: `lg${index}` }));
      parts.push(<line key={`lw${index}`} x1={legendRight - 22} x2={legendRight - 6} y1={box.y + 34} y2={box.y + 34} stroke={color} strokeWidth="3" strokeLinecap="round" />);
      legendRight -= 32;
    }
  });
  return <g data-frame-figure="plot" data-plot={id} role="img" aria-label={`${yTitle} against ${xTitle}`}>{parts}</g>;
}

// A written diagram drawn at the width the frame gave it, never larger than its own natural size, and scaled down (aspect kept) when the box leaves less height than it needs.
// fit (brief 36, a card with a scene layout: renderTutorDiagram's { box, sizes, parts }, interact-layout.js figureOptions): the renderer is asked for that box and sizes, a kind it fits draws the whole box and is never
// scaled; a kind it does not fit reports its drawn size and is scaled as above.
export function DiagramFigure({ spec, box, id, fit = null, allowPlotBreaks = false }) {
  const render = allowPlotBreaks ? renderInteractiveDiagram : renderTutorDiagram;
  let rendered;
  try { rendered = render(spec, box.w, fit ?? undefined); } catch { return null; } // parsed at the contract; a drawing failure shows nothing rather than a broken frame
  const scale = fit && rendered.width <= box.w + 0.5 && rendered.height <= fit.box.height + 0.5 ? 1 : Math.min(1, box.w / rendered.width, (fit ? fit.box.height : box.h) / rendered.height);
  const element = cloneElement(rendered.element, { x: box.x, y: box.y, width: rendered.width * scale, height: rendered.height * scale });
  return <g data-frame-figure="diagram" data-diagram={id}>{element}</g>;
}

// The one entry AnimatedScene.jsx calls for a figure-typed scene object; null for any other type.
export function FigureShape({ object, fit = null }) {
  const box = { x: object.x, y: object.y, w: object.w, h: object.h };
  if (object.type === 'axis') return <AxisFigure spec={object.axisSpec} id={object.semanticId} />;
  if (object.type === 'plot') return <PlotFigure spec={object.plotSpec} box={box} id={object.semanticId} />;
  if (object.type === 'figure') return <DiagramFigure spec={object.diagramSpec} box={box} id={object.semanticId} fit={fit} allowPlotBreaks={object.allowPlotBreaks} />;
  return null;
}

// ---- the look of a generated card's scene (frame-look.js): lanes, drawn the way the Codex reference cards draw them -------------------------------------------------------------------------------
const LANE_RADIUS = 10, LANE_TICK = 11, LANE_TITLE = 12;
const laneFill = index => (index === 0 ? T.blueSoft : index === 1 ? T.warmSoft : T.surface);
const tickText = (values, value) => (values.every(Number.isInteger) ? String(value) : value.toFixed(1));

// A lane: its tinted card, and the frame's y axis drawn inside its left edge with a dashed grid across (the axis title at the top left). The values and the scale are the author's (sdk.axis); the pixels are
// the renderer's, so every lane reads the same scale.
function LaneShape({ lane }) {
  const { x, y, w, h, axis, index } = lane, parts = [<rect key="card" x={x} y={y} width={w} height={h} rx={LANE_RADIUS} fill={laneFill(index)} stroke={T.line} strokeWidth="1" data-frame-lane={lane.id} />];
  if (axis) {
    const { y0, length, min, max } = axis, py = linear({ min, max }, y0, y0 - length), ax = x + LANE_AXIS_X, right = x + w - 8;
    const values = (axis.ticks ?? plotTicks({ min, max }, py, { labelWidth: LANE_AXIS_X }).map(tick => Number(tick.lines[0]))).filter(value => py(value) >= y + 6 && py(value) <= y + h - 6);
    values.forEach((value, i) => {
      parts.push(cloneElement(teachingConnector([[ax, py(value)], [right, py(value)]], { dashed: value !== min }), { key: `g${i}` }));
      parts.push(cloneElement(label(tickText(values, value), ax - 8, py(value), { anchor: 'end', size: LANE_TICK, fill: T.muted }), { key: `t${i}` }));
    });
    parts.push(cloneElement(teachingConnector([[ax, py(min)], [ax, py(max)]]), { key: 'axis' }));
    parts.push(cloneElement(label(titleOf(axis.label, axis.unit), x + LANE_INSET + 4, Math.max(y + 16, py(max) - 14), { anchor: 'start', size: LANE_TITLE, fill: T.muted }), { key: 'title' }));
  }
  return <g data-frame-lane-card={lane.id}>{parts}</g>;
}

// A callout (sdk.callout): one white card, 1 px border, radius 9, its lines stacked 10 px in from the left edge; line 1 blue ink and bold, 2 orange, 3 green, 4 muted.
const CALLOUT_COLOR = { blueInk: TEACHING_ACCENT.blueInk, warm: T.warm, green: T.green, muted: T.muted };
function CalloutShape({ card }) {
  return (
    <g data-frame-callout={card.name}>
      <rect x={card.x} y={card.y} width={card.w} height={card.h} rx="9" fill={T.surface} stroke={T.line} strokeWidth="1" />
      {card.lines.map((line, index) => <text key={index} x={card.x + 10} y={line.y} dominantBaseline="central" fill={CALLOUT_COLOR[line.ink]} fontSize={index === 0 ? 13 : 12} fontWeight={index === 0 ? 600 : 400}>{line.text}</text>)}
    </g>
  );
}

// A vector is the written connector, tinted by its kind: v blue solid, a orange dashed, F green. Its label (13 px) takes the same colour.
const VECTOR = Object.freeze({ v: { color: T.blue, width: 2.2 }, a: { color: T.warm, width: 2, dashed: true }, F: { color: T.green, width: 2 } });
function VectorShape({ object }) {
  const { color, width, dashed } = VECTOR[object.look.kind], from = object.from ?? object, to = object.to ?? object;
  const element = connector([[from.x, from.y], [to.x, to.y]], { arrow: object.type === 'arrow', dashed });
  const tint = child => cloneElement(child, child.type === 'polygon' ? { fill: color } : { stroke: color, strokeWidth: width });
  return element.type === 'g' ? cloneElement(element, {}, ...Children.toArray(element.props.children).map(tint)) : tint(element);
}

// The entry AnimatedScene.jsx calls for an object frame-look.js recognised: a lane, its heading line (title 15 px / 600, state 12 px muted), a vector or its label, or nothing for an object another part draws.
export function LookShape({ object }) {
  const { part } = object.look;
  if (part === 'plot-note') return <text x={object.x} y={object.y} fill={T.warm} fontSize="13" fontWeight="600" textAnchor={object.align === 'middle' ? 'middle' : 'start'}>{object.label}</text>;
  if (part === 'callout-card') return <CalloutShape card={object.look.card} />;
  if (part === 'vector') return <VectorShape object={object} />;
  if (part === 'vector-label') return <text x={object.x} y={object.y} fill={VECTOR[object.look.kind].color} fontSize="13" textAnchor={object.align === 'middle' ? 'middle' : 'start'}>{object.label}</text>;
  if (part === 'lane') return <LaneShape lane={object.look.lane} />;
  if (part === 'lane-title') return <text x={object.x} y={object.y} fill={T.ink} fontSize="15" fontWeight="600">{object.label}</text>;
  if (part === 'lane-state') return <text x={object.x} y={object.y} fill={T.muted} fontSize="12">{object.label}</text>;
  return null;
}
