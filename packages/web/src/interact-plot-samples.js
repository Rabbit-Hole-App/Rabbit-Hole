// Anchors share the ordinary sample budget. Split the axis at declared gaps before
// sampling, so no invocation evaluates a branch at its undefined boundary.
export function landmarkGrid([min, max], count, landmarks) {
  const cuts = [min, ...landmarks.filter(mark => mark.kind === 'gap').map(mark => mark.x).sort((a, b) => a - b), max];
  const padding = (max - min) / (4 * (count - 1));
  const segments = cuts.slice(1).map((hi, i) => {
    const lo = cuts[i];
    const pins = landmarks.filter(mark => mark.kind === 'sample' && mark.x >= lo && mark.x <= hi).map(mark => mark.x).sort((a, b) => a - b);
    const inset = Math.min(padding, (hi - lo) / 4);
    const start = i === 0 ? lo : Math.min(lo + inset, pins[0] ?? hi);
    const end = i === cuts.length - 2 ? hi : Math.max(hi - inset, pins.at(-1) ?? lo);
    if (!(start < end) || (i > 0 && start <= lo) || (i < cuts.length - 2 && end >= hi)) {
      throw new RangeError('Graph gaps must leave room for two distinct samples in every segment.');
    }
    return [...new Set([start, ...pins, end])];
  });

  const required = new Set(segments.flat());
  for (let size = required.size; size < count; size++) {
    let widest = 0, next = null;
    for (const segment of segments) {
      for (let i = 1; i < segment.length; i++) {
        const width = segment[i] - segment[i - 1], mid = segment[i - 1] + width / 2;
        if (width > widest && segment[i - 1] < mid && mid < segment[i]) {
          widest = width;
          next = { segment, index: i, mid };
        }
      }
    }
    if (!next) break;
    next.segment.splice(next.index, 0, next.mid);
  }
  const xs = [], mandatory = [], breaks = [];
  for (const segment of segments) {
    if (xs.length) breaks.push(xs.length);
    for (const x of segment) {
      if (required.has(x)) mandatory.push(xs.length);
      xs.push(x);
    }
  }
  return { xs, mandatory, breaks };
}

// Shared by the Design checker and the browser Program. Exact landmark x and y
// values survive decimation. Each segment keeps its own extrema and endpoints.
export function landmarkCurve({ xs, mandatory, breaks }, ys, range, limit) {
  const keep = new Set(mandatory), extremes = [], ends = [...breaks, xs.length];
  let start = 0;
  for (const end of ends) {
    const segment = ys.slice(start, end);
    const tolerance = 1e-9 * (Math.max(...segment) - Math.min(...segment) || 1);
    let direction = 0;
    for (let i = start + 1; i < end; i++) {
      const delta = ys[i] - ys[i - 1];
      if (Math.abs(delta) <= tolerance) continue;
      const sign = Math.sign(delta);
      if (direction && sign !== direction && !keep.has(i - 1)) extremes.push(i - 1);
      direction = sign;
    }
    start = end;
  }
  const available = Math.min(extremes.length, limit - keep.size);
  for (let i = 0; i < available; i++) keep.add(extremes[Math.floor(i * extremes.length / available)]);
  const split = new Set(breaks);
  const retained = [...keep].sort((a, b) => a - b);
  while (retained.length < limit) {
    let widest = 0, at = -1;
    for (let i = 1; i < retained.length; i++) {
      const from = retained[i - 1], to = retained[i], width = xs[to] - xs[from];
      if (to - from > 1 && !split.has(to) && width > widest) { widest = width; at = i; }
    }
    if (at < 0) break;
    const from = retained[at - 1], to = retained[at];
    const mid = xs[from] + (xs[to] - xs[from]) / 2;
    let best = from + 1;
    for (let i = best + 1; i < to; i++) {
      if (Math.abs(xs[i] - mid) < Math.abs(xs[best] - mid)) best = i;
    }
    retained.splice(at, 0, best);
  }

  const curve = { x: retained.map(i => xs[i]), y: retained.map(i => Math.min(range[1], Math.max(range[0], ys[i]))) };
  if (breaks.length) curve.breaks = breaks.map(i => retained.indexOf(i));
  return curve;
}

export function plotTurns(ys, breaks, countTurns) {
  if (!breaks.length) return countTurns(ys);
  let start = 0, turns = 0;
  for (const end of [...breaks, ys.length]) {
    turns += countTurns(ys.slice(start, end));
    start = end;
  }
  return turns;
}

// A cursor can follow a continuous branch but cannot interpolate across a gap.
export function landmarkValueAt({ x, y, breaks = [] }, at, interpolate) {
  let start = 0;
  for (const end of [...breaks, x.length]) {
    if (at >= x[start] && at <= x[end - 1]) return interpolate(x.slice(start, end), y.slice(start, end), at);
    start = end;
  }
  return null;
}

export function landmarkSpec(plot, curves, toSpec) {
  const spec = toSpec(plot, curves);
  for (let i = 0; i < curves.length; i++) {
    if (curves[i].breaks) spec.diagram.series[i].samples.breaks = curves[i].breaks;
  }
  return spec;
}
