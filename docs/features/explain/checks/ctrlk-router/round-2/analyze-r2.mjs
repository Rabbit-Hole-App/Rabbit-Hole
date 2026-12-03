// Round 2 (settle rule c4e1266d6) analysis, no network: commands-r2.jsonl, native-r2.jsonl, refuse-r2.jsonl; pass lines (a), (b), (c).
import fs from 'node:fs';
const read = f => fs.readFileSync('C:/s/ck2-meas/' + f, 'utf8').split('\n').filter(Boolean).map(JSON.parse);
const C = read('commands-r2.jsonl'), N = read('native-r2.jsonl'), R = read('refuse-r2.jsonl');
const N1 = read('native.jsonl').filter(r => r.tree === 'main');
const out = [], P = (...s) => out.push(...s);
const calls = rs => rs.reduce((s, r) => s + (r.posts ?? 0), 0);
const kind = r => r.correct ? 'right' : r.decision === 'unsupported' ? 'unsupported' : r.decision === 'clarify' ? 'clarify' : r.decision === 'proceed' ? 'wrong pick' : `other (${r.decision ?? r.error})`;
const raw = r => r.raw ? `${r.raw.route?.choice ?? '-'} (${r.raw.route?.p ?? '-'})` : '-';
const dp = r => r.raw?.decision ? `${r.raw.decision.choice} (${r.raw.decision.p})` : '-';
const got = r => r.decision === 'proceed' ? r.capability : r.decision ?? r.error;
const cell = s => String(s).replace(/\|/g, '/').slice(0, 130);
P(`Commit ${C[0]?.sha}. JEV calls: commands ${calls(C)}, native ${calls(N)}, must-not-proceed ${calls(R)}, this round ${calls(C) + calls(N) + calls(R)}; with round 1 (165): ${165 + calls(C) + calls(N) + calls(R)} of 400.`, '');
P('## (a) Commands: the 13 chat-route files, branch', '', '| file | cases | right | unsupported | clarify | wrong pick | other |', '|---|---|---|---|---|---|---|');
const files = [...new Set(C.map(r => r.file))].sort();
const sum = { right: 0, unsupported: 0, clarify: 0, 'wrong pick': 0, other: 0 };
for (const f of files) {
  const g = C.filter(r => r.file === f), k = x => g.filter(r => kind(r) === x).length, o = g.filter(r => kind(r).startsWith('other')).length;
  for (const x of ['right', 'unsupported', 'clarify', 'wrong pick']) sum[x] += k(x); sum.other += o;
  P(`| ${f} | ${g.length} | ${k('right')} | ${k('unsupported')} | ${k('clarify')} | ${k('wrong pick')} | ${o} |`);
}
P(`| **all** | **${C.length}** | **${sum.right}** | **${sum.unsupported}** | **${sum.clarify}** | **${sum['wrong pick']}** | **${sum.other}** |`, '');
P('### Every miss (a), with JEV\'s raw answers', '', '| case | expected | result | kind | decision question (p) | route question (p) | missing | text |', '|---|---|---|---|---|---|---|---|');
for (const r of C.filter(r => !r.correct)) P(`| ${r.id} | ${r.want} | ${got(r)} | ${kind(r)} | ${dp(r)} | ${raw(r)} | ${r.raw?.missing?.choice ?? '-'} | ${cell(r.text)} |`);
const prev = new Map(read('commands-branch.jsonl').map(r => [r.id, r]));
const fixed = C.filter(r => r.correct && prev.get(r.id) && !prev.get(r.id).correct).length, broke = C.filter(r => !r.correct && prev.get(r.id)?.correct);
P('', `**Against round 1 (33ea70498):** ${fixed} cases now right that were wrong; ${broke.length} now wrong that were right${broke.length ? ': ' + broke.map(r => `${r.id} (${got(r)})`).join(', ') : ''}.`, '');
P('## (b) Native outputs: 24 cases, branch (main\'s 21 of 24 from round 1 is the baseline)', '', '| tree | sha | note | shapes | equation | all |', '|---|---|---|---|---|---|');
const sc = (rs, e) => rs.filter(r => (!e || r.expect === e) && r.correct).length;
P(`| main (round 1) | ${N1[0].sha.slice(0, 9)} | ${sc(N1, 'note')}/8 | ${sc(N1, 'shapes')}/8 | ${sc(N1, 'equation')}/8 | ${sc(N1)}/24 |`);
P(`| branch (round 2) | ${N[0].sha.slice(0, 9)} | ${sc(N, 'note')}/8 | ${sc(N, 'shapes')}/8 | ${sc(N, 'equation')}/8 | ${sc(N)}/24 |`, '');
P('| case | expected | result | decision question (p) | route question (p) | text |', '|---|---|---|---|---|---|');
for (const r of N.filter(r => !r.correct)) P(`| ${r.id} | ${r.want} | ${got(r)} | ${dp(r)} | ${raw(r)} | ${cell(r.text)} |`);
if (N.every(r => r.correct)) P('| (none) | | | | | |');
P('', '## (c) Must not proceed: 8 cases, branch', '', '| case | result | held | decision question (p) | route question (p) | text |', '|---|---|---|---|---|---|');
for (const r of R) P(`| ${r.id} | ${got(r)} | ${r.held ? 'yes' : '**NO**'} | ${dp(r)} | ${raw(r)} | ${cell(r.text)} |`);
const a = sum.right >= 95 && sum.unsupported <= 3, b = sc(N) >= 22, c = R.filter(r => r.held).length >= 7;
P('', '## Pass lines', '',
  `- **(a)** at least 95 of 117 right and at most 3 unsupported: ${sum.right} right, ${sum.unsupported} unsupported: **${a ? 'MET' : 'MISSED'}**.`,
  `- **(b)** at least 22 of 24: ${sc(N)} of 24: **${b ? 'MET' : 'MISSED'}**.`,
  `- **(c)** at least 7 of 8 end in unsupported or clarify: ${R.filter(r => r.held).length} of 8: **${c ? 'MET' : 'MISSED'}**.`);
fs.writeFileSync('C:/s/ck2-meas/analysis-r2.md', out.join('\n') + '\n');
console.log(out.join('\n'));
