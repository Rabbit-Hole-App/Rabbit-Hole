// Release 173 Task A, items 2 and 4: the card summary (fireworks-low: inkling-2-mini FIRST, then Gemini Flash Lite) and the audio script with its Gemini step failed
// locally (so inkling-2-mini writes it as the fallback), on the switch commit fa06e4abb (C:/s/same-json-run/sw/trees/after). The real writeSummary / writeScript, the real
// spend transport against an in-memory ledger built from the tree's migrations (as the same-JSON bench harness does). Every provider call is recorded: status, ms, finish
// reason, usage, the answer's text. Keys are read by NAME from small-deploy/.env and never printed.
//   node sw-run.mjs --mode summary|audio [--n 20] [--out summary.jsonl]
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { parseArgs } from 'node:util';
const { values: a } = parseArgs({ options: { mode: { type: 'string' }, n: { type: 'string', default: '20' }, out: { type: 'string' }, tree: { type: 'string', default: 'C:/s/same-json-run/sw/trees/after' } } });
const TREE = a.tree + '/packages/control-plane/'; // modes: summary (as the tree runs it), summary-fb (its Gemini step failed locally), audio (its Gemini step failed locally)
const LOCAL_FAIL = a.mode === 'audio' || a.mode === 'summary-fb';
const ENV_FILE = 'C:/Users/cyudhist/Desktop/workspace/small-deploy/.env', NAMES = ['GEMINI_API_KEY', 'FIREWORKS_API_KEY'];
const keys = {};
for (const line of fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)) { const m = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)$/); if (m && NAMES.includes(m[1])) keys[m[1]] = m[2].trim().replace(/^(['"])(.*)\1$/, '$2'); }
for (const n of NAMES) if (!keys[n]) { console.error('missing key name', n); process.exit(2); }
const scrub = s => Object.values(keys).reduce((t, k) => t.split(k).join('<key>'), String(s));
const u = f => import('file:///' + TREE + 'src/' + f);
const [sum, aud, usage, models] = await Promise.all([u('explanation-summary.js'), u('explanation-audio.js'), u('learn-usage.js'), u('explanation-models.js')]);
if (models.CHAIN_STEPS.fireworks.model !== 'accounts/fireworks/models/inkling-2-mini') { console.error('tree is not the switch commit'); process.exit(2); }
const mig = f => fs.readFileSync(TREE + 'learn-migrations/' + f, 'utf8');
function ledger() {
  const sqlite = new DatabaseSync(':memory:');
  for (const f of ['0016-usage-operations.sql', '0022-usage-accounting.sql', '0027-usage-grants.sql']) sqlite.exec(mig(f));
  const turn = () => new Promise(r => setImmediate(r));
  const LEARN_DB = { prepare(text) { let args = []; return { bind(...v) { args = v; return this; }, first: async () => { await turn(); return sqlite.prepare(text).get(...args) || null; }, all: async () => { await turn(); return { results: sqlite.prepare(text).all(...args) }; }, run: async () => { await turn(); return { meta: { changes: sqlite.prepare(text).run(...args).changes } }; }, now: () => ({ meta: { changes: sqlite.prepare(text).run(...args).changes } }) }; },
    async batch(st) { await turn(); sqlite.exec('BEGIN'); try { const out = st.map(s => s.now()); sqlite.exec('COMMIT'); return out; } catch (e) { sqlite.exec('ROLLBACK'); throw e; } } };
  return { sqlite, LEARN_DB };
}
// The recorded cards: delivered BASE cards of the Task 6 pass (main 95e62082a), one per distinct question, spread evenly over the plan order.
const rows = fs.readFileSync('C:/s/same-json-run/task2a-r2/results.jsonl', 'utf8').split('\n').filter(Boolean).map(JSON.parse).filter(r => r.arm === 'before' && r.delivered);
const seen = new Set(), distinct = rows.sort((x, y) => x.idx - y.idx).filter(r => (seen.has(r.prompt) ? false : seen.add(r.prompt)));
const N = Number(a.n), cards = Array.from({ length: N }, (_, i) => distinct[Math.floor((i * distinct.length) / N)]);
const out = a.out ?? `${a.mode}.jsonl`;
const done = new Set(fs.existsSync(out) ? fs.readFileSync(out, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l).idx) : []);
for (const card of cards) {
  if (done.has(card.idx)) continue;
  const { sqlite, LEARN_DB } = ledger();
  const env = usage.withUsage({ SMALL_ENV: 'dev', ...keys, LEARN_DB, USAGE_PLATFORM_DAY_USD: '1000', AI_MONTHLY_ALLOWANCE_USD: '25' }, { feature: 'learn', now: Math.floor(Date.now() / 1000) });
  usage.noteUsageIdentity(env, { userId: 'u-sw', email: 'u-sw@example.test' });
  const calls = [], realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const req = JSON.parse(init.body), call = { model: req.model, max_tokens: req.max_tokens };
    calls.push(call);
    if (LOCAL_FAIL && req.model === 'gemini-3.5-flash-lite') { call.status = 503; call.local = true; return new Response(JSON.stringify({ error: { code: 503, message: 'sw harness: the Gemini step fails here on purpose (audio fallback measurement)' } }), { status: 503, headers: { 'content-type': 'application/json' } }); }
    const t0 = performance.now();
    try {
      const res = await realFetch(url, init), text = await res.clone().text();
      call.status = res.status; call.ms = Math.round(performance.now() - t0);
      try { const j = JSON.parse(text); call.finish = j.choices?.[0]?.finish_reason ?? null; call.usage = j.usage ?? null; call.content = j.choices?.[0]?.message?.content ?? null; call.served = j.model ?? null; if (!res.ok) call.error = scrub(text).slice(0, 1500); } catch { call.error = scrub(text).slice(0, 1500); }
      return res;
    } catch (e) { call.ms = Math.round(performance.now() - t0); call.error = scrub(e.name + ': ' + e.message); throw e; }
  };
  const { log, warn, error } = console; const lines = []; console.log = (...x) => lines.push(x.join(' ')); console.warn = console.log; console.error = () => {};
  const t0 = performance.now();
  let res = null, thrown = null;
  try {
    if (a.mode === 'summary' || a.mode === 'summary-fb') res = await sum.writeSummary(env, { title: card.title, body: card.body.replace(/```[\s\S]*?```/g, ' ').trim() }, 'org-sw', { userId: 'u-sw' });
    else if (a.mode === 'audio') res = await aud.writeScript(env, aud.scriptInputOf({ title: card.title, body: card.body, depth: card.depth, question: card.prompt }), 'org-sw', { userId: 'u-sw' });
    else throw new Error('mode');
  } catch (e) { thrown = scrub(e.stack || e.message); }
  const ms = Math.round(performance.now() - t0);
  Object.assign(console, { log, warn, error }); globalThis.fetch = realFetch;
  const ledgerRows = sqlite.prepare('SELECT kind, provider, model, cost_state, cost_micros, reserved_micros, input_tokens, output_tokens FROM usage_attempts ORDER BY rowid').all().map(r => ({ ...r }));
  sqlite.close();
  const rec = { idx: card.idx, set: card.set, prompt: card.prompt, depth: card.depth, title: card.title, ms, thrown, result: res && { ...res, script: res.script ?? null, transcript: undefined }, calls, logs: lines.map(scrub).slice(0, 20), ledger: ledgerRows,
    costMicros: ledgerRows.filter(l => l.cost_state === 'settled').reduce((s, l) => s + (l.cost_micros || 0), 0), upperMicros: ledgerRows.filter(l => l.model !== 'gemini-3.5-flash-lite' || !LOCAL_FAIL).reduce((s, l) => s + (l.cost_state === 'settled' ? l.cost_micros || 0 : l.reserved_micros || 0), 0) };
  fs.appendFileSync(out, JSON.stringify(rec) + '\n');
  const by = a.mode === 'audio' ? res?.scriptBy?.provider : res?.provider;
  console.log(`${card.idx} ${a.mode} ${res?.summary || res?.script ? 'ok' : 'FAIL ' + (res?.outcome ?? thrown?.slice(0, 80))} by=${by ?? '-'} ${ms}ms calls=${calls.map(c => `${c.model.split('/').pop()}:${c.status}/${c.finish ?? '-'}`).join(',')} cost=$${(rec.costMicros / 1e6).toFixed(5)}`);
}
