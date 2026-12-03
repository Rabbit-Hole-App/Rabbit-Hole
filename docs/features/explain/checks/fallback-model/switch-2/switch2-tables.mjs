// Release 173 Task 2: the four tables of SWITCH-2.md from m173/*.jsonl. Counts only; writes tables.md.
import fs from 'node:fs';
const rd = f => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(JSON.parse);
const pct = (xs, p) => { if (!xs.length) return '-'; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)]; };
const usd = rs => (rs.reduce((s, r) => s + (r.costMicros || 0), 0) / 1e6).toFixed(5);
const call = (r, m) => r.calls.find(c => c.model.includes(m));
const out = [], P = s => out.push(s);

const A = rd('a-summary.jsonl');
P('### a. The card summary as release 173 runs it (google-low: Gemini Flash Lite first, then inkling-2-mini; cap 1,000)', '');
P('| summaries | written by the first step (Gemini) | fell through to inkling-2-mini | none written | median ms | p90 ms | answers cut off at 1,000 | settled cost | line |', '|---|---|---|---|---|---|---|---|---|');
const aG = A.filter(r => r.result?.provider === 'google').length, aF = A.filter(r => r.result?.provider === 'fireworks').length, aN = A.filter(r => !r.result?.summary).length;
const aCut = A.reduce((s, r) => s + r.calls.filter(c => c.finish === 'length').length, 0);
P(`| ${A.length} | **${aG}** | ${aF} | ${aN} | ${pct(A.map(r => r.ms), 0.5)} | ${pct(A.map(r => r.ms), 0.9)} | ${aCut} | US$${usd(A)} | Gemini at least 16 of 20 and at most 1 with none: **${aG >= 16 && aN <= 1 ? 'met' : 'NOT MET'}** |`, '');
P('Gemini completion tokens per summary: min ' + Math.min(...A.map(r => call(r, 'gemini')?.usage?.completion_tokens ?? 0)) + ', median ' + pct(A.map(r => call(r, 'gemini')?.usage?.completion_tokens ?? 0), 0.5) + ', max ' + Math.max(...A.map(r => call(r, 'gemini')?.usage?.completion_tokens ?? 0)) + '.', '');

const B = rd('b-summary-fb.jsonl');
const bTok = B.map(r => call(r, 'inkling')?.usage).filter(Boolean), comp = bTok.map(u => u.completion_tokens), reas = bTok.map(u => u.completion_tokens_details?.reasoning_tokens ?? 0);
const bW = B.filter(r => r.result?.provider === 'fireworks').length, bCut = B.filter(r => call(r, 'inkling')?.finish === 'length').length;
P('### b. The summary\'s fallback: the same 20 cards with the Gemini step failed locally (inkling-2-mini writes; report only)', '');
P('| summaries | written by inkling-2-mini | none written | cut off at 1,000 | completion tokens: min | median | max | reasoning share (sum of reasoning / sum of completion) | inkling call ms: median / p90 | settled cost |', '|---|---|---|---|---|---|---|---|---|---|');
P(`| ${B.length} | **${bW}** | ${B.length - bW} | ${bCut} | ${Math.min(...comp)} | ${pct(comp, 0.5)} | ${Math.max(...comp)} | ${(100 * reas.reduce((a, b) => a + b, 0) / comp.reduce((a, b) => a + b, 0)).toFixed(1)}% | ${pct(B.map(r => call(r, 'inkling')?.ms).filter(Number.isFinite), 0.5)} / ${pct(B.map(r => call(r, 'inkling')?.ms).filter(Number.isFinite), 0.9)} | US$${usd(B)} |`, '');
P('Per card: ' + B.map(r => { const u = call(r, 'inkling')?.usage; return `${r.idx} ${u?.completion_tokens}/${u?.completion_tokens_details?.reasoning_tokens}${call(r, 'inkling')?.finish === 'length' ? ' (cut off)' : ''}`; }).join('; ') + ' (completion/reasoning tokens).', '');
for (const r of B.filter(r => !r.result?.summary)) { const c = call(r, 'inkling'); P(`The one with none (card ${r.idx}), verbatim: HTTP ${c.status}, finish_reason "${c.finish}", content ${JSON.stringify(c.content)}, usage ${JSON.stringify(c.usage)}.`, ''); }

