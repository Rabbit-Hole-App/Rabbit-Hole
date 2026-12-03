// Shortlist: plot annotations whose typed numbers equal a series statistic (on, centroid, mean, median, min, max). Read-only.
// usage: node C:/s/derive-out/shortlist.mjs <worktree>
import { pathToFileURL } from 'node:url';
const root = process.argv[2];
const mod = p => import(pathToFileURL(`${root}/packages/web/src/tutor-diagrams/${p}`).href);
const { diagramReferences } = await mod('reference-library.js');
const { seriesAt } = await mod('derived.js');
const { plotSeriesPoints } = await mod('ml-plot-spec.js');
const { default: gallery } = await import(pathToFileURL(`${root}/packages/web/src/tutor-diagrams/kind-gallery.json`).href, { with: { type: 'json' } });

const decimalsOf = v => (String(v).split('.')[1] ?? '').length;
const statPlaces = vs => Math.min(3, Math.max(0, ...vs.map(decimalsOf)) + 1);
const roundTo = (v, p) => Number(v.toFixed(p));
const close = (a, b) => Math.abs(a - b) <= 0.5 * 10 ** -decimalsOf(a) + 1e-9; // typed a within half a unit of its own decimals
const median = vs => { const s = [...vs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = vs => vs.reduce((t, v) => t + v, 0) / vs.length;

const hits = [];
function walk(node, owner, path) {
  if (!node || typeof node !== 'object') return;
  if (node.kind === 'coordinate-plot' && Array.isArray(node.series)) plot(node, owner, path);
  for (const [k, v] of Object.entries(node)) walk(v, owner, [...path, k]);
}
function plot(d, owner, path) {
  (d.annotations ?? []).forEach((a, k) => {
    if (a.derive) return;
    d.series.forEach((s, i) => {
      const pts = plotSeriesPoints(s), ys = pts.map(p => p.y), xs = pts.map(p => p.x), sp = statPlaces(ys);
      const rec = (stat, typed, filled, extra = '') => hits.push({ owner, path: [...path, 'annotations', k].join('.'), kind: a.kind, label: a.label, derive: `series.${i}:${stat}`, series: s.label, typed, filled, identical: JSON.stringify(typed) === JSON.stringify(filled), extra });
      const on = e => { if (e.x === undefined || e.y === undefined) return null; const f = seriesAt(s, e.x); return f.error ? null : f.y; };
      if (a.kind === 'point') {
        const y = on(a);
        if (y !== null && close(a.y, y)) rec('on', a.y, roundTo(y, sp), `x=${a.x}`);
        if (a.x !== undefined && a.y !== undefined && close(a.x, mean(xs)) && close(a.y, mean(ys))) rec('centroid', [a.x, a.y], [roundTo(mean(xs), statPlaces(xs)), roundTo(mean(ys), sp)]);
      }
      if (a.kind === 'segment' || a.kind === 'vector') {
        const y1 = on(a.from), y2 = on(a.to);
        if (y1 !== null && y2 !== null && close(a.from.y, y1) && close(a.to.y, y2)) rec('on', [a.from.y, a.to.y], [roundTo(y1, sp), roundTo(y2, sp)], `x=${a.from.x},${a.to.x}`);
        else if ((y1 !== null && close(a.from.y, y1)) || (y2 !== null && close(a.to.y, y2))) rec('on-one-end', [a.from.y, a.to.y], [y1, y2], 'only one end on series');
      }
      if (a.kind === 'reference-line' && a.value !== undefined) {
        const vs = pts.map(p => p[a.axis]), places = statPlaces(vs);
        for (const [stat, v] of Object.entries({ min: Math.min(...vs), max: Math.max(...vs), mean: mean(vs), median: median(vs) }))
          if (close(a.value, v)) rec(stat, a.value, roundTo(v, places), `axis=${a.axis}`);
      }
    });
  });
}
for (const ref of diagramReferences) walk(ref, ref.id, []);
for (const spec of gallery) walk(spec, `gallery:${spec.diagram.kind}`, []);
for (const h of hits) console.log(JSON.stringify(h));
console.error(`${hits.length} candidates`);
