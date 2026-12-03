// Stage 1 (the switch) analysis, no network: results.jsonl of run-sw1.mjs (arm before = MAIN f9d50be5e, arm after = BRANCH 735efd40f).
// Per declared reference: asks, delivered, valid first time, shown (the reference in the request's references), distinct number sets of the delivered cards
// (numbers-of.mjs: every number the mask hides, sorted), per arm. Totals, the pass line per 100 asks, ms. For the 14 kind-derived references: delivered cards
// whose derived fields differ from derived.js (derived-check.mjs, tree = the branch). References with 0 of 3 balanced asks delivered on BRANCH. Every lost ask.
import fs from 'node:fs';
const { numbersOf } = await import('file:///C:/s/sw1-out/numbers-of.mjs');
const { derivedCheck } = await import('file:///C:/s/sw1-out/derived-check.mjs');
const rows = fs.readFileSync('C:/s/same-json-run/sw1/results.jsonl', 'utf8').split('\n').filter(Boolean).map(JSON.parse);
const KIND_DERIVED = new Set(['aligned-distribution-drift', 'bayesian-search-surrogate', 'class-conditional-densities', 'classification-cost-matrix', 'clustering-inertia-elbow', 'contextual-time-anomaly', 'figure-gallery-depth-attention', 'figure-retro-chunk-attention', 'forecast-horizon-uncertainty', 'ml-transformer-attention-across-distance', 'ml-transformer-attention-softmax', 'ml-transformer-cross-attention', 'pool-fired-tile-widths', 'pool-sunflower-tray-heights']);
const NAME = { before: 'MAIN', after: 'BRANCH' };
const pct = (xs, p) => { if (!xs.length) return '-'; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)]; };
const per100 = (n, d) => (d ? (100 * n) / d : 0);
const out = [], P = (...s) => out.push(...s);
const refs = [...new Set(rows.map(r => r.refId))];
const tot = arm => { const rs = rows.filter(r => r.arm === arm); return { n: rs.length, del: rs.filter(r => r.delivered).length, v1: rs.filter(r => r.firstAttemptValid).length, ms: rs.map(r => r.ms).filter(Number.isFinite), cost: rs.reduce((s, r) => s + (r.costMicros || 0) + 200, 0) / 1e6, shown: rs.filter(r => (r.references ?? []).includes(r.refId)).length }; };
const M = tot('before'), B = tot('after');
const dl = per100(B.del, B.n) - per100(M.del, M.n), vf = per100(B.v1, B.n) - per100(M.v1, M.n);
P('| arm | asks | delivered | valid first time | the reference shown | median ms | p90 ms | settled cost |', '|---|---|---|---|---|---|---|---|');
for (const [a, t] of [['MAIN', M], ['BRANCH', B]]) P(`| ${a} | ${t.n} | ${t.del} | ${t.v1} | ${t.shown} | ${pct(t.ms, 0.5)} | ${pct(t.ms, 0.9)} | US$${t.cost.toFixed(3)} |`);
P('', '**Pass line per 100 asks** (delivered not below MAIN by more than 1; valid first time not below MAIN by more than 3):', '');
P('| number | MAIN per 100 | BRANCH per 100 | BRANCH - MAIN | line | met |', '|---|---|---|---|---|---|');
P(`| delivered | ${per100(M.del, M.n).toFixed(1)} | ${per100(B.del, B.n).toFixed(1)} | ${dl.toFixed(1)} | not below by more than 1 | ${dl >= -1 ? 'yes' : 'NO'} |`);
P(`| valid first time | ${per100(M.v1, M.n).toFixed(1)} | ${per100(B.v1, B.n).toFixed(1)} | ${vf.toFixed(1)} | not below by more than 3 | ${vf >= -3 ? 'yes' : 'NO'} |`);
P('', '### Per reference', '', 'Delivered and valid first time are counted over all asks of the reference (3 balanced, plus 2 brief and 2 detailed for every fourth). Distinct number sets: how many different sets of numbers the delivered cards carry (1 = every card has the same numbers).', '');
P('| reference | kind-derived | asks per arm | MAIN delivered | BRANCH delivered | MAIN valid first | BRANCH valid first | MAIN distinct number sets | BRANCH distinct number sets | BRANCH shown |', '|---|---|---|---|---|---|---|---|---|---|');
const zero = [], derivedBad = [];
let derivedCards = 0;
for (const id of refs) {
  const g = arm => rows.filter(r => r.refId === id && r.arm === arm);
  const distinct = arm => new Set(g(arm).filter(r => r.delivered).map(r => JSON.stringify(numbersOf(r.diagrams)))).size;
  const bal = g('after').filter(r => r.depth === 'balanced');
  if (bal.length && !bal.some(r => r.delivered)) zero.push(id);
  if (KIND_DERIVED.has(id)) for (const r of g('after').filter(r => r.delivered)) for (const d of r.diagrams ?? []) { const c = derivedCheck(d); derivedCards++; if (!c.ok) derivedBad.push(`BRANCH ask ${r.idx} (${id}, ${r.depth}): ${JSON.stringify(c.fields?.filter?.(f => f.status === 'differs') ?? c).slice(0, 400)}`); }
  P(`| ${id} | ${KIND_DERIVED.has(id) ? 'yes' : ''} | ${g('before').length} | ${g('before').filter(r => r.delivered).length} | ${g('after').filter(r => r.delivered).length} | ${g('before').filter(r => r.firstAttemptValid).length} | ${g('after').filter(r => r.firstAttemptValid).length} | ${distinct('before')} | ${distinct('after')} | ${g('after').filter(r => (r.references ?? []).includes(id)).length} |`);
}
P('', `**References with 0 of their 3 balanced asks delivered on BRANCH** (taken out of the batch): ${zero.length ? zero.join(', ') : 'none'}.`, '');
P(`**Kind-derived references:** ${derivedCards} delivered BRANCH diagrams checked with derived.js; **${derivedBad.length} differ** (expected 0).`, '');
if (derivedBad.length) P('```', ...derivedBad, '```', '');
P('### Every lost ask, verbatim', '', '```');
const lost = rows.filter(r => !r.delivered);
if (!lost.length) P('none');
for (const r of lost) { P(`${NAME[r.arm]} ask ${r.idx} (${r.refId}; ${r.depth}): ${r.errorCode}: ${r.failureMessage}`); for (const e of (r.events ?? []).filter(e => e.event === 'learn_artifact_invalid')) P(`  attempt ${e.attempt}: ${e.error}`); }
P('```');
fs.writeFileSync('C:/s/same-json-run/sw1/analysis.md', out.join('\n') + '\n');
console.log(out.slice(0, 9).join('\n'));
console.log('zero:', zero.join(',') || 'none', '| derived cards', derivedCards, 'differ', derivedBad.length, '| lost', lost.length);
