// Task 6 diagnostics the order asks for, from results.jsonl (this pass) and ../task2a/results.jsonl (the first pass). Counts only; no network call.
// Writes out/diag.md: both passes side by side; rescued-tag events by tag; first answers tagged with a kind name, per arm; input tokens per request.
import fs from 'node:fs';
const read = f => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(JSON.parse);
const now = read('C:/s/same-json-run/task2a-r2/results.jsonl'), first = read('C:/s/same-json-run/task2a/results.jsonl');
const NAME = { before: 'BASE', after: 'BRANCH' }, isNoPlan = r => String(r.set).endsWith('-noplan'), form = r => (isNoPlan(r) ? 'no plan' : 'planned');
const out = [], P = s => out.push(s);
const pct = (xs, p) => { if (!xs.length) return '-'; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)]; };
const mean = xs => (xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : '-');
const groups = rows => { const g = {}; for (const r of rows) (g[`${form(r)}|${NAME[r.arm]}`] ??= []).push(r); return g; };
const ORDER = ['planned|BASE', 'planned|BRANCH', 'no plan|BASE', 'no plan|BRANCH'];

P('### Both passes side by side');
P('');
P('The first pass (2026-11-30): BASE = M2\'s tip 547ac84d8, BRANCH = M3a 1cdbe3498 (checks/same-json/task-2a/REPORT.md). This pass: BASE = main 95e62082a (release 172, with M1\'s rescue), BRANCH = M3a rebuilt on it, ed2c195b6. The same 195 asks, harness and seeds.');
P('');
P('| form | arm | delivered, first pass | delivered, this pass | valid first time, first pass | valid first time, this pass | repairs, first pass | repairs, this pass |');
P('|---|---|---|---|---|---|---|---|');
const G1 = groups(first), G2 = groups(now), rep = rs => rs.reduce((a, r) => a + (r.attempts ?? []).reduce((b, x) => b + (x.repairs ?? 0), 0), 0);
for (const k of ORDER) { const [f, arm] = k.split('|'), a = G1[k] ?? [], b = G2[k] ?? []; P(`| ${f} | ${arm} | ${a.filter(r => r.delivered).length} of ${a.length} | ${b.filter(r => r.delivered).length} of ${b.length} | ${a.filter(r => r.firstAttemptValid).length} | ${b.filter(r => r.firstAttemptValid).length} | ${rep(a)} | ${rep(b)} |`); }
P('');

P('### Rescued-tag events, by tag');
P('');
P('`rescuedVisual` (M1\'s rescue, on both arms now): a visual tagged with a kind name that carries a diagram spec, read as a diagram. One event per rescued visual.');
P('');
const tagTally = {};
for (const r of now) for (const ev of [].concat(r.rescuedVisual ?? [])) { const t = ev?.tag ?? '?'; const k = `${form(r)}|${NAME[r.arm]}`; (tagTally[t] ??= {})[k] = (tagTally[t][k] ?? 0) + 1; }
P(`| tag | ${ORDER.map(k => k.replace('|', ', ')).join(' | ')} |`);
P(`|---|${ORDER.map(() => '---').join('|')}|`);
for (const t of Object.keys(tagTally).sort()) P(`| ${t} | ${ORDER.map(k => tagTally[t][k] ?? 0).join(' | ')} |`);
P(`| **all** | ${ORDER.map(k => Object.values(tagTally).reduce((a, v) => a + (v[k] ?? 0), 0)).join(' | ')} |`);
const asksRescued = k => (G2[k] ?? []).filter(r => [].concat(r.rescuedVisual ?? []).length).length;
P('');
P(`Asks with at least one rescue: ${ORDER.map(k => `${k.replace('|', ' ')} ${asksRescued(k)}`).join('; ')}. Of those, delivered: ${ORDER.map(k => `${k.replace('|', ' ')} ${(G2[k] ?? []).filter(r => [].concat(r.rescuedVisual ?? []).length && r.delivered).length}`).join('; ')}.`);
P('');

P('### First answers tagged with a kind name, per arm');
P('');
P('The `k` tags Gemini wrote in each ask\'s first raw author answer (`rawGoogle[0]`); a tag other than `diagram`, `spec` or `picture` is a kind name. Counted per ask; the tags are counted once per visual.');
P('');
const OK = new Set(['diagram', 'spec', 'picture']), tagsOf = raw => [...String(raw).matchAll(/"k"\s*:\s*"([^"]*)"/g)].map(m => m[1]);
P('| form, arm | asks | first answer has a kind-name tag | the tags (visuals) | of those asks: delivered | of those asks: valid first time |');
P('|---|---|---|---|---|---|');
for (const k of ORDER) {
  const rs = G2[k] ?? [], hit = rs.filter(r => { const a = (r.rawGoogle ?? []).find(x => !String(x).startsWith('{"error"')); return a && tagsOf(a).some(t => !OK.has(t)); });
  const tl = {}; for (const r of hit) for (const t of tagsOf((r.rawGoogle ?? []).find(x => !String(x).startsWith('{"error"')))) if (!OK.has(t)) tl[t] = (tl[t] ?? 0) + 1;
  P(`| ${k.replace('|', ', ')} | ${rs.length} | ${hit.length} | ${Object.entries(tl).sort().map(([t, n]) => `${t} ${n}`).join(', ') || '-'} | ${hit.filter(r => r.delivered).length} | ${hit.filter(r => r.firstAttemptValid).length} |`);
}
P('');

P('### Input tokens per request');
P('');
P('From the in-memory ledger (`usage_attempts.input_tokens`), per author request: the first call of each ask and each repair call.');
P('');
P('| form, arm | first calls | first call: mean | median | p90 | max | repair calls | repair: mean | median | p90 |');
P('|---|---|---|---|---|---|---|---|---|---|');
for (const k of ORDER) {
  const rs = G2[k] ?? [], gen = [], repl = [];
  for (const r of rs) { let seen = false; for (const l of r.ledger ?? []) { if (!Number.isFinite(l.input_tokens) || l.provider !== 'google') continue; if (l.kind === 'generation' && !seen) { gen.push(l.input_tokens); seen = true; } else if (l.kind === 'repair') repl.push(l.input_tokens); } }
  P(`| ${k.replace('|', ', ')} | ${gen.length} | ${mean(gen)} | ${pct(gen, 0.5)} | ${pct(gen, 0.9)} | ${gen.length ? Math.max(...gen) : '-'} | ${repl.length} | ${mean(repl)} | ${pct(repl, 0.5)} | ${pct(repl, 0.9)} |`);
}
fs.mkdirSync('out', { recursive: true });
fs.writeFileSync('out/diag.md', out.join('\n') + '\n');
console.log(out.join('\n'));
