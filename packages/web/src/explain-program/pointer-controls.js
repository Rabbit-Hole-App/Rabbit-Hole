// Use the rendered frame's coordinates. The guest never sees pointer events;
// it only receives the same numeric settings and time as the native sliders.
const interpolate = (start, end, fraction) => start + (end - start) * fraction;
const progress = (start, end, point) => Math.min(1, Math.max(0, (point - start) / (end - start)));

export function pointerControl(controls, objectId, point) {
  if (!controls || !point) return null;
  const dot = controls.dots.find(dot => dot.id === objectId);
  if (dot) return dot;
  if (!controls.plot) return null;
  const [left, top, right, bottom] = controls.plot.area;
  return point.x >= left && point.x <= right && point.y >= top && point.y <= bottom ? controls.plot : null;
}

function rangeValue(input, value) {
  const step = input.step ?? (input.max - input.min) / 100;
  const ticks = (input.max - input.min) / step;
  const last = Math.floor(ticks + Math.abs(ticks) * Number.EPSILON * 2);
  const bounded = Math.min(input.max, Math.max(input.min, value));
  if (!Number.isSafeInteger(last)) return bounded;
  const index = Math.min(last, Math.round((bounded - input.min) / step));
  return Math.min(input.max, Math.max(input.min, Number((input.min + index * step).toPrecision(15))));
}

export function pointerSetting(binding, point, inputs) {
  if ('over' in binding) {
    const [left, , right] = binding.area;
    const value = interpolate(...binding.range, progress(left, right, point.x));
    if (binding.over === 'time') return { time: value };
    const input = inputs.find(input => input.id === binding.over);
    return { values: { [input.id]: rangeValue(input, value) } };
  }
  const values = {};
  for (const axis of ['x', 'y']) {
    const coordinate = binding[axis];
    if (!coordinate) continue;
    const input = inputs.find(input => input.id === coordinate.input);
    values[input.id] = rangeValue(input, interpolate(input.min, input.max, progress(...coordinate.at, point[axis])));
  }
  return { values };
}
