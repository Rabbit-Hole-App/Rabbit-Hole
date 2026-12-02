// The /interactive smoke for a deployed dev clone (MVP fast path, release of 2026-12-02): one request through the whole path over HTTP, the way Chat sends it, and exit 0 only when the job reaches a ready card.
//   node scripts/interact/clone-smoke.mjs --base https://rabbit-hole-web-dev-<worktree>.tryrabbithole.workers.dev --email <dev identity> [--prompt "what changes a pendulum swing"] [--depth detailed] [--wait-ms 900000] [--out <file.json>]
// Sign-in is a test session from the dev control plane (packages/web/e2e/dev-cp.mjs); RABBIT_HOLE_DEV_TEST_BYPASS is read BY NAME from small-deploy/.env and never printed. It makes a fresh canvas, posts
// the request, polls the job every 2 s and, when it is ready, reads the card's Program and reports its size. Paid: the job's own model calls (about US$0.25 to 0.65 on 8879). Never production: the base must be a clone.
import { readFileSync, writeFileSync } from 'node:fs';

const argv = process.argv.slice(2), opt = (name, dflt) => { const i = argv.indexOf(`--${name}`); return i < 0 ? dflt : argv[i + 1]; };
const BASE = opt('base'), EMAIL = opt('email'), PROMPT = opt('prompt', 'what changes a pendulum swing'), DEPTH = opt('depth', 'detailed'), WAIT_MS = Number(opt('wait-ms', 900000)), OUT = opt('out');
const DEV_CP = 'https://rabbit-hole-cp-dev.tryrabbithole.workers.dev', UA = { 'User-Agent': 'rabbit-hole-clone-smoke/1' };
const fail = message => { console.log(`RESULT FAILED: ${message}`); process.exit(1); };
if (!/^https:\/\/rabbit-hole-web-dev-[a-z0-9-]+\.tryrabbithole\.workers\.dev$/.test(BASE ?? '')) fail('--base is a dev clone URL (https://rabbit-hole-web-dev-<name>.tryrabbithole.workers.dev)');
if (!EMAIL) fail('--email is the dev identity to sign in as');
const secret = (readFileSync('C:/Users/cyudhist/Desktop/workspace/small-deploy/.env', 'utf8').match(/^RABBIT_HOLE_DEV_TEST_BYPASS=(.*)$/m)?.[1] ?? '').trim().replace(/^['"]|['"]$/g, '');
if (!secret) fail('RABBIT_HOLE_DEV_TEST_BYPASS is not in small-deploy/.env');

const minted = await fetch(`${DEV_CP}/test/session`, { method: 'POST', headers: { ...UA, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: EMAIL, secret }) });
const session = (await minted.json().catch(() => null))?.session;
if (!session) fail(`the dev control plane gave no session (HTTP ${minted.status})`);
const api = async (method, path, body) => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { ...UA, cookie: `small_session=${session}`, ...(body ? { 'Content-Type': 'application/json', origin: BASE } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, data: await r.json().catch(() => null) };
};
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms)), id = prefix => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const made = await api('POST', '/api/canvases', { title: `Interactive smoke ${Date.now().toString(36)}` });
const app = made.data?.name; if (!app) fail(`could not create a canvas (HTTP ${made.status})`);
const saved = await api('PUT', `/api/learn/boards/${app}/main`, { state: { strokes: [], shapes: [], items: [], links: [], groups: [], areas: [], exchanges: [], blocks: [] } });
const boardId = saved.data?.board_id; if (!boardId) fail(`could not save the canvas board (HTTP ${saved.status})`);
const sent = Date.now(), created = await api('POST', '/api/learn/explain/jobs', { boardId, requestId: id('rq'), cardId: id('cd'), prompt: PROMPT, requestClass: 'simple', depth: DEPTH, source: 'explicit' });
const jobId = created.data?.job?.id; if (!jobId) fail(`the request was refused (HTTP ${created.status}: ${JSON.stringify(created.data).slice(0, 300)})`);
console.log(`sent "${PROMPT}" at ${DEPTH}: job ${jobId} on ${BASE}/apps/${app}`);

let job = null, last = null;
while (Date.now() - sent < WAIT_MS) {
  job = (await api('GET', `/api/learn/explain/jobs/${jobId}?board=${encodeURIComponent(boardId)}`)).data?.job ?? job;
  const now = `${job?.stage}${job?.designStep ? ` ${job.designStep.step}${job.designStep.correcting ? ' (correcting)' : ''}` : ''}`;
  if (now !== last) { console.log(`${((Date.now() - sent) / 1000).toFixed(1)} s  ${now}`); last = now; }
  if (job?.terminal || ['ready', 'failed', 'cancelled'].includes(job?.stage)) break;
  await sleep(2000);
}
const seconds = (Date.now() - sent) / 1000, row = { base: BASE, canvas: `${BASE}/apps/${app}`, jobId, prompt: PROMPT, depth: DEPTH, stage: job?.stage ?? null, stopReason: job?.stopReason ?? null, failure: job?.failure?.message ?? null, seconds, programBytes: null };
const resultId = job?.result?.resultId ?? job?.resultId ?? null;
if (job?.stage === 'ready' && resultId) {
  const result = (await api('GET', `/api/learn/explain/jobs/results/${encodeURIComponent(resultId)}?board=${encodeURIComponent(boardId)}`)).data;
  const source = result?.artifact?.source ?? null; // the sealed Program artifact of the card's main panel (explain-job.js programResult)
  row.programBytes = typeof source === 'string' ? new TextEncoder().encode(source).length : null;
}
if (OUT) writeFileSync(OUT, `${JSON.stringify(row, null, 1)}\n`);
console.log(JSON.stringify(row));
if (row.stage !== 'ready') fail(`the job ended ${row.stage ?? 'without a stage'} (${row.stopReason ?? 'no reason'}): ${row.failure ?? 'no message'}`);
console.log(`RESULT OK: a ready card in ${seconds.toFixed(1)} s${row.programBytes ? `, Program ${row.programBytes} bytes` : ''}`);
