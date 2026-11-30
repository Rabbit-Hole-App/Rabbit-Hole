// Check A: my own splitter (depth-aware scan, not the builder's regex) over today's part 4 (oracle) and over the stored files (git blobs of HEAD, own block parser).
// Shows the multiset of units of the files plus the documented joiners reproduces today's text, and reports duplicates / missing / altered units.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const git = (...a) => execFileSync('git', ['-C', 'C:/s/sj-text-3a', ...a], { encoding: 'utf8', maxBuffer: 1e8 });
const oracle = readFileSync('C:/s/sj-verify3/oracle.txt', 'utf8');
const DIR = 'packages/control-plane/src/prompts/explanation/explanation-diagram-kinds/';
const names = git('ls-tree', '--name-only', 'HEAD', DIR).split('\n').filter(Boolean).map(p => p.slice(DIR.length));
const KINDS = ['flow', 'comparison', 'timeline', 'sequence', 'matrix', 'layers', 'cycle', 'figure', 'tree', 'relationship', 'transformation', 'argument', 'number-line', 'coordinate-plot', 'bar-chart', 't-account', 'waterfall', 'heatmap', 'sample-set', 'histogram', 'box-plot', 'block-stack', 'token-links', 'tensor'];
console.log('files in folder:', names.length, names.filter(n => !n.startsWith('explanation-kind-')));

// ---- my splitter over today's text
function sentences(paragraph) {
  const out = []; let depth = 0, start = 0;
  for (let i = 0; i < paragraph.length; i++) {
    const c = paragraph[i];
    if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) depth--;
    else if (c === '.' && depth === 0 && paragraph[i + 1] === ' ' && /[A-Z]/.test(paragraph[i + 2] ?? '')) { out.push(paragraph.slice(start, i + 1)); start = i + 2; }
  }
  out.push(paragraph.slice(start));
  return out;
}
function clauses(list, sep) { // depth-0 separators `sep` followed by "<kind> for "
  const out = []; let depth = 0, start = 0;
  const next = new RegExp(`^(?:${KINDS.join('|')}) for `);
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) depth--;
    else if (depth === 0 && list.startsWith(sep, i) && next.test(list.slice(i + sep.length))) { out.push(list.slice(start, i)); start = i + sep.length; i += sep.length - 1; }
  }
  out.push(list.slice(start));
  return out;
}
const today = [];
const nl = oracle.indexOf('\n');
today.push('H|' + oracle.slice(0, nl));
for (const s of sentences(oracle.slice(nl + 1))) {
  if (s.startsWith('Kinds: ')) { today.push('L|Kinds:'); const body = s.slice(7, -1); if (!s.endsWith('.')) throw new Error('Kinds sentence does not end with period'); for (const c of clauses(body, ', ')) today.push('C1|' + c); }
  else if (s.startsWith('Additional teaching layouts: ')) { today.push('L|Additional teaching layouts:'); const body = s.slice(29, -1); for (const c of clauses(body, '; ')) today.push('C2|' + c); }
  else today.push('S|' + s);
}
console.log('today units:', today.length, 'C1', today.filter(u => u.startsWith('C1|')).length, 'C2', today.filter(u => u.startsWith('C2|')).length, 'S', today.filter(u => u.startsWith('S|')).length);

