// Task B (reviewer's order 2026-12-02): the fallback candidates, each as the SECOND step of google-low, on the 13 asks whose two Gemini answers were refused
// (four/results.jsonl and task2a/results.jsonl, arm 'before' only). Derived from task2a/run-2a.mjs (the same-JSON bench harness): the same env, ledger, seed
// (requestSeed bench-<idx>-<rep>), depth, planner setting and record fields, on one tree: main 95e62082a (C:/s/same-json-run/fb/tree, patched by patch-tree.mjs
// so a profile fb-<name> is google-low with its fallback step replaced by the candidate).
// The Gemini step (gemini-3.5-flash-lite) is not called: its request is answered here with HTTP 503, so the chain moves on as after the recorded failures.
// main's chain sends the next step the SAME request (explanation-fast-chain.js: "the SAME request runs on the next step"; the request is built from the
// input and options only), so the candidate receives exactly the request main builds today for the fallback step, with its own model id.
// The plan: one real TypeSafe planner call per ask, cached in plans/<key>.json and replayed for every candidate, so all candidates get the same plan.
//   node fb-run.mjs --capture                 google-low as on main, the Fireworks request saved to requests/<key>.json and answered here with 404 (no model call); fills the plan cache
//   node fb-run.mjs --cands a,b,c [--cap 1.00] [--spent 0.0109]   the measurement; resumable; stops at the stop line (exit 3)
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { parseArgs } from 'node:util';
const { values: a } = parseArgs({ options: { capture: { type: 'boolean', default: false }, cands: { type: 'string', default: '' }, cap: { type: 'string', default: '1.00' }, spent: { type: 'string', default: '0' }, out: { type: 'string', default: 'results.jsonl' }, only: { type: 'string' } } });
const D = 'C:/s/same-json-run/fb/', TREE = D + 'tree/packages/control-plane/';
const ENV_FILE = 'C:/Users/cyudhist/Desktop/workspace/small-deploy/.env', NAMES = ['GEMINI_API_KEY', 'FIREWORKS_API_KEY', 'TYPESAFE_API_KEY'];
const keys = {};
for (const line of fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)) { const m = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)$/); if (m && NAMES.includes(m[1])) keys[m[1]] = m[2].trim().replace(/^(['"])(.*)\1$/, '$2'); }
for (const n of NAMES) if (!keys[n]) { console.error('missing key name', n); process.exit(2); } // names only; a value is never printed
const scrub = s => Object.values(keys).reduce((t, k) => t.split(k).join('<key>'), String(s));
const CANDS = { 'gemini-3.5-flash': { provider: 'google', model: 'gemini-3.5-flash', credentialRef: 'GEMINI_API_KEY' } };
for (const id of ['deepseek-v4p1-flash', 'deepseek-v4p1-flash-1017', 'glm-5p3-flash', 'hy4-flash', 'inkling-2-mini', 'inkling-2-small', 'minimax-m3', 'minimax-m3p1-flash', 'nemotron-lightning-3p5-30b-a3b'])
  CANDS[id] = { provider: 'fireworks', model: `accounts/fireworks/models/${id}`, credentialRef: 'FIREWORKS_API_KEY' };
const chosen = a.capture ? [] : a.cands.split(',').filter(Boolean);
for (const c of chosen) if (!CANDS[c]) { console.error('unknown candidate', c); process.exit(2); }
globalThis.__FB_STEPS = chosen.map(c => [c, CANDS[c]]);
const u = f => import('file:///' + TREE + 'src/' + f);
const [art, vis, usage] = await Promise.all([u('learn-artifact.js'), u('explanation-visuals.js'), u('learn-usage.js')]);
const mig = f => fs.readFileSync(TREE + 'learn-migrations/' + f, 'utf8');
const PLANNER_EST_MICROS = 200;

// The 13 asks.
const asks = [];
for (const [src, res, planf] of [['four', 'C:/s/same-json-run/four/results.jsonl', 'C:/s/same-json-run/four/plan.json'], ['task2a', 'C:/s/same-json-run/task2a/results.jsonl', 'C:/s/same-json-run/task2a/plan.json']]) {
  const P = new Map(JSON.parse(fs.readFileSync(planf, 'utf8')).items.map(i => [i.idx, i]));
  for (const l of fs.readFileSync(res, 'utf8').split('\n').filter(Boolean)) {
    const r = JSON.parse(l); if (r.arm !== 'before') continue;
    const g = (r.attempts || []).find(x => x.provider === 'google');
    if (!(g?.failedOn?.length === 2 && g.failedOn.every(x => x === 'validation_error'))) continue;
    const item = P.get(r.idx); if (item.roadmap) throw new Error('roadmap item not supported here');
    asks.push({ key: `${src}-${r.idx}`, src, item, recorded: { plannerKind: r.plannerKind, issues: g.issues, failureMessage: r.failureMessage } });
  }
}
if (asks.length !== 13) { console.error('expected 13 asks, found', asks.length); process.exit(2); }

function ledger() {
  const sqlite = new DatabaseSync(':memory:');
  for (const f of ['0016-usage-operations.sql', '0022-usage-accounting.sql', '0027-usage-grants.sql']) sqlite.exec(mig(f));
  const turn = () => new Promise(r => setImmediate(r));
  const LEARN_DB = { prepare(text) { let args = []; return { bind(...v) { args = v; return this; }, first: async () => { await turn(); return sqlite.prepare(text).get(...args) || null; }, all: async () => { await turn(); return { results: sqlite.prepare(text).all(...args) }; }, run: async () => { await turn(); return { meta: { changes: sqlite.prepare(text).run(...args).changes } }; }, now: () => ({ meta: { changes: sqlite.prepare(text).run(...args).changes } }) }; },
    async batch(st) { await turn(); sqlite.exec('BEGIN'); try { const out = st.map(s => s.now()); sqlite.exec('COMMIT'); return out; } catch (e) { sqlite.exec('ROLLBACK'); throw e; } } };
  return { sqlite, LEARN_DB };
}
const reduce = t => { let s = ''; for (const l of t.split('\n')) if (l.startsWith('data:') && !l.includes('[DONE]')) { try { const c = JSON.parse(l.slice(5)).choices?.[0]; s += (c?.delta?.content ?? c?.message?.content ?? ''); } catch { /* partial */ } } return s || t.slice(0, 30000); };
const GEMINI = 'generativelanguage.googleapis.com', FIREWORKS = 'api.fireworks.ai', PLANNER = 'typesafe';
for (const d of ['plans', 'requests']) fs.mkdirSync(D + d, { recursive: true });

async function runOne(ask, cand) {
  const { item } = ask, { sqlite, LEARN_DB } = ledger();
  const env = usage.withUsage({ SMALL_ENV: 'dev', EXPLANATION_MODEL_PROFILE: cand ? `fb-${cand}` : 'google-low', EXPLANATION_PLANNER: item.planner === 'off' ? 'off' : 'jev', EXPLANATION_INTERACTIONS: 'true', ...keys, LEARN_DB, USAGE_PLATFORM_DAY_USD: '1000', AI_MONTHLY_ALLOWANCE_USD: '25' }, { feature: 'learn', now: Math.floor(Date.now() / 1000) });
  usage.noteUsageIdentity(env, { userId: 'u-fb', email: 'u-fb@example.test' });
  const visuals = vis.deriveVisualRequirements(vis.requirementText({ args: item.prompt }));
  const input = { command: 'explanation', args: item.prompt, selection: null, context: null, requestSeed: `bench-${item.idx}-${item.rep ?? 0}`, ...(item.depth !== 'balanced' ? { depth: item.depth } : {}), ...(visuals?.items.length ? { visualRequirements: visuals } : {}) };
  const events = [], warnings = [], calls = [], raw = [], pending = [];
  const keep = new Set(['explanation_step', 'learn_artifact_invalid', 'explanation_planner_failed', 'explanation_matrix_coerced', 'explanation_gemini_schema_over_limit']);
  const grab = (...x) => { const s0 = x.map(v => (typeof v === 'string' ? v : JSON.stringify(v))).join(' '); for (const s of x) if (typeof s === 'string' && s.startsWith('{')) { try { const j = JSON.parse(s); if (keep.has(j.event)) { events.push(j); return; } } catch { /* not ours */ } } if (/provider error/.test(s0)) warnings.push(scrub(s0).slice(0, 1000)); };
  const { log, warn, error } = console, realFetch = globalThis.fetch;
  let stepStart = null;
  globalThis.fetch = async (url, init) => {
    const u0 = String(url);
    if (u0.includes(PLANNER)) {
      const f = `${D}plans/${ask.key}.json`;
      if (fs.existsSync(f)) { const c = JSON.parse(fs.readFileSync(f, 'utf8')); return new Response(c.body, { status: c.status, headers: { 'content-type': c.type } }); }
      const res = await realFetch(url, init), body = await res.text();
      fs.writeFileSync(f, JSON.stringify({ status: res.status, type: res.headers.get('content-type') ?? 'application/json', body }));
      return new Response(body, { status: res.status, headers: { 'content-type': res.headers.get('content-type') ?? 'application/json' } });
    }
    const req = JSON.parse(init.body);
    if (u0.includes(GEMINI) && req.model === 'gemini-3.5-flash-lite') return new Response(JSON.stringify({ error: { code: 503, message: 'Task B harness: the Gemini step fails here on purpose (the recorded ask had both Gemini answers refused)', status: 'UNAVAILABLE' } }), { status: 503, headers: { 'content-type': 'application/json' } });
    if (a.capture) {
      if (u0.includes(FIREWORKS)) { fs.writeFileSync(`${D}requests/${ask.key}.json`, JSON.stringify(req)); return new Response(JSON.stringify({ error: { message: 'Task B capture: not sent', code: 'NOT_FOUND' } }), { status: 404, headers: { 'content-type': 'application/json' } }); }
      throw new Error('capture: unexpected call to ' + u0);
    }
    if (!(u0.includes(GEMINI) || u0.includes(FIREWORKS))) throw new Error('unexpected call to ' + u0);
    stepStart ??= performance.now();
    const t0 = performance.now(), call = { model: req.model, repair: req.messages.some(m => /Reply with the complete corrected JSON object/.test(m.content ?? '')), promptChars: JSON.stringify(req.messages).length };
    calls.push(call);
    try {
      const res = await realFetch(url, init);
      call.status = res.status; call.headersMs = Math.round(performance.now() - t0);
      const slot = raw.push('') - 1;
      pending.push(res.clone().text().then(t => { raw[slot] = res.ok ? reduce(t) : scrub(t).slice(0, 2000); call.ms = Math.round(performance.now() - t0); }).catch(e => { call.readError = scrub(e.message); }));
      return res;
    } catch (e) { call.error = scrub(e.message); call.ms = Math.round(performance.now() - t0); throw e; }
  };
  console.log = grab; console.warn = grab; console.error = () => {};
  const trace = {}, t0 = performance.now();
  let out = null, thrown = null;
  try { out = await art.generateArtifact(env, input, { trace }); } catch (e) { thrown = e; }
  const tEnd = performance.now();
  Object.assign(console, { log, warn, error }); globalThis.fetch = realFetch;
  await Promise.all(pending);
  const rows = sqlite.prepare('SELECT kind, provider, model, cost_state, cost_micros, reserved_micros, input_tokens, output_tokens FROM usage_attempts ORDER BY rowid').all().map(r => ({ ...r }));
  sqlite.close();
  const res = out ?? {}, attempts = res.attempts ?? thrown?.attempts ?? [];
  const candStep = attempts.find(x => x.provider === (CANDS[cand]?.provider) && x.model === CANDS[cand]?.model) ?? null;
  const delivered = res.result === 'artifact';
  const settled = rows.filter(r => r.cost_state === 'settled').reduce((s, r) => s + (r.cost_micros || 0), 0);
  const upper = rows.reduce((s, r) => s + (r.cost_state === 'settled' ? r.cost_micros || 0 : r.reserved_micros || r.cost_micros || 0), 0);
  const body = delivered ? res.block.body : null;
  return { key: ask.key, src: ask.src, idx: ask.item.idx, cand: cand ?? 'capture', prompt: ask.item.prompt, depth: ask.item.depth, planner: ask.item.planner ?? 'jev', requestSeed: input.requestSeed,
    plannerKind: trace.plannerKind ?? null, recordedPlannerKind: ask.recorded.plannerKind, samePlannerKind: (trace.plannerKind ?? null) === ask.recorded.plannerKind,
    delivered, result: res.result ?? 'error', errorCode: delivered ? null : (thrown?.code ?? res.reason ?? res.code ?? null), failureMessage: delivered ? null : scrub(String(res.error ?? res.message ?? thrown?.message ?? '')),
    candStep, firstAnswerValid: candStep ? candStep.outcome === 'artifact' && (candStep.repairs ?? 0) === 0 : false, attempts,
    stepMs: stepStart == null ? null : Math.round(tEnd - stepStart), totalMs: Math.round(tEnd - t0), calls,
    refusals: events.filter(e => e.event === 'learn_artifact_invalid').map(e => ({ attempt: e.attempt, error: e.error })), providerWarnings: warnings, events: events.filter(e => e.event !== 'explanation_step'),
    authoredBy: res.block?.authoredBy ?? null, title: res.block?.title ?? null, body, rawAnswers: raw, ledger: rows, costMicros: settled, costMicrosUpper: upper };
}

const outF = D + a.out;
if (a.capture) {
  for (const ask of asks) { const r = await runOne(ask, null); console.log(ask.key, 'captured', fs.existsSync(`${D}requests/${ask.key}.json`), 'plannerKind', r.plannerKind, 'recorded', r.recordedPlannerKind, 'attempts', JSON.stringify(r.attempts.map(x => x.provider + ':' + x.outcome))); }
  process.exit(0);
}
const lines = () => (fs.existsSync(outF) ? fs.readFileSync(outF, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : []);
const CAP = Math.round(Number(a.cap) * 1e6), PRIOR = Math.round(Number(a.spent) * 1e6);
// The gemini-3.5-flash-lite row is the step answered here with a local 503 (never sent), so its reservation is not spend; every other row counts settled, or reserved when unknown (a timed-out call may have been billed).
const realUpper = r => r.ledger.filter(l => l.model !== 'gemini-3.5-flash-lite').reduce((s, l) => s + (l.cost_state === 'settled' ? l.cost_micros || 0 : l.reserved_micros || l.cost_micros || 0), 0);
const spent = () => PRIOR + lines().reduce((s, r) => s + realUpper(r), 0) + asks.length * PLANNER_EST_MICROS;
const done = new Set(lines().map(r => `${r.key}|${r.cand}`));
const only = a.only ? a.only.split(',') : null;
for (const [n, ask] of asks.entries()) {
  if (only && !only.includes(ask.key)) continue;
  const order = [...chosen.slice(n % chosen.length), ...chosen.slice(0, n % chosen.length)]; // rotate who goes first
  for (const cand of order) {
    if (done.has(`${ask.key}|${cand}`)) continue;
    if (spent() >= CAP) { console.log(`STOP: the running total reached the stop line US$${a.cap}`); process.exit(3); }
    const r = await runOne(ask, cand);
    fs.appendFileSync(outF, JSON.stringify(r) + '\n');
    console.log(`${ask.key} ${cand} ${r.delivered ? 'ok' : 'FAIL ' + r.errorCode} first=${r.firstAnswerValid} step=${r.stepMs}ms calls=${r.calls.map(c => c.status).join(',')} plan=${r.plannerKind}/${r.recordedPlannerKind} cost=$${(r.costMicros / 1e6).toFixed(4)} total=$${(spent() / 1e6).toFixed(4)} (from this line on: the local 503 step's reservation excluded)`);
  }
}
console.log(`DONE total US$${(spent() / 1e6).toFixed(4)} (prior ${a.spent}, settled or reserved per run, planner estimate)`);
