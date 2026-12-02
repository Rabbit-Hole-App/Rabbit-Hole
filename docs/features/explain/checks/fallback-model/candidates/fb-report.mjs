// Task B report builder: reads fb/results.jsonl and writes out/CANDIDATES-body.md (the tables, the per-ask grid, every refusal verbatim). Counts only; no network call.
// usage: node fb-report.mjs results.jsonl out
import fs from 'node:fs';
const [RES = 'results.jsonl', OUT = 'out'] = process.argv.slice(2);
const rows = fs.readFileSync(RES, 'utf8').split('\n').filter(Boolean).map(JSON.parse);
const CANDS = [...new Set(rows.map(r => r.cand))];
const out = [], P = s => out.push(s);
const pct = (xs, p) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)]; };
const candRows = r => r.ledger.filter(l => l.model !== 'gemini-3.5-flash-lite');
const usd = m => `US$${(m / 1e6).toFixed(4)}`;
P('| candidate | asks tried | cards delivered | valid on its first answer | step ms median | step ms p90 | settled cost per ask | calls of unknown cost (timed out; reservation kept) | input tokens of the first call, mean |');
P('|---|---|---|---|---|---|---|---|---|');
for (const c of CANDS) {
  const rs = rows.filter(r => r.cand === c), ms = rs.map(r => r.stepMs).filter(Number.isFinite);
  const settled = rs.reduce((s, r) => s + candRows(r).filter(l => l.cost_state === 'settled').reduce((a, l) => a + (l.cost_micros || 0), 0), 0);
  const unknown = rs.flatMap(r => candRows(r).filter(l => l.cost_state !== 'settled'));
  const firstIn = rs.map(r => candRows(r).find(l => l.kind === 'generation' && Number.isFinite(l.input_tokens))?.input_tokens).filter(Number.isFinite);
  P(`| ${c} | ${rs.length} | ${rs.filter(r => r.delivered).length} | ${rs.filter(r => r.firstAnswerValid).length} | ${pct(ms, 0.5)} | ${pct(ms, 0.9)} | ${usd(settled / rs.length)} (settled ${usd(settled)} over ${rs.length}) | ${unknown.length} (${usd(unknown.reduce((a, l) => a + (l.reserved_micros || 0), 0))} reserved) | ${firstIn.length ? Math.round(firstIn.reduce((a, b) => a + b, 0) / firstIn.length) : '-'} (${firstIn.length} calls) |`);
}
P('');
P('Per ask (ok = card delivered; 1st = valid on its first answer; R = delivered after the one repair; the reason code when lost; step ms):');
P('');
P(`| ask | question | depth | plan (now / recorded) | ${CANDS.join(' | ')} |`);
P(`|---|---|---|---|${CANDS.map(() => '---').join('|')}|`);
const keys = [...new Set(rows.map(r => r.key))];
for (const k of keys) {
  const one = rows.find(r => r.key === k);
  const cell = c => { const r = rows.find(x => x.key === k && x.cand === c); if (!r) return 'not run'; return `${r.delivered ? (r.firstAnswerValid ? 'ok 1st' : 'ok R') : 'LOST ' + r.errorCode} ${r.stepMs ?? '-'} ms`; };
  P(`| ${k} | ${one.prompt} | ${one.depth} | ${one.planner === 'off' ? 'no plan' : `${one.plannerKind} / ${one.recordedPlannerKind}`} | ${CANDS.map(cell).join(' | ')} |`);
}
P('');
P('## Every refusal, verbatim');
P('');
P('Each refused answer as the server\'s validator worded it (`learn_artifact_invalid`, attempt 0 = the first answer, 1 = the repair), each provider error line, and the message of each lost ask. A delivered ask with no refusal is not listed.');
for (const c of CANDS) {
  P('');
  P(`### ${c}`);
  let n = 0;
  for (const r of rows.filter(x => x.cand === c)) {
    const warns = r.providerWarnings.filter(w => !w.includes('Task B harness')); // the harness's own local 503 for the Gemini step is not the candidate's
    if (!r.refusals.length && !warns.length && r.delivered) continue;
    n++;
    P('');
    P(`**${r.key}** (${r.prompt}; ${r.depth}; ${r.planner === 'off' ? 'no plan' : 'planned ' + r.plannerKind}): ${r.delivered ? 'delivered after the repair' : `LOST, ${r.errorCode}`}`);
    P('');
    P('```');
    for (const f of r.refusals) P(`attempt ${f.attempt}: ${f.error}`);
    for (const w of warns) P(`provider: ${w}`);
    for (const k of r.calls.filter(k => k.readError || k.error)) P(`call to ${k.model}${k.repair ? ' (repair)' : ''}: ${k.status ? `HTTP ${k.status}, headers after ${k.headersMs} ms, ` : ''}${k.readError || k.error} (the step's deadline ran out: ${k.model.startsWith('gemini') ? '12' : '8'} s, explanation-fast-chain.js CHAIN_ENDPOINTS)`);
    if (!r.delivered) P(`lost: ${r.failureMessage}`);
    P('```');
  }
  if (!n) P('', 'None.');
}
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(`${OUT}/CANDIDATES-body.md`, out.join('\n') + '\n');
console.log(`wrote ${OUT}/CANDIDATES-body.md: ${rows.length} runs, candidates ${CANDS.join(', ')}`);