// ---- the stored files, own parser: blocks by regex, marks stripped
const raw = Object.fromEntries(names.map(n => [n, git('show', `HEAD:${DIR}${n}`)]));
const blocks = text => { const o = {}; for (const m of text.matchAll(/\{% block ([a-z0-9-]+) %\}\n([\s\S]*?)\n\{% endblock %\}/g)) o[m[1]] = m[2]; return o; };
const unmark = s => s.replace(/\{% when [a-z0-9 -]+ %\}/g, '').replace(/\{% endwhen %\}/g, '');
const stored = [];
const dupBlockNames = [];
for (const [n, text] of Object.entries(raw)) {
  const names2 = [...text.matchAll(/\{% block ([a-z0-9-]+) %\}/g)].map(m => m[1]); if (new Set(names2).size !== names2.length) dupBlockNames.push(n);
  const stray = text.replace(/\{% block [a-z0-9-]+ %\}\n[\s\S]*?\n\{% endblock %\}/g, '').replace(/\s/g, ''); if (stray) console.log('STRAY TEXT outside blocks in', n, JSON.stringify(stray.slice(0, 80)));
  const b = blocks(text);
  if (n === 'explanation-kinds-shared.md') {
    stored.push('H|' + b.heading, 'S|' + unmark(b.spec), 'L|' + b['kinds-lead'], 'S|' + unmark(b.ids), 'S|' + unmark(b.labels), 'L|' + b['more-lead'], 'S|' + unmark(b.schema));
    for (const line of b.several.split('\n')) stored.push('S|' + unmark(line));
    const extra = Object.keys(b).filter(k => !['heading', 'spec', 'kinds-lead', 'ids', 'labels', 'more-lead', 'several', 'schema'].includes(k)); if (extra.length) console.log('shared extra blocks', extra);
  } else {
    const kind = n.replace('explanation-kind-', '').replace('.md', '');
    const lone = ['flow', 'comparison', 'timeline', 'sequence', 'matrix', 'layers', 'cycle', 'figure', 'tree', 'relationship', 'transformation', 'argument', 'number-line', 'coordinate-plot', 'bar-chart', 't-account', 'waterfall'].includes(kind);
    if (b.clause !== undefined) stored.push((lone ? 'C1|' : 'C2|') + unmark(b.clause));
    if (b.sentences !== undefined) for (const line of b.sentences.split('\n')) stored.push('S|' + unmark(line));
    const extra = Object.keys(b).filter(k => !['clause', 'sentences'].includes(k)); if (extra.length) console.log(n, 'extra blocks', extra);
  }
}
console.log('files with a duplicated block name:', dupBlockNames);
console.log('stored units:', stored.length, 'C1', stored.filter(u => u.startsWith('C1|')).length, 'C2', stored.filter(u => u.startsWith('C2|')).length, 'S', stored.filter(u => u.startsWith('S|')).length);

// ---- multiset comparison
const count = list => list.reduce((m, u) => m.set(u, (m.get(u) ?? 0) + 1), new Map());
const a = count(today), b = count(stored);
const missing = [], extra = [], dupInStored = [];
for (const [u, n] of a) if ((b.get(u) ?? 0) < n) missing.push(u);
for (const [u, n] of b) if ((a.get(u) ?? 0) < n) extra.push(u);
for (const [u, n] of b) if (n > 1) dupInStored.push([u.slice(0, 80), n]);
const dupToday = [...a].filter(([, n]) => n > 1).map(([u, n]) => [u.slice(0, 80), n]);
console.log('multiset equal:', missing.length === 0 && extra.length === 0, '| today units not stored:', missing.length, '| stored units not in today:', extra.length);
for (const u of missing) console.log('  MISSING', JSON.stringify(u.slice(0, 160)));
for (const u of extra) console.log('  EXTRA  ', JSON.stringify(u.slice(0, 160)));
console.log('units repeated in today:', dupToday, '| repeated in stored:', dupInStored);
// near-miss: for each missing/extra pair report first differing char
for (const m of missing) { const best = extra.find(e => e.slice(0, 2) === m.slice(0, 2)); if (best) { let i = 0; while (m[i] === best[i]) i++; console.log('  first difference at', i, JSON.stringify(m.slice(Math.max(0, i - 20), i + 20)), 'vs', JSON.stringify(best.slice(Math.max(0, i - 20), i + 20))); } }

// ---- which kind owns each sentence; every kind of the file name is one of the 24
const entryKinds = names.filter(n => n.startsWith('explanation-kind-')).map(n => n.replace('explanation-kind-', '').replace('.md', '')).sort();
console.log('entry kinds:', entryKinds.length, 'missing from the 24 (expect tensor):', KINDS.filter(k => !entryKinds.includes(k)), 'not a known kind:', entryKinds.filter(k => !KINDS.includes(k)));
// whole-file CR/trailing-newline facts of the blobs
console.log('blobs with CR:', Object.entries(raw).filter(([, t]) => t.includes('\r')).map(([n]) => n), '| blobs not ending in a newline:', Object.entries(raw).filter(([, t]) => !t.endsWith('\n')).map(([n]) => n));
// the documented order of text -> reassemble with my own joiners and compare with today as a multiset of words (a position diff for F is in checkF)
