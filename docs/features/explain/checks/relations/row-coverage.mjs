// usage: node row-coverage.mjs <treeRoot> <id...> : for every diagram of each reference (spec, detailSpec, every depth, and their panel / state children) the DERIVED_ROWS instances that fire (derivedPaths) and any problem checkDerived names.
import { readFileSync } from 'node:fs';
const [root, ...ids] = process.argv.slice(2);
const { derivedPaths, checkDerived } = await import('file:///' + root + '/packages/web/src/tutor-diagrams/derived.js');
const { childDiagrams } = await import('file:///' + root + '/packages/web/src/tutor-diagrams/spec.js');
const walk = (d, tag) => [[tag, d], ...childDiagrams(d).flatMap((c, i) => walk(c.diagram, `${tag}>${c.path.join('.')}`))];
for (const id of ids) {
  const r = JSON.parse(readFileSync(`refs/${id}.json`, 'utf8'));
  const diagrams = [['spec', r.spec.diagram], ...(r.detailSpec ? [['detailSpec', r.detailSpec.diagram]] : []),
    ...Object.entries(r.depths ?? {}).flatMap(([l, v]) => [...(v.spec ? [[`${l}.spec`, v.spec.diagram]] : []), ...(v.detailSpec ? [[`${l}.detailSpec`, v.detailSpec.diagram]] : [])])].flatMap(([t, d]) => walk(d, t));
  const fired = diagrams.flatMap(([t, d]) => { const paths = derivedPaths(d); const problems = []; checkDerived(d, (at, m) => problems.push(`${at.join('.')}: ${m}`)); return paths.length || problems.length ? [`${t} (${d.kind}): paths=${paths.length ? paths.slice(0, 6).join(',') + (paths.length > 6 ? `,+${paths.length - 6}` : '') : '-'}${problems.length ? ' problems=' + problems.join(' | ') : ''}`] : []; });
  console.log(`${id}: ${diagrams.length} diagrams; ${fired.length ? fired.join(' ; ') : 'no DERIVED_ROWS instance'}`);
}
