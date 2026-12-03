// Round 3 (rebased branch, motion in the list) analysis, no network: cmd-r3.jsonl (motion, youtube, interactive, 3d), native-r3.jsonl,
// refuse-r3.jsonl; round 2 (commands-r2.jsonl) for the neighbours' line. Pass lines (a)-(d) of the order "the post-rebase measurement is 56 calls".
import fs from 'node:fs';
const read = f => fs.readFileSync('C:/s/ck2-meas/' + f, 'utf8').split('\n').filter(Boolean).map(JSON.parse);
const C = read('cmd-r3.jsonl'), N = read('native-r3.jsonl'), R = read('refuse-r3.jsonl'), R2 = read('commands-r2.jsonl');
const out = [], P = (...s) => out.push(...s);
const calls = rs => rs.reduce((s, r) => s + (r.posts ?? 0), 0);
const kind = r => r.correct ? 'right' : r.decision === 'unsupported' ? 'unsupported' : r.decision === 'clarify' ? 'clarify' : r.decision === 'proceed' ? 'wrong pick' : `other (${r.decision ?? r.error})`;
const q = (r, k) => r.raw?.[k] ? `${r.raw[k].choice} (${r.raw[k].p})` : '-';
const got = r => r.decision === 'proceed' ? r.capability : r.decision ?? r.error;
const cell = s => String(s).replace(/\|/g, '/').slice(0, 130);
const total = calls(C) + calls(N) + calls(R);
P(`Commit ${C[0]?.sha}. JEV calls: commands ${calls(C)}, native ${calls(N)}, must-not-proceed ${calls(R)}, this round ${total}; with rounds 1 and 2 (314): ${314 + total} of 400. Transport errors: ${[...C, ...N, ...R].filter(r => r.error).length}.`, '');
P('## Commands: motion and its neighbours', '', '| file | cases | right | unsupported | clarify | wrong pick | other | round 2 right |', '|---|---|---|---|---|---|---|---|');
const right = {};
for (const f of ['motion.json', 'youtube.json', 'interactive.json', '3d.json']) {
  const g = C.filter(r => r.file === f), k = x => g.filter(r => kind(r) === x).length;
  right[f] = k('right');
  P(`| ${f} | ${g.length} | ${k('right')} | ${k('unsupported')} | ${k('clarify')} | ${k('wrong pick')} | ${g.filter(r => kind(r).startsWith('other')).length} | ${f === 'motion.json' ? '(new)' : R2.filter(r => r.file === f && r.correct).length} |`);
}
P('', '### Every miss, with JEV\'s raw answers', '', '| case | expected | result | kind | decision question (p) | route question (p) | missing | text |', '|---|---|---|---|---|---|---|---|');
const misses = [...C, ...N].filter(r => !r.correct);
for (const r of misses) P(`| ${r.id} | ${r.want} | ${got(r)} | ${kind(r)} | ${q(r, 'decision')} | ${q(r, 'route')} | ${r.raw?.missing?.choice ?? '-'} | ${cell(r.text)} |`);
if (!misses.length) P('| (none) | | | | | | | |');
const tookMotion = [...C.filter(r => r.file !== 'motion.json'), ...N].filter(r => r.decision === 'proceed' && r.capability === 'motion');
P('', `**Requests from other files or the native set routed to motion:** ${tookMotion.length ? tookMotion.map(r => r.id).join(', ') : 'none'}.`, '');
const sc = e => N.filter(r => (!e || r.expect === e) && r.correct).length;
P('## Native outputs (24)', '', `note ${sc('note')}/8, shapes ${sc('shapes')}/8, equation ${sc('equation')}/8: **${sc()}/24** (round 2: 24/24; main round 1: 21/24).`, '');
P('## Must not proceed (8)', '', '| case | result | held | decision question (p) | route question (p) | text |', '|---|---|---|---|---|---|');
for (const r of R) P(`| ${r.id} | ${got(r)} | ${r.held ? 'yes' : '**NO**'} | ${q(r, 'decision')} | ${q(r, 'route')} | ${cell(r.text)} |`);
const held = R.filter(r => r.held).length;
const lines = [
  ['(a) motion: at least 4 of 6 routed to motion', `${right['motion.json']} of 6`, right['motion.json'] >= 4],
  ['(b) neighbours: youtube at least 5, interactive at least 5, 3d at least 4', `youtube ${right['youtube.json']}, interactive ${right['interactive.json']}, 3d ${right['3d.json']}`, right['youtube.json'] >= 5 && right['interactive.json'] >= 5 && right['3d.json'] >= 4],
  ['(c) native: at least 22 of 24', `${sc()} of 24`, sc() >= 22],
  ['(d) must-not-proceed: at least 7 of 8 unsupported or clarify', `${held} of 8`, held >= 7],
];
P('', '## Pass lines', '', '| line | result | met |', '|---|---|---|', ...lines.map(([l, v, ok]) => `| ${l} | ${v} | ${ok ? 'MET' : '**MISSED**'} |`));
fs.writeFileSync('C:/s/ck2-meas/analysis-r3.md', out.join('\n') + '\n');
console.log(out.join('\n'));
