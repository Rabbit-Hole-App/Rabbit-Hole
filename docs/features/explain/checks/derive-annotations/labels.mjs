// Label scan: plot annotations whose label names a statistic, with their typed numbers. Read-only.
import { pathToFileURL } from 'node:url';
const root = process.argv[2];
const { diagramReferences } = await import(pathToFileURL(`${root}/packages/web/src/tutor-diagrams/reference-library.js`).href);
const re = /mean|average|median|min|max|peak|lowest|highest|best|centroid|centre|center|top|bottom|largest|smallest|optimum|elbow/i;
const seen = new Set();
function walk(node, id, path) {
  if (!node || typeof node !== 'object') return;
  if (node.kind === 'coordinate-plot' && Array.isArray(node.series)) (node.annotations ?? []).forEach((a, k) => {
    if (!re.test(a.label ?? '') || a.derive) return;
    const key = `${id} ${a.label} ${JSON.stringify(a)}`; if (seen.has(key)) return; seen.add(key);
    const { label, kind, ...rest } = a;
    console.log(`${id} | ${path.join('.')}.annotations.${k} | ${kind} | ${label} | ${JSON.stringify(rest)} | series: ${node.series.map(s => s.label).join(' / ')}`);
  });
  for (const [k, v] of Object.entries(node)) walk(v, id, [...path, k]);
}
for (const ref of diagramReferences) walk(ref, ref.id, []);
