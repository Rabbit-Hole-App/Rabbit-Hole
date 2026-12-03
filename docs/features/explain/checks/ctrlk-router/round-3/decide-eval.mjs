// ck3 tweak: motionDev true in the page's enabled list, as every browser build sets it (prod VITE_MOTION, dev VITE_COACHING_DEV); node has no import.meta.env.
// Measures Ctrl+K's request check and router (the one JEV call /api/learn/inline/decide makes) on labelled cases, through the REAL
// decide() of a given tree (packages/control-plane/src/learn-inline-route.js), with the enabled list that tree's page sends.
//   node decide-eval.mjs --tree <root> --cases <file>[,<file>...] --out <jsonl> --cap <n> [--dry-run]
// --dry-run builds every request through decide() and sends nothing (no key is read); it prints how many JEV requests a live run makes.
// Live: PAID JEV calls (owner go only). Keys are read by name from small-deploy/.env and never printed. SMALL_ENV 'test': this process
// has no database, so askJev's spend ledger is off; --cap is the guard: at most <n> JEV POSTs (askJev's one 429/529 retry included),
// never more, in this run. Resumable: case ids already in <out> are skipped; one JSON line per case is appended.
// Cases: a chat-route file (packages/control-plane/test/chat-route/*.json: { cases: [{ text, expect, history?, persona?, ambiguous? }] })
// or a native file ({ cases: [{ id, text, selection?, region?, expect }] }). Mapping onto Ctrl+K: text is the prompt, in Explain; a case
// with `selection` is a selection of one text item with those words; one without is a creation (nothing selected) with `region` or ''
// around it. A chat case with `history` has no Ctrl+K counterpart (Ctrl+K reads no conversation) and is skipped. expect `answer` (a chat
// reply) is right when Ctrl+K writes its note; a command id is mapped through the tree's INLINE_SLASH (diagram -> shapes).
import { readFileSync, existsSync, appendFileSync } from 'node:fs';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const arg = name => { const at = process.argv.indexOf(name); return at > 0 ? process.argv[at + 1] : null; };
const tree = arg('--tree'), casesArg = arg('--cases'), out = arg('--out'), cap = Number(arg('--cap')), dry = process.argv.includes('--dry-run');
if (!tree || !casesArg || !out || !(Number.isInteger(cap) && cap >= 0)) {
  console.error('usage: node decide-eval.mjs --tree <root> --cases <file>[,<file>...] --out <jsonl> --cap <n> [--dry-run]');
  process.exit(2);
}
const at = path => import(pathToFileURL(`${tree}/${path}`).href);
const sha = execFileSync('git', ['-C', tree, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const { decide } = await at('packages/control-plane/src/learn-inline-route.js');
const { jevTransport } = await at('packages/control-plane/src/learn-inline.js');
const { askJev } = await at('packages/control-plane/src/learn-grade-jev.js');
const route = await at('packages/web/src/inline-ai-route.js');
const { CAPABILITIES, DEFAULT_ENABLED, INLINE_SLASH } = await at('packages/web/src/inline-ai-decide.js');
const { commandsFor } = await at('packages/web/src/agent/slash.js');
const { available } = await at('packages/web/src/learn-slash.js');
// This tree's Ctrl+K: a branch with the owner's 2026-12-03 rule has inlineRoutesWith; main f9d50be5e has the fixed ROUTES.
const ruled = typeof route.inlineRoutesWith === 'function';
// The enabled list the tree's page sends (LearnPage.jsx inlineAi.enabled), as the session widens it (inline-ai-session.js capabilities).
const page = ruled ? ['note', 'equation', ...commandsFor('ctrlk', { motionDev: true }).filter(available).map(c => c.name)]
  : ['note', 'equation', ...commandsFor('learn', { internal: true, motionDev: true }).filter(available).filter(c => !route.NOT_INLINE[c.name]).map(c => route.INLINE_COMMAND_ROUTE[c.name] || c.name).filter(n => route.ROUTES[n] || route.EXPLICIT_ROUTES[n])];
const enabled = [...new Set([...DEFAULT_ENABLED, ...page.map(id => INLINE_SLASH[id] || id)])];

// Production's server: EXPLAIN_V2_ENABLED "true" (main's decide does not read it).
const keys = dry ? { TYPESAFE_API_KEY: 'dry-run-not-a-key' } : (() => {
  const dotenv = readFileSync('C:/Users/cyudhist/Desktop/workspace/small-deploy/.env', 'utf8');
  const key = name => (dotenv.match(new RegExp(`^${name}=(.*)$`, 'm'))?.[1] ?? '').trim().replace(/^['"]|['"]$/g, '');
  return Object.fromEntries(['VERCEL_TYPESAFE_API_KEY', 'TYPESAFE_API_KEY'].map(name => [name, key(name)]).filter(([, value]) => value));
})();
const env = { SMALL_ENV: 'test', EXPLAIN_V2_ENABLED: 'true', ...keys };
const transport = jevTransport(env);
if (!transport) { console.error('no JEV transport key found by name in the credentials file'); process.exit(1); }
const offered = Object.keys(ruled ? (await at('packages/control-plane/src/learn-inline-route.js')).inlineRoutes(env) : CAPABILITIES);

// The labelled cases, each with a stable id for resuming.
const cases = casesArg.split(',').flatMap(file => {
  const list = JSON.parse(readFileSync(file, 'utf8'));
  return (Array.isArray(list) ? list : list.cases).map((item, index) => ({ ...item, id: item.id ?? `${basename(file, '.json')}:${index}`, file: basename(file) }));
});
const skipped = cases.filter(item => item.history);
const todo = cases.filter(item => !item.history);
const item1 = (text, id = 't1') => ({ target: { ids: [id], objects: [{ id, type: 'item', kind: 'text', text }] }, related: [], connections: [], complete: { [id]: true }, omitted: {} });
const requestOf = item => (item.selection != null
  ? { kind: 'selection', mode: 'explain', targetIds: ['t1'], prompt: item.text, context: item1(item.selection) }
  : { kind: 'creation', mode: 'explain', anchor: { x: 400, y: 300 }, region: item.region ?? '', prompt: item.text, context: { related: [] } });
// The route a right answer names on this tree: a chat reply is Ctrl+K's note; on main, id explain is its written card, not /interactive.
const expected = expect => (expect === 'answer' ? 'note' : !ruled && expect === 'explain' ? null : INLINE_SLASH[expect] || expect);

// Resume: this tree's commit's cases already in <out> (one file may hold both trees' rows).
const done = new Set(existsSync(out) ? readFileSync(out, 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line)).filter(row => row.sha === sha).map(row => row.id) : []);
let posts = 0, built = 0, ran = 0;
// Every JEV POST goes through this fetch: the cap is checked before each one, so a run never exceeds it.
const counted = (...args) => { if (posts >= cap) throw new Error(`cap of ${cap} JEV calls reached`); posts += 1; return fetch(...args); };
// JEV's raw answers of the last call (each question's choice and probability), recorded whatever the decision (reviewer, 2026-12-03).
let answers = null;
const ask = dry ? async () => { built += 1; throw Object.assign(new Error('dry run: not sent'), { called: false }); } : async (e, request, options) => { const out = await askJev(e, request, { ...options, fetchImpl: counted }); answers = out?.body?.answers ?? null; return out; };
const rawOf = a => Object.fromEntries(Object.entries(a || {}).map(([q, x]) => [q, { choice: x?.choice ?? null, p: x?.probabilities?.[x?.choice] ?? null }]));

console.log(`tree ${tree} @ ${sha.slice(0, 9)} (${ruled ? 'flag rule' : 'fixed ROUTES'}), transport ${transport}`);
console.log(`offered: ${offered.join(' ')}`);
console.log(`enabled: ${enabled.join(' ')}`);
console.log(`${cases.length} cases, ${skipped.length} skipped (chat history), ${todo.filter(item => done.has(item.id)).length} already in ${out}`);
for (const item of todo) {
  if (done.has(item.id)) continue;
  if (!dry && posts >= cap) { console.log(`stopped: cap of ${cap} JEV calls reached`); break; }
  const before = posts, started = Date.now();
  answers = null;
  let result;
  try { result = await decide(env, { app: 'canvas-eval0000', requestId: `eval-${String(item.id).replace(/[^A-Za-z0-9-]/g, '-')}`.slice(0, 80), request: requestOf(item), enabled }, { transport, ask }); }
  catch (error) { result = { body: { error: String(error?.message || error) } }; }
  ran += 1;
  if (dry) continue;
  const body = result.body || {}, want = expected(item.expect);
  const row = { id: item.id, file: item.file, tree: ruled ? 'branch' : 'main', sha, text: item.text, expect: item.expect, want, offered: want != null && offered.includes(want),
    decision: body.decision ?? null, capability: body.route?.capability ?? null, error: body.error ? `${body.code || ''} ${body.error}`.trim() : null,
    correct: body.decision === 'proceed' && body.route?.capability === want, held: ['unsupported', 'clarify'].includes(body.decision), posts: posts - before, ms: Date.now() - started, p: body.meta?.p ?? null, raw: answers ? rawOf(answers) : null,
    ...(item.persona ? { persona: item.persona } : {}), ...(item.ambiguous ? { ambiguous: true } : {}) };
  appendFileSync(out, `${JSON.stringify(row)}\n`);
  console.log(`${row.correct ? 'ok  ' : 'MISS'} [${item.expect} -> ${row.decision === 'proceed' ? row.capability : row.decision || row.error}] ${item.text}`);
}
if (dry) console.log(`dry run: ${built} JEV requests built through decide() for ${ran} cases (${ran - built} settled with no call); nothing was sent`);
else console.log(`${ran} cases run, ${posts} JEV calls (cap ${cap}); results in ${out}`);
if (!dry && existsSync(out)) {
  const rows = readFileSync(out, 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line)).filter(row => row.sha === sha), tally = {};
  for (const row of rows) { const t = tally[row.expect] ??= { right: 0, total: 0 }; t.total += 1; if (row.correct) t.right += 1; }
  for (const [expect, { right, total }] of Object.entries(tally)) console.log(`${expect.padEnd(16)} ${right}/${total}`);
  console.log(`all (this tree's rows in ${out}): ${rows.filter(row => row.correct).length}/${rows.length}`);
}
