// Re-measure token-budget pins whose spec changed: every budget entry whose sha256 is an OLD spec hash gets the new spec's sha256 and cl100k_base token count
// (the count reference-linter.mjs countSpecTokens takes: encode(JSON.stringify(spec), [], [])). Usage: node rebudget.mjs <base-root> <worktree> [--write]
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const [base, root, write] = process.argv.slice(2);
const { getEncoding } = createRequire(`${root}/scripts/topic-pipeline/package.json`)('js-tiktoken');
const encoding = getEncoding('cl100k_base');
const sha = spec => createHash('sha256').update(JSON.stringify(spec)).digest('hex');
async function specs(dir) {
  const lib = await import(pathToFileURL(`${dir}/packages/web/src/tutor-diagrams/reference-library.js`).href);
  const single = await import(pathToFileURL(`${dir}/packages/web/src/tutor-diagrams/reference-single-variants.js`).href);
  const out = new Map();
  const walk = (node, path) => {
    if (!node || typeof node !== 'object') return;
    if (node.version !== undefined && node.diagram) out.set(path, node);
    for (const [k, v] of Object.entries(node)) walk(v, `${path}.${k}`);
  };
  for (const ref of lib.diagramReferences) walk(ref, ref.id);
  for (const ref of single.singleDiagramReferences) walk(ref, `single:${ref.panelReferenceId}`);
  return out;
}
const before = await specs(base), after = await specs(root);
const map = new Map();
for (const [path, spec] of after) {
  const old = before.get(path);
  if (!old) continue;
  const o = sha(old), n = sha(spec);
  if (o === n) continue;
  const entry = { sha256: n, tokens: encoding.encode(JSON.stringify(spec), [], []).length, path };
  if (map.has(o) && map.get(o).sha256 !== n) throw new Error(`old hash ${o} maps to two new specs: ${map.get(o).path} and ${path}`);
  map.set(o, entry);
  console.log(`${path}: ${o.slice(0, 8)} -> ${n.slice(0, 8)} tokens ${entry.tokens}`);
}
const dir = `${root}/packages/web/src/tutor-diagrams`;
for (const file of readdirSync(dir).filter(name => /token-budget/.test(name) && name.endsWith('.json'))) {
  const text = readFileSync(`${dir}/${file}`, 'utf8');
  const json = JSON.parse(text);
  let changed = 0;
  const fix = node => {
    if (!node || typeof node !== 'object') return;
    if (typeof node.sha256 === 'string' && map.has(node.sha256)) {
      const { sha256, tokens } = map.get(node.sha256);
      console.log(`  ${file}: tokens ${node.tokens} -> ${tokens}`);
      node.sha256 = sha256; node.tokens = tokens; changed++;
    }
    for (const v of Object.values(node)) fix(v);
  };
  fix(json);
  if (!changed) continue;
  console.log(`${file}: ${changed} entries`);
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const indent = /^\{\r?\n( +)/.exec(text)?.[1].length ?? 0;
  let out = JSON.stringify(json, null, indent) + (/\r?\n$/.test(text) ? '\n' : '');
  if (eol === '\r\n') out = out.replace(/\n/g, '\r\n');
  if (write) writeFileSync(`${dir}/${file}`, out);
}
