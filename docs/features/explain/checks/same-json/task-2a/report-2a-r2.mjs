// Task 6 copy (text of two lines only): arm before = BASE = main 95e62082a (release 172), arm after = BRANCH = M3a rebuilt, ed2c195b6. Original header: M3a report builder: reads results.jsonl and writes REPORT-body.md and lost-asks.md.
// It counts; it does not judge whether a card is right. No file deletion, no child process, no network call.
// usage: node report-2a.mjs results.jsonl outDir
import fs from 'node:fs';
const [RES, OUT = 'out'] = process.argv.slice(2);
const rows = fs.readFileSync(RES, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
const ARMS = ['before', 'after'], NAME = { before: 'BASE', after: 'BRANCH' };
const isNoPlan = r => String(r.set).endsWith('-noplan');
const forms = { planned: rows.filter(r => !isNoPlan(r)), noplan: rows.filter(isNoPlan) };
const out = [], P = s => out.push(s);
const pct = (xs, p) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)]; };
const repairsOf = r => (r.attempts ?? []).reduce((a, x) => a + (x.repairs ?? 0), 0);
const cost = rs => rs.reduce((s, r) => s + (r.costMicros || 0) + 200, 0) / 1e6;
const gens = r => (r.ledger ?? []).filter(l => l.kind === 'generation' || l.kind === 'repair');
const firstGenIn = r => { const g = (r.ledger ?? []).find(l => l.kind === 'generation' && Number.isFinite(l.input_tokens)); return g ? g.input_tokens : null; };
const sumIn = r => gens(r).reduce((a, l) => a + (Number.isFinite(l.input_tokens) ? l.input_tokens : 0), 0);
const mean = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const errors = r => (r.events ?? []).filter(e => e.event === 'learn_artifact_invalid').map(e => String(e.error));
const rightFirst = r => r.delivered && r.plannerKind && (r.kinds ?? []).length > 0 && r.kinds[0] === r.plannerKind;
const anyOfKind = r => r.delivered && r.plannerKind && (r.kinds ?? []).includes(r.plannerKind);

const stat = rs => {
  const known = rs.filter(r => r.firstAttemptValid != null), withPlan = rs.filter(r => r.plannerKind && r.delivered && (r.kinds ?? []).length > 0);
  return { n: rs.length, delivered: rs.filter(r => r.delivered).length, lost: rs.filter(r => !r.delivered).length, valid1: known.filter(r => r.firstAttemptValid).length, known: known.length,
    repairs: rs.reduce((a, r) => a + repairsOf(r), 0), planned: withPlan.length, rightFirst: withPlan.filter(rightFirst).length, anyKind: withPlan.filter(anyOfKind).length,
    ms: rs.map(r => r.ms).filter(Number.isFinite), cost: cost(rs), in1: rs.map(firstGenIn).filter(x => x != null), inAll: rs.map(sumIn), moved: rs.filter(r => r.movedToNextProvider).length };
};
const per100 = (n, d) => (d ? (100 * n) / d : null);
const f1 = x => (x == null ? '-' : x.toFixed(1));

P('## Measurement\n');
P(`Profile google-low, a different seed for every ask (bench-<idx>-<rep>), the in-process same-JSON harness (the one of the M1 measurement, one change: an ask with planner:off runs with the planner off). BASE = main 95e62082a, release 172 (arm before), BRANCH = M3a rebuilt on it, ed2c195b6 (arm after). Asks: one pass of the gate benchmark's ask list (158 (set, id, depth) asks; the 23 flagged needsPicture are left out because this harness draws no pictures and the picture-only card is M3b): **${forms.planned.filter(r => r.arm === 'before').length} planned asks** (planner on) and the first 60 of the same asks again with the **planner off**; ${rows.length} runs in all; settled cost US$${cost(rows).toFixed(3)} (stop line US$5.00). The machine was not otherwise quiet, so the milliseconds compare the two arms (they alternate) and not other runs.\n`);
P('Columns: **delivered**; **valid first time** (the first author answer needed no repair); **repairs** (summed); **right kind** = delivered cards whose FIRST diagram is of the kind the planner chose (counted over the delivered cards that have a recorded planner kind and a diagram), and **any diagram of the planned kind**; **input tokens** = the ledger\'s input tokens of the first author call (mean) and of all author and repair calls (mean per ask); the planner is a model call of its own, so the planned kind can differ between the two arms for the same ask.\n');

