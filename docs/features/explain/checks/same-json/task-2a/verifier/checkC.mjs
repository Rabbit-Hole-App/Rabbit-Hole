// Check C: the 7 marks, kept/cut text per subset of their kinds (the code's own output), then a grammar scan over many allowed sets: any text pattern that is not in today's part 4 and looks like a stray separator.
import { readFileSync } from 'node:fs';
const mod = await import('file:///C:/s/sj-verify3/tip/packages/control-plane/src/explanation-kinds.js');
const { explanationKindsText, SCHEMA_KINDS, KIND_ORDER } = mod;
const oracle = readFileSync('C:/s/sj-verify3/oracle.txt', 'utf8');
const between = (text, a, b) => { const i = text.indexOf(a); if (i < 0) return `<<anchor missing: ${a}>>`; const j = text.indexOf(b, i); return j < 0 ? text.slice(i, i + 170) : text.slice(i, j + b.length); };
const subsets = list => list.reduce((acc, k) => acc.flatMap(s => [s, [...s, k]]), [[]]);
const show = (title, own, kinds, a, b) => {
  console.log(`\n== ${title}`);
  for (const sub of subsets(kinds)) { const allowed = new Set([...own, ...sub]); console.log(`  allowed own+{${sub.join(',')}} ->`, JSON.stringify(between(explanationKindsText(allowed), a, b))); }
};
show('1 flow clause: [cycle relationship]', ['flow'], ['cycle', 'relationship'], 'a process has one outgoing edge', 'a merge joins them)');
show('2 coordinate-plot clause: [bar-chart]', ['coordinate-plot'], ['bar-chart'], 'draw it as a line series with its points in order;', 'a line\'s x is a quantity');
show('3 tree sentence: [flow]', ['tree'], ['flow'], 'An operation on a binary tree or BST', 'Concurrent');
// the shared sentences, with the owner kinds present or not; own = no entry that is marked
show('4 labels sentence: [flow]  (comparison allowed as the own kind, flow not allowed / allowed)', ['comparison'], ['flow'], 'Labels are short', 'Additional teaching layouts');
console.log('\n== 5 shared sentence timeline+matrix (only the sentence shown; the other kinds absent)');
for (const sub of subsets(['timeline', 'matrix'])) { const t = explanationKindsText(new Set(sub)); const i = t.indexOf('optional caption 140'); console.log(`  {${sub.join(',')}} ->`, JSON.stringify(between(t.slice(i), 'optional caption 140', 'Follow the tool schema'))); }
console.log('\n== 6+7 shared sentences comparison+transformation (neighbourhood: text after the last entry sentence up to the schema sentence)');
for (const sub of subsets(['comparison', 'transformation'])) { const t = explanationKindsText(new Set(sub)); const i = t.indexOf('Follow the tool schema'); console.log(`  {${sub.join(',')}} -> ...${JSON.stringify(t.slice(Math.max(0, i - 330), i + 24))}`); }
console.log('\n== comparison alone with timeline and matrix present for contrast: tail before the schema sentence');
{ const t = explanationKindsText(new Set(['timeline', 'matrix', 'comparison', 'transformation'])); const i = t.indexOf('Follow the tool schema'); console.log('  all four ->', JSON.stringify(t.slice(Math.max(0, i - 560), i + 24))); }

// ---- grammar scan
const PATTERNS = { 'double space': /  /, 'space before comma/semicolon/period': / [,;.]/, 'two separators in a row': /[,;] ?[,;]/, 'separator before period': /[,;]\./, 'period then period': /\.\./, 'and before separator': /\band\s*[,;.]/, 'empty parentheses': /\(\s*\)/, 'separator after open paren': /\(\s*[,;]/, 'separator before close paren': /[,;]\s*\)/, 'leading separator after colon': /:\s*[,;.]/, 'line starts with separator or space': /\n[ ,;]/, 'trailing space': / $/, 'space then newline': / \n/, 'semicolon then lowercase "and" start': /; and /, 'heading only': /^# Diagram kinds and their fields\n$/ };
const base = Object.fromEntries(Object.entries(PATTERNS).map(([k, re]) => [k, new RegExp(re.source, re.flags + 'g')]));
const baseline = Object.fromEntries(Object.entries(base).map(([k, re]) => [k, (oracle.match(re) ?? []).length]));
console.log('\n== grammar scan: pattern counts in today\'s part 4 (baseline):', JSON.stringify(Object.fromEntries(Object.entries(baseline).filter(([, n]) => n))));
let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const marked = ['flow', 'cycle', 'relationship', 'bar-chart', 'coordinate-plot', 'tree', 'timeline', 'matrix', 'comparison', 'transformation'];
const others = SCHEMA_KINDS.filter(k => !marked.includes(k));
let n = 0; const flagged = new Map();
const check = allowed => { const t = explanationKindsText(allowed); n++; for (const [k, re] of Object.entries(base)) { const c = (t.match(re) ?? []).length; if (c > baseline[k]) { const key = k; if (!flagged.has(key)) flagged.set(key, { example: [...allowed].join(','), context: t.slice(Math.max(0, t.search(PATTERNS[k]) - 60), t.search(PATTERNS[k]) + 60) }); flagged.get(key).count = (flagged.get(key).count ?? 0) + 1; } } };
for (const sub of subsets(marked)) for (const variant of [0, 1, 2]) { const extra = others.filter(() => variant && rnd() < 0.3 * variant); check(new Set([...sub, ...extra])); }
for (let i = 0; i < 4000; i++) check(new Set(SCHEMA_KINDS.filter(() => rnd() < 0.15)));
for (const k of SCHEMA_KINDS) check(new Set([k]));
console.log('allowed sets scanned:', n, '| patterns that occur more often than in today\'s text:', flagged.size);
for (const [k, v] of flagged) console.log('  FLAG', k, JSON.stringify(v));
// units: an empty allowed set (e.g. a plan of only tensor) and the whole thing
console.log('\nempty allowed set ->', JSON.stringify(explanationKindsText(new Set())));
