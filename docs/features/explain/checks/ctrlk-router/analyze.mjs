// Ctrl+K router measurement analysis, no network. Reads commands-branch.jsonl (13 chat-route files on the branch) and native.jsonl (24 native cases, main and branch).
import fs from 'node:fs';
const read = f => fs.readFileSync('C:/s/ck2-meas/' + f, 'utf8').split('\n').filter(Boolean).map(JSON.parse);
const C = read('commands-branch.jsonl'), N = read('native.jsonl');
const out = [], P = (...s) => out.push(...s);
const calls = rs => rs.reduce((s, r) => s + (r.posts ?? 0), 0);
const ms = rs => { const v = rs.map(r => r.ms).filter(Number.isFinite).sort((a, b) => a - b); return v.length ? `${v[Math.floor(v.length / 2)]} / ${v[Math.ceil(0.9 * v.length) - 1]}` : '-'; };
const got = r => r.decision === 'proceed' ? (r.capability ?? '?') : `${r.decision}${r.error ? ' (' + r.error + ')' : ''}`;
P('## (a) Commands: the 13 chat-route files on the branch', '');
P(`Cases sent: ${C.length}; JEV calls: ${calls(C)}; median / p90 ms: ${ms(C)}.`, '');
P('| file | cases | correct | wrong |', '|---|---|---|---|');
const files = [...new Set(C.map(r => r.file))].sort();
let tot = 0;
for (const f of files) { const g = C.filter(r => r.file === f); const ok = g.filter(r => r.correct).length; tot += ok; P(`| ${f} | ${g.length} | ${ok} | ${g.length - ok} |`); }
P(`| **all** | **${C.length}** | **${tot}** | **${C.length - tot}** |`, '');
P('### Every miss (a)', '', '| case | expected (want) | got | p(decision) | p(route) | text |', '|---|---|---|---|---|---|');
for (const r of C.filter(r => !r.correct)) P(`| ${r.id} | ${r.expect} (${r.want}) | ${got(r)} | ${r.p?.decision ?? '-'} | ${r.p?.route ?? '-'} | ${String(r.text).replace(/\|/g, '/').slice(0, 140)} |`);
const why = {}; for (const r of C.filter(r => !r.correct)) { const k = r.decision === 'proceed' ? 'proceed, other route: ' + r.capability : r.decision + (r.error ? ' (' + r.error + ')' : ''); why[k] = (why[k] ?? 0) + 1; }
P('', '**Misses by what was returned:** ' + Object.entries(why).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join('; ') + '.', '');
P('## (b) Native outputs: 24 cases, main and branch', '');
const trees = [...new Set(N.map(r => r.tree))];
P('| tree | sha | calls | note | shapes | equation | all | median / p90 ms |', '|---|---|---|---|---|---|---|---|');
const score = (t, e) => N.filter(r => r.tree === t && (!e || r.expect === e)).filter(r => r.correct).length;
for (const t of trees) { const g = N.filter(r => r.tree === t); P(`| ${t} | ${g[0].sha.slice(0, 9)} | ${calls(g)} | ${score(t, 'note')}/8 | ${score(t, 'shapes')}/8 | ${score(t, 'equation')}/8 | ${score(t)}/24 | ${ms(g)} |`); }
P('', '### Every native case wrong on either tree', '', '| case | expected | main got | branch got | text |', '|---|---|---|---|---|');
for (const id of [...new Set(N.map(r => r.id))]) {
  const m = N.find(r => r.id === id && r.tree === 'main'), b = N.find(r => r.id === id && r.tree === 'branch');
  if (m?.correct && b?.correct) continue;
  P(`| ${id} | ${(m ?? b).expect} | ${m ? got(m) + (m.correct ? ' (ok)' : '') : '-'} | ${b ? got(b) + (b.correct ? ' (ok)' : '') : '-'} | ${String((m ?? b).text).replace(/\|/g, '/').slice(0, 140)} |`);
}
P('', `Total JEV calls: commands ${calls(C)}, native ${calls(N)}, all ${calls(C) + calls(N)} (cap 400).`);
fs.writeFileSync('C:/s/ck2-meas/analysis.md', out.join('\n') + '\n');
console.log(out.join('\n'));