for (const [form, rs] of Object.entries(forms)) {
  P(`### ${form === 'planned' ? 'Planned (planner on)' : 'No plan (planner off)'}\n`);
  P('| arm | asks | delivered | lost | valid first time | repairs | right kind (first diagram) | any diagram of the planned kind | median ms | p90 ms | mean input tokens, first call | mean input tokens, all calls per ask | settled cost (US$) |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  const S = {};
  for (const arm of ARMS) {
    const s = S[arm] = stat(rs.filter(r => r.arm === arm));
    P(`| ${NAME[arm]} | ${s.n} | ${s.delivered} | ${s.lost} | ${s.valid1}/${s.known} | ${s.repairs} | ${s.rightFirst}/${s.planned} | ${s.anyKind}/${s.planned} | ${pct(s.ms, 0.5)} | ${pct(s.ms, 0.9)} | ${f1(mean(s.in1))} | ${f1(mean(s.inAll))} | ${s.cost.toFixed(3)} |`);
  }
  const b = S.before, a = S.after;
  P(`\n**Pass-line numbers, ${form}, per 100 asks** (BASE minus BRANCH for delivered and valid first time, BRANCH minus BASE for right kind; the order's line: delivered not below BASE by more than 1, valid first time not below BASE by more than 3, right kind not below BASE, and, in the order, median ms not above BASE is an M3 (old text) item that the reviewer's M3a text drops):\n`);
  P('| number | BASE per 100 | BRANCH per 100 | difference (BRANCH - BASE) | line | met |\n|---|---|---|---|---|---|');
  const dl = per100(a.delivered, a.n) - per100(b.delivered, b.n), vf = per100(a.valid1, a.known) - per100(b.valid1, b.known), rk = per100(a.rightFirst, a.planned) - per100(b.rightFirst, b.planned);
  P(`| delivered | ${f1(per100(b.delivered, b.n))} | ${f1(per100(a.delivered, a.n))} | ${f1(dl)} | not below BASE by more than 1 | ${dl >= -1 ? 'yes' : 'NO'} |`);
  P(`| valid first time | ${f1(per100(b.valid1, b.known))} | ${f1(per100(a.valid1, a.known))} | ${f1(vf)} | not below BASE by more than 3 | ${vf >= -3 ? 'yes' : 'NO'} |`);
  if (b.planned && a.planned) P(`| right kind (first diagram = planned kind) | ${f1(per100(b.rightFirst, b.planned))} | ${f1(per100(a.rightFirst, a.planned))} | ${f1(rk)} | not below BASE | ${rk >= 0 ? 'yes' : 'NO'} |`);
  else P('| right kind | (no planner kind recorded: planner off) | | | | n/a |');
  P('');
}

P('### By set (delivered / valid first time / right kind, BASE then BRANCH)\n');
P('| form | set | asks | BASE delivered | BRANCH delivered | BASE valid first time | BRANCH valid first time | BASE right kind | BRANCH right kind |\n|---|---|---|---|---|---|---|---|---|');
for (const [form, rs] of Object.entries(forms)) {
  const sets = [...new Set(rs.map(r => r.set))];
  for (const set of sets) {
    const b = stat(rs.filter(r => r.set === set && r.arm === 'before')), a = stat(rs.filter(r => r.set === set && r.arm === 'after'));
    P(`| ${form} | ${set} | ${b.n} | ${b.delivered} | ${a.delivered} | ${b.valid1}/${b.known} | ${a.valid1}/${a.known} | ${b.rightFirst}/${b.planned} | ${a.rightFirst}/${a.planned} |`);
  }
}
P('');

P('### Asks where the two arms differ (delivered, valid first time, planned kind, first diagram kind)\n');
P('| idx | form | set | ask | depth | BASE: delivered / valid1 / planned kind / first kind / repairs | BRANCH: delivered / valid1 / planned kind / first kind / repairs |\n|---|---|---|---|---|---|---|');
const idxs = [...new Set(rows.map(r => r.idx))].sort((x, y) => x - y);
let differ = 0;
const cell = r => (r ? `${r.delivered ? 'yes' : 'NO'} / ${r.firstAttemptValid} / ${r.plannerKind ?? '-'} / ${(r.kinds ?? [])[0] ?? '-'} / ${repairsOf(r)}` : 'not run');
for (const i of idxs) {
  const b = rows.find(r => r.idx === i && r.arm === 'before'), a = rows.find(r => r.idx === i && r.arm === 'after');
  if (!b || !a) continue;
  const sig = r => `${r.delivered}|${r.firstAttemptValid}|${r.plannerKind}|${(r.kinds ?? [])[0]}|${repairsOf(r)}`;
  if (sig(a) === sig(b)) continue;
  differ++;
  P(`| ${i} | ${isNoPlan(b) ? 'no plan' : 'planned'} | ${b.set} | ${String(b.prompt).slice(0, 60).replace(/\|/g, '/')} | ${b.depth} | ${cell(b)} | ${cell(a)} |`);
}
P(`\n${differ} of ${idxs.length} asks differ in at least one of these five fields; the model, the planner and the seed are the same, the text of part 4 is the only change the branch makes, and a provider answers differently from one call to the next, so some difference is noise.\n`);

P('### Refusal events by arm (counts of events, not asks)\n');
const ev = {};
for (const r of rows) for (const e of errors(r)) { const k = `${NAME[r.arm]} | ${isNoPlan(r) ? 'no plan' : 'planned'} | ${e.split(':')[0]}`; ev[k] = (ev[k] ?? 0) + 1; }
P('| arm | form | event | count |\n|---|---|---|---|');
for (const [k, v] of Object.entries(ev).sort()) P(`| ${k.split(' | ').join(' | ')} | ${v} |`);
if (!Object.keys(ev).length) P('| (none) | | | 0 |');
P('');
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(OUT + '/REPORT-body.md', out.join('\n') + '\n');

const lost = rows.filter(r => !r.delivered);
const L = ['# Every lost ask with all its events, verbatim\n', `${lost.length} asks without a card (all arms, both forms). Each block: idx, arm, form, set, id, depth, error code, failure message, attempts, then the events array exactly as recorded.\n`];
for (const r of lost) L.push(`## idx ${r.idx}, ${NAME[r.arm]}, ${isNoPlan(r) ? 'no plan' : 'planned'}, ${r.set}, ${r.tag ?? ''}, ${r.depth}\n\nprompt: ${r.prompt}\n\nerrorCode: ${r.errorCode}\n\nfailureMessage: ${r.failureMessage}\n\nattempts: ${JSON.stringify(r.attempts)}\n\nevents:\n\n\`\`\`json\n${JSON.stringify(r.events, null, 1)}\n\`\`\`\n`);
if (!lost.length) L.push('(no lost ask)\n');
fs.writeFileSync(OUT + '/lost-asks.md', L.join('\n'));
const sb = stat(forms.planned.filter(r => r.arm === 'before')), sa = stat(forms.planned.filter(r => r.arm === 'after'));
console.log(`wrote ${OUT}/REPORT-body.md and lost-asks.md (${lost.length} lost); planned: BASE delivered ${sb.delivered}/${sb.n} BRANCH ${sa.delivered}/${sa.n}`);
