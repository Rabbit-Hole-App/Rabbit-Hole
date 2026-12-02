// Release 173 Task A item 2: the summary tables from summary.jsonl. Counts only; writes summary-table.md.
import fs from 'node:fs';
const L = fs.readFileSync('summary.jsonl', 'utf8').split('\n').filter(Boolean).map(JSON.parse);
const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)]; };
const ink = r => r.calls.find(c => c.model.includes('inkling')), gem = r => r.calls.find(c => c.model.includes('gemini'));
const out = [];
const fw = L.filter(r => r.result?.provider === 'fireworks').length, gm = L.filter(r => r.result?.provider === 'google').length, none = L.filter(r => !r.result?.summary).length;
const ms = L.map(r => r.ms), inkMs = L.map(r => ink(r)?.ms).filter(Number.isFinite);
const cut = L.filter(r => ink(r)?.finish === 'length').length, gTried = L.filter(r => gem(r)).length, gcut = L.filter(r => gem(r)?.finish === 'length').length;
out.push('| summaries | written by the Fireworks step (inkling-2-mini) | fell through to Gemini Flash Lite | none written | median ms (whole summary) | p90 ms | inkling-2-mini call: median / p90 ms | inkling answers cut off at the 300-token cap | Gemini answers cut off at it | settled cost |');
out.push('|---|---|---|---|---|---|---|---|---|---|');
out.push(`| 20 | **${fw}** | ${gm} | ${none} | ${pct(ms, 0.5)} | ${pct(ms, 0.9)} | ${pct(inkMs, 0.5)} / ${pct(inkMs, 0.9)} | **${cut} of 20** | ${gcut} of ${gTried} | US$${(L.reduce((s, r) => s + r.costMicros, 0) / 1e6).toFixed(5)} |`);
out.push('', 'Per card (each a recorded card of the Task 6 BASE arm, main 95e62082a; its prose without the diagram fences, as the route sends it):', '');
out.push('| card (idx) | question | written by | inkling-2-mini: finish, completion tokens (of them reasoning) | ms | the summary |', '|---|---|---|---|---|---|');
for (const r of L) { const c = ink(r); out.push(`| ${r.idx} | ${r.prompt} | ${r.result?.provider ?? `none (${r.result?.outcome})`} | ${c.finish}, ${c.usage?.completion_tokens} (${c.usage?.completion_tokens_details?.reasoning_tokens}) | ${r.ms} | ${String(r.result?.summary ?? '').split('|').join('/')} |`); }
out.push('', '**Every refusal, verbatim.** A summary step fails when its answer gives no usable sentence (`writeSummary`: an unreadable or empty answer is a failed step, and the next step runs). Each inkling-2-mini answer that did:', '', '```');
for (const r of L) { const c = ink(r); if (r.result?.provider !== 'fireworks') out.push(`card ${r.idx}: HTTP ${c.status}, finish_reason "${c.finish}", content ${JSON.stringify(c.content)}, usage ${JSON.stringify(c.usage)}`); }
out.push('```', '');
const g = L.find(r => !r.result?.summary);
if (g) { const c = gem(g); out.push(`The one summary that no step wrote (card ${g.idx}): Gemini Flash Lite also stopped at the cap. HTTP ${c.status}, finish_reason "${c.finish}", content ${JSON.stringify(c.content)}, usage ${JSON.stringify(c.usage)}. \`writeSummary\` returned \`{ summary: null, outcome: "${g.result?.outcome}" }\`.`, ''); }
fs.writeFileSync('summary-table.md', out.join('\n'));
console.log(out.slice(0, 3).join('\n'));