const C = rd('c-audio.jsonl');
const cW = C.filter(r => r.result?.script).length;
P('### c. The audio script\'s fallback: 5 scripts with the Gemini step failed locally', '');
P('| scripts | written (by inkling-2-mini) | none | median ms | max ms | re-asked | exampleMissing | words of the kept script: min / max | settled cost | line |', '|---|---|---|---|---|---|---|---|---|---|');
P(`| ${C.length} | **${cW}** | ${C.length - cW} | ${pct(C.map(r => r.ms), 0.5)} | ${Math.max(...C.map(r => r.ms))} | ${C.filter(r => r.result?.check?.reasked).length} | ${C.filter(r => r.result?.check?.exampleMissing).length} | ${Math.min(...C.map(r => r.result?.check?.strippedWords ?? 0))} / ${Math.max(...C.map(r => r.result?.check?.strippedWords ?? 0))} | US$${usd(C)} | at least 4 of 5: **${cW >= 4 ? 'met' : 'NOT MET'}** |`, '');
P('Per script: ' + C.map(r => `${r.idx} ${r.result?.script ? 'written' : 'none (' + r.result?.outcome + ')'} by ${r.result?.scriptBy?.provider ?? '-'}, ${r.ms} ms, finish ${call(r, 'inkling')?.finish}, completion tokens ${call(r, 'inkling')?.usage?.completion_tokens}`).join('; ') + '.', '');

const D = rd('d-author.jsonl');
P('### d. fireworks-low as the Explain author\'s first step (inkling-2-mini, then Gemini), 20 planned asks of the gate list (report only)', '');
P('| asks | delivered | by inkling-2-mini | fell through to Gemini | valid on the first answer | repairs | median ms | p90 ms | answers cut off at 3,000 | settled cost |', '|---|---|---|---|---|---|---|---|---|---|');
const dCut = D.reduce((s, r) => s + (r.events ?? []).filter(e => e.event === 'learn_artifact_invalid' && /cut off/.test(e.error)).length, 0);
P(`| ${D.length} | **${D.filter(r => r.delivered).length}** | ${D.filter(r => r.authoredBy?.provider === 'fireworks').length} | ${D.filter(r => r.authoredBy?.provider === 'google').length} | ${D.filter(r => r.firstAttemptValid).length} | ${D.reduce((s, r) => s + (r.attempts ?? []).reduce((a, x) => a + (x.repairs ?? 0), 0), 0)} | ${pct(D.map(r => r.ms), 0.5)} | ${pct(D.map(r => r.ms), 0.9)} | ${dCut} | US$${usd(D)} |`, '');
P('Every refusal of d, verbatim:', '', '```');
for (const r of D) for (const e of (r.events ?? []).filter(e => e.event === 'learn_artifact_invalid')) P(`ask ${r.idx} (${r.prompt}; ${r.depth}): attempt ${e.attempt}: ${e.error}`);
for (const r of D) for (const x of (r.attempts ?? []).filter(x => x.outcome !== 'artifact' && x.outcome !== 'skipped')) P(`ask ${r.idx}: step ${x.provider} ${x.model}: ${x.outcome}${x.issues ? ': ' + x.issues.join(' / ') : ''}`);
P('```', '');
const total = [A, B, C, D].reduce((s, rs) => s + rs.reduce((t, r) => t + (r.costMicros || 0), 0), 0) / 1e6;
P(`Settled spend of the four items: US$${total.toFixed(4)} (planner calls of d add about US$0.0002 each, estimated).`);
fs.writeFileSync('tables.md', out.join('\n') + '\n');
console.log(out.join('\n'));
