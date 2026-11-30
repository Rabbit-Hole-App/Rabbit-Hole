// Check F: the no-plan part 4 of the branch vs today's: my own reassembly with the documented joiners, same characters, the order of units and how many characters sit at a different position.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const git = (...a) => execFileSync('git', ['-C', 'C:/s/sj-text-3a', ...a], { encoding: 'utf8', maxBuffer: 1e8 });
const { explanationKindsText, KIND_ORDER, LIST_ONE, LIST_TWO } = await import('file:///C:/s/sj-verify3/tip/packages/control-plane/src/explanation-kinds.js');
const oracle = readFileSync('C:/s/sj-verify3/oracle.txt', 'utf8');
const KINDS = [...KIND_ORDER, 'tensor'];
function sentences(p) { const out = []; let depth = 0, start = 0; for (let i = 0; i < p.length; i++) { const c = p[i]; if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) depth--; else if (c === '.' && depth === 0 && p[i + 1] === ' ' && /[A-Z]/.test(p[i + 2] ?? '')) { out.push(p.slice(start, i + 1)); start = i + 2; } } out.push(p.slice(start)); return out; }
function clauses(list, sep) { const out = []; let depth = 0, start = 0; const next = new RegExp(`^(?:${KINDS.join('|')}) for `); for (let i = 0; i < list.length; i++) { const c = list[i]; if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) depth--; else if (depth === 0 && list.startsWith(sep, i) && next.test(list.slice(i + sep.length))) { out.push(list.slice(start, i)); start = i + sep.length; i += sep.length - 1; } } out.push(list.slice(start)); return out; }
function units(text) { const u = []; const nl = text.indexOf('\n'); u.push('H|' + text.slice(0, nl)); for (const s of sentences(text.slice(nl + 1))) { if (s.startsWith('Kinds: ')) { u.push('L|Kinds:'); for (const c of clauses(s.slice(7, -1), ', ')) u.push('C1|' + c); } else if (s.startsWith('Additional teaching layouts: ')) { u.push('L|Additional teaching layouts:'); for (const c of clauses(s.slice(29, -1), '; ')) u.push('C2|' + c); } else u.push('S|' + s); } return u; }
// my own reassembly from the git blobs with the documented joiners (the header comment of explanation-kinds.js): heading, "\n", then one paragraph joined by " "
const DIR = 'packages/control-plane/src/prompts/explanation/explanation-diagram-kinds/';
const blob = n => git('show', `HEAD:${DIR}${n}`);
const blocks = t => { const o = {}; for (const m of t.matchAll(/\{% block ([a-z0-9-]+) %\}\n([\s\S]*?)\n\{% endblock %\}/g)) o[m[1]] = m[2]; return o; };
const unmark = s => s.replace(/\{% when [a-z0-9 -]+ %\}/g, '').replace(/\{% endwhen %\}/g, '');
const sh = blocks(blob('explanation-kinds-shared.md'));
const ent = Object.fromEntries(KIND_ORDER.map(k => [k, blocks(blob(`explanation-kind-${k}.md`))]));
const para = [unmark(sh.spec), `${sh['kinds-lead']} ${LIST_ONE.map(k => unmark(ent[k].clause)).join(', ')}.`, unmark(sh.ids), unmark(sh.labels), `${sh['more-lead']} ${LIST_TWO.map(k => unmark(ent[k].clause)).join('; ')}.`, ...KIND_ORDER.flatMap(k => (ent[k].sentences ? ent[k].sentences.split('\n').map(unmark) : [])), ...sh.several.split('\n').map(unmark), unmark(sh.schema)];
const mine = `${sh.heading}\n${para.join(' ')}`;
const code = explanationKindsText();
console.log('my reassembly === explanationKindsText():', mine === code, '| length', mine.length, code.length, '| today', oracle.length);
const chars = s => [...s].sort().join('');
console.log('same multiset of characters as today:', chars(code) === chars(oracle));
const A = units(oracle), B = units(code);
console.log('units today/new:', A.length, B.length, '| equal as sets of keys:', JSON.stringify([...A].sort()) === JSON.stringify([...B].sort()));
// order: weighted LCS (weight = unit length) -> units that keep their relative place, the rest moved
const w = u => u.length - u.indexOf('|') - 1;
const dp = Array.from({ length: A.length + 1 }, () => new Array(B.length + 1).fill(0));
for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? w(A[i]) + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
const stay = new Set(); let i = 0, j = 0; while (i < A.length && j < B.length) { if (A[i] === B[j]) { stay.add(A[i]); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++; }
const total = A.reduce((s, u) => s + w(u), 0), kept = [...stay].reduce((s, u) => s + w(u), 0);
const moved = B.filter(u => !stay.has(u));
console.log('unit characters (without joiners):', total, '| in the same relative order as today (longest common order):', kept, '| moved:', total - kept, `(${((total - kept) / total * 100).toFixed(1)}%) in ${moved.length} of ${B.length} units`);
for (const u of moved) console.log('  moved:', w(u), 'chars', JSON.stringify(u.slice(0, 70)));
// where did each moved unit sit today and now (index)
console.log('today order  :', A.map((u, k) => `${k}:${u.slice(0, 22).replace(/\|/, ' ')}`).filter((_, k) => moved.includes(A[k])).join(' || '));
console.log('new order idx:', B.map((u, k) => ({ u, k })).filter(x => moved.includes(x.u)).map(x => `${x.k}:${x.u.slice(0, 22).replace(/\|/, ' ')}`).join(' || '));
// first position at which the strings differ
let p = 0; while (oracle[p] === code[p]) p++; console.log('first differing character at', p, 'of', oracle.length, JSON.stringify(oracle.slice(p - 30, p + 40)), 'vs', JSON.stringify(code.slice(p - 30, p + 40)));
// Same measure for the characters: the longest common substring blocks are hard; give the count of characters of today's text that sit in the same place as in the new (index equal)
let samePlace = 0; for (let k = 0; k < Math.min(oracle.length, code.length); k++) if (oracle[k] === code[k]) samePlace++; console.log('characters at the identical index in both texts:', samePlace, 'of', oracle.length, '(a coarse figure: one shifted sentence moves everything after it)');
