// Chat generation UX (owner brief, bugs 1 to 3), against the LOCAL stack only, in light and in dark. No model call and no paid call:
// every model route is aborted and counted; the chat answer, the route decision, the thread restore, the saved outputs and the
// explainer video job API are MOCKED in the browser (deterministic transports), so this proves wiring and states, not real generation.
// Owner 2026-12-03: "we no longer have ANY approval card.. we create card directly". /motion makes its Explainer video card at once,
// with no proposal and no Generate, so the steps that ran a new /motion proposal's job are retired (listed after step 4).
//   1. an ordinary Ask answer to a question with a card selected keeps Explore next, Add as card, Regenerate, Copy and the thumbs
//   2. /motion makes the card directly: no chat turn, no answer and no proposal card; one start; the line shows its card once and the
//      card shows its step bar; no second banner above the composer
//   3. a reload (MOCKED restore): an older ordinary answer keeps a collapsed Suggestions toggle; a saved slash command answer (/quiz)
//      and a Motion proposal answer saved before 2026-12-03 (the mocked server sent suggestions with both) have none of Explore next,
//      its spacing, Add as card or Regenerate (Copy and thumbs stay); the saved proposal still shows Generate, idle; nothing is sent
//   4. a New chat shows none of the other thread's outputs; its own /motion line shows its own card only
// Usage: BASE=http://127.0.0.1:9261 SMALL_CP=http://127.0.0.1:9263 VARS=<stack .dev.vars> node e2e/chat-generation-check.mjs [shotsDir]
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const BASE = process.env.BASE || 'http://127.0.0.1:9261';
const CP = process.env.SMALL_CP || 'http://127.0.0.1:9263';
for (const url of [BASE, CP]) if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) throw Error('chat-generation-check runs against a local stack only');
const OUT = process.argv[2] || 'chat-generation-shots';
mkdirSync(OUT, { recursive: true });
const vars = readFileSync(process.env.VARS || new URL('../../control-plane/.dev.vars', import.meta.url), 'utf8');
assert.doesNotMatch(vars, /^MOTION_/m, 'a local stack has no Motion orchestrator');
const secret = vars.match(/^TEST_BYPASS_SECRET=(.*)$/m)[1].trim();
const run = Date.now().toString(36);
const { session } = await (await fetch(`${CP}/test/session`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: `chatgen-${run}@example.com`, secret }) })).json();
const cookie = `small_session=${session}`;
const api = async (path, init = {}) => {
  const response = await fetch(`${BASE}${path}`, { ...init, headers: { cookie, origin: BASE, 'content-type': 'application/json' } });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw Error(`${init.method || 'GET'} ${path}: HTTP ${response.status} ${body?.error || ''}`);
  return body;
};

const PHOTO = { id: 'k-photo', type: 'explanation', dx: 0, dy: 0, title: 'Photosynthesis', body: 'Plants use light energy to turn carbon dioxide and water into glucose and oxygen.' };

const total = 8; // 4 steps per theme (the four items above), light and dark
const results = [];
let failShot = null;
const step = async (name, fn) => {
  try { await fn(); results.push(true); console.log(`ok ${results.length}. ${name}`); }
  catch (error) { results.push(false); console.log(`FAIL ${results.length}. ${name}: ${error.message.split('\n')[0]}`); console.log(error.message.split('\n').slice(1, 6).map(line => `      ${line.slice(0, 240)}`).join('\n')); await failShot?.(results.length); }
};
const until = async (fn, what, ms = 30000) => { const end = Date.now() + ms; for (;;) { if (await fn()) return; if (Date.now() > end) throw Error(`timed out: ${what}`); await new Promise(r => setTimeout(r, 200)); } };

const browser = await chromium.launch();
for (const theme of ['light', 'dark']) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 950 } });
  await context.addCookies([{ name: 'small_session', value: session, url: BASE }]);
  await context.addInitScript(value => { try { localStorage.setItem('small.theme', value); } catch {} }, theme);
  const seen = [], model = [];
  context.on('request', request => { const url = new URL(request.url()); if (url.pathname.startsWith('/api/learn/')) seen.push({ method: request.method(), path: url.pathname, query: url.search, body: request.postData() || '' }); });
  await context.route(/\/api\/learn\/(artifact|tutor\/plan|selection|inline\/[\w-]+|image|scene|search|voice\/[\w-]+)(\?|$)/, route => { model.push(new URL(route.request().url()).pathname); return route.abort(); });
  const canvas = await api('/api/canvases', { method: 'POST', body: JSON.stringify({ title: `Chat generation ${theme} ${run}` }) });
  await api(`/api/learn/boards/${canvas.name}/main`, { method: 'PUT', body: JSON.stringify({ state: { strokes: [], shapes: [], items: [], links: [], groups: [], areas: [], exchanges: [], blocks: [PHOTO] } }) });

  // MOCKED route decision (CR-1): a named capability is decided with no router call; plain words are an answer.
  const routes = [];
  await context.route(/\/api\/learn\/chat\/route$/, route => {
    const body = JSON.parse(route.request().postData() || '{}');
    routes.push(body);
    const named = body.capability && body.capability !== 'answer' ? body.capability : null;
    const decided = named ? { route: `capability:${named}`, flow: named === 'motion' ? 'proposal' : 'direct', via: 'capability', capability: named, args: body.text } : { route: 'answer', via: 'jev', capability: null, confidence: 0.9, probability: 0.9 };
    return route.fulfill({ json: { args: body.text, clarification: null, message: null, settings: null, paid: false, retryable: false, code: null, token: decided.flow === 'proposal' ? `route-token-${routes.length}` : null, ...decided } });
  });

  // MOCKED chat answers. The mocked server sends suggestions with EVERY answer, so a hidden Explore next proves the Chat's own rule.
  // Each turn is kept for the reload's restore, with the outputs the page saved on its user message (PUT .../outputs, MOCKED) and, for
  // the Motion proposal answer a thread saved before 2026-12-03 holds (step 2's seed), the proposal saved on it. /motion is no chat
  // turn now (owner 2026-12-03: "we no longer have ANY approval card.. we create card directly").
  const sse = (event, data) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  const asks = [], turns = [], savedOutputs = new Map(), proposals = new Map();
  const suggestions = id => ({ actions: [{ id: 'a1', capabilityId: 'diagram', label: 'Draw the cycle', sourceMessageId: id, contextRefs: [], args: { subject: 'the cycle' }, generationRequired: true, paid: false }], followUps: [{ id: 'f1', text: 'Why does light matter here?', kind: 'clarify' }] });
  await context.route(/\/api\/learn\/ask(\?|$)/, route => {
    const body = JSON.parse(route.request().postData() || '{}');
    asks.push(body);
    const n = asks.length, words = String(body.message || ''), id = String(900000 + n), userId = String(800000 + n);
    const threadId = body.thread_id ?? `canvaschat-mock-${run}-${theme}-${n}`;
    const content = 'Photosynthesis turns light into sugar.';
    const meta = { ...suggestions(id), alternatives: [id] };
    turns.push({ threadId, user: { role: 'user', content: body.command ? `/${body.command} ${words}` : words, ...(body.command ? { command: body.command } : {}), messageId: userId }, answer: { role: 'assistant', content, messageId: id, kind: 'answer', status: 'done', meta } });
    return route.fulfill({ headers: { 'content-type': 'text/event-stream' }, body: sse('chunk', { text: content })
      + sse('answer_meta', { messageId: id, ...suggestions(id), alternatives: [id], kind: 'answer', syllabus: null })
      + sse('done', { ok: true, threadId, userMessageId: userId, messageId: id }) });
  });
  // The page saves a card a proposal made as an output of its prompt (MOCKED PUT): kept here and restored with the thread.
  await context.route(/\/api\/learn\/chat\/messages\/(\d+)\/outputs$/, route => {
    const id = /messages\/(\d+)\//.exec(route.request().url())[1], sent = JSON.parse(route.request().postData() || '{}').outputs || [];
    const kept = savedOutputs.get(id) || [];
    for (const output of sent) { const at = kept.findIndex(entry => entry.cardId === output.cardId); if (at >= 0) kept[at] = output; else kept.push(output); }
    savedOutputs.set(id, kept);
    return route.fulfill({ json: { outputs: kept } });
  });
  let restoring = null;
  await context.route(/\/api\/learn\/chat\/active(\?|$)/, route => (restoring && route.request().method() === 'GET' ? route.fulfill({ json: { threadId: restoring } }) : route.fallback()));
  await context.route(/\/api\/ask\/threads\/[^/?]+$/, route => {
    const id = decodeURIComponent(new URL(route.request().url()).pathname.split('/').pop());
    if (!restoring || id !== restoring || route.request().method() !== 'GET') return route.fallback();
    const messages = turns.filter(t => t.threadId === id).flatMap(t => [{ ...t.user, ...(savedOutputs.has(t.user.messageId) ? { outputs: savedOutputs.get(t.user.messageId) } : {}) },
      { ...t.answer, meta: { ...t.answer.meta, ...(proposals.has(t.answer.messageId) ? { proposal: proposals.get(t.answer.messageId) } : {}), alternatives: [t.answer.messageId] } }]);
    return route.fulfill({ json: { id, title: 'Chat generation', mode: 'auto', contextRefs: [], draft: null, messages } });
  });
  await context.route('**/main/thumbnail', route => (route.request().method() === 'PUT' ? route.fulfill({ status: 204 }) : route.continue()));

  // MOCKED explainer video jobs (control-plane manim-routes.js, manim-job.js publicManimJob): every start is a new job that stays
  // queued, so its card shows its step bar at Plan. Nothing reaches the worker, so no Manim job, model or renderer runs here.
  const manimJobs = new Map();
  await context.route(/\/api\/learn\/manim\//, route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    if (path === '/api/learn/manim/jobs' && request.method() === 'GET') return route.fulfill({ json: { available: true } });
    if (path === '/api/learn/manim/jobs' && request.method() === 'POST') {
      const body = JSON.parse(request.postData() || '{}'), id = `mj-${theme}-${manimJobs.size + 1}`;
      manimJobs.set(id, { id, version: 1, boardId: body.boardId, cardId: body.cardId, stage: 'queued', terminal: false, title: String(body.prompt || '').slice(0, 60), step: 'plan',
        correcting: false, lengthLine: null, failure: null, result: null, usage: { credits: 0, unknown: false } });
      return route.fulfill({ status: 202, json: { job: manimJobs.get(id) } });
    }
    const job = request.method() === 'GET' ? manimJobs.get(decodeURIComponent(path.split('/').pop())) : null;
    return job ? route.fulfill({ json: { job } }) : route.fulfill({ status: 404, json: { error: 'Not available' } });
  });

  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message.slice(0, 160)));
  const shot = name => page.screenshot({ path: `${OUT}/${theme}-${name}.png` });
  await page.goto(`${BASE}/apps/${canvas.name}`);
  await page.waitForSelector('[data-tool-gutter]', { timeout: 60000 });
  await page.locator('[data-chat-pane][data-chat-restore="ready"]').waitFor({ timeout: 30000 });
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains('dark')), theme === 'dark', 'the theme is applied');
  const dock = page.locator('[data-chat-pane]');
  const composer = () => page.locator('[data-chat-pane] [data-chat-composer] textarea, [data-chat-pane] [data-chat-composer] input:not([type="file"]):not([data-slash-search])').first();
  // A Motion proposal card: only a thread saved before 2026-12-03 still holds one (step 3); a new /motion never draws one.
  const proposalCards = dock.locator('[data-generation-proposal]');
  const cardFor = words => proposalCards.filter({ has: page.locator('h3', { hasText: `Motion: ${words}` }) });
  const answerOf = card => card.locator('xpath=ancestor::*[@data-answer][1]');
  // The explainer video starts (MOCKED above), and the retired Motion video route's starts, which nothing may make any more.
  const manimStarts = () => seen.filter(r => r.method === 'POST' && r.path === '/api/learn/manim/jobs');
  const videoPosts = () => seen.filter(r => r.method === 'POST' && r.path === '/api/learn/video').length;
  const modeButton = dock.getByRole('button', { name: 'Mode', exact: true });
  const setMode = async mode => {
    if ((await modeButton.getAttribute('data-chat-mode')) === mode) return;
    await modeButton.click();
    await page.locator(`[data-chat-mode-option="${mode}"]`).click();
    await until(async () => (await modeButton.getAttribute('data-chat-mode')) === mode, `mode ${mode}`);
  };
  const send = async line => { await composer().fill(line); await composer().press('Enter'); };
  // /motion makes its card directly (learn-slash.js, LearnPage startManim): the start's body names the card it placed.
  const makeCard = async words => {
    const s0 = manimStarts().length;
    await send(`/motion ${words}`);
    await until(() => manimStarts().length > s0, `the start for ${words}`);
    const body = JSON.parse(manimStarts().at(-1).body);
    await page.locator(`[data-block-id="${body.cardId}"]`).waitFor({ timeout: 30000 });
    return body;
  };
  failShot = async n => {
    await page.screenshot({ path: `${OUT}/FAIL-${String(n).padStart(2, '0')}-${theme}.png` }).catch(() => {});
    const dockText = (await dock.innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 700);
    console.log(`   [step ${n} page] mode ${await modeButton.getAttribute('data-chat-mode').catch(() => '?')}; proposal cards ${await proposalCards.count().catch(() => '?')}; starts ${manimStarts().length}; dock: ${dockText}`);
  };
  const extras = async answer => ({
    explore: await answer.locator('section[aria-label="Explore next"]').count(), spacing: await answer.locator('[data-answer-suggestions]').count(),
    add: await answer.locator('[data-add-to-canvas]').count(), regenerate: await answer.locator('button[aria-label="Regenerate answer"]').count(),
    copy: await answer.locator('button[aria-label="Copy answer"]').count(), thumbs: await answer.locator('button[aria-label="Good answer"]').count(),
  });

  // 1 ----------------------------------------------------------------------------------------------------------------
  await step(`${theme}: an ordinary Ask answer, with a card selected, keeps Explore next, Add as card, Regenerate, Copy and the thumbs`, async () => {
    await setMode('ask');
    const photo = page.locator('[data-block-id="k-photo"]');
    await photo.waitFor({ timeout: 30000 });
    const handle = await photo.locator('[data-drag-handle]').boundingBox();
    await page.mouse.click(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.locator('[data-selected-card="k-photo"]').waitFor({ timeout: 8000 });
    await send('What is photosynthesis?');
    await until(() => dock.locator('[data-answer]').count().then(count => count >= 1), 'the answer');
    const answer = dock.locator('[data-answer]').last();
    await answer.locator('section[aria-label="Explore next"]').waitFor({ timeout: 15000 });
    assert.match(JSON.stringify(asks.at(-1)), /k-photo/, 'the turn is about the selected card');
    assert.deepEqual(await extras(answer), { explore: 1, spacing: 1, add: 1, regenerate: 1, copy: 1, thumbs: 1 });
    await shot('01-ordinary');
  });

  // 2 ----------------------------------------------------------------------------------------------------------------
  // A thread saved before this change: a slash command's answer (/quiz, saved with its command) and a Motion proposal answer saved before
  // 2026-12-03, both carrying suggestions. Chat shows them after the reload in step 3 (every command runs as its own action now).
  const threadA = turns[0]?.threadId;
  turns.push({ threadId: threadA, user: { role: 'user', content: '/quiz photosynthesis', command: 'quiz', messageId: '700001' },
    answer: { role: 'assistant', content: 'Here is a question.', messageId: '700002', kind: 'answer', status: 'done', meta: { ...suggestions('700002'), alternatives: ['700002'] } } });
  const FIRST = '15s explain the first topic', SAVED = '12s explain the saved topic';
  const k = 1 + (theme === 'dark' ? 0x100000 : 0);
  proposals.set('700004', { proposal_id: `gp-${(run + k.toString(16).padStart(6, '0')).replace(/[^0-9a-f]/g, '0').padStart(16, '0').slice(-16)}`, version: 1, command: 'motion', title: `Motion: ${SAVED}`,
    description: 'A row of scores appears. Softmax turns it into weights. The weights add up to one.', settings: { duration_seconds: 12, audio: false }, source_refs: [],
    input: { request: `/motion ${SAVED}`, concept: null }, expires_at: Math.floor(Date.now() / 1000) + 3600, sig: 'a'.repeat(64), usage: { estimate_credits: 100, max_credits: 350, reserve_credits: 896 } });
  turns.push({ threadId: threadA, user: { role: 'user', content: `/motion ${SAVED}`, command: 'motion', messageId: '700003' },
    answer: { role: 'assistant', content: 'Here is a video proposal.', messageId: '700004', kind: 'answer', status: 'done', meta: { ...suggestions('700004'), alternatives: ['700004'] } } });
  // Owner 2026-12-03: "we no longer have ANY approval card.. we create card directly". Replaces the /motion proposal's own step.
  await step(`${theme}: /motion makes the Explainer video card directly: no chat turn, answer or proposal card; one start; the line shows its card once`, async () => {
    await setMode('auto');
    const a0 = asks.length, r0 = routes.length, answers = await dock.locator('[data-answer]').count();
    const body = await makeCard(FIRST);
    assert.equal(body.prompt, FIRST, 'the line\'s words are the request');
    const card = page.locator(`[data-block-id="${body.cardId}"]`);
    assert.equal((await card.locator('[data-whiteboard-video-card] [data-card-meta]').innerText()).trim(), 'Explainer video');
    await card.locator('[data-manim-progress]').waitFor({ timeout: 10000 });
    assert.equal((await card.locator('[data-manim-progress-label]').innerText()).trim(), 'Step 1 of 4');
    const output = dock.locator(`[data-chat-output="${body.cardId}"]`);
    await output.waitFor({ timeout: 15000 });
    assert.equal(await output.count(), 1, 'the line shows its card once');
    assert.equal(await output.getAttribute('data-output-kind'), 'whiteboardVideo');
    assert.equal((await dock.locator(`[data-slash-open="${body.cardId}"]`).innerText()).trim(), 'Making the explainer video on the canvas.');
    await page.waitForTimeout(1500);
    assert.deepEqual([asks.length - a0, routes.length - r0, (await dock.locator('[data-answer]').count()) - answers, manimStarts().length, videoPosts()], [0, 0, 0, 1, 0],
      'no chat turn, router call or answer; one start; the Motion video route is not used');
    assert.equal(await proposalCards.count(), 0, 'no proposal card');
    assert.equal(await page.locator('[data-gen-indicator]').count(), 0, 'no second banner above the composer');
    await shot('02-motion-card');
    await card.screenshot({ path: `${OUT}/${theme}-02-explainer-card.png` });
  });

  // 3 ----------------------------------------------------------------------------------------------------------------
  await step(`${theme}: a reload: older answers keep or lose their extras by kind; a Motion proposal saved before 2026-12-03 still shows Generate, idle; nothing is sent`, async () => {
    restoring = threadA;
    const asked = asks.length, s0 = manimStarts().length, v0 = videoPosts();
    try {
      await page.reload();
      await page.waitForSelector('[data-tool-gutter]', { timeout: 60000 });
      await page.locator('[data-chat-pane][data-chat-restore="ready"]').waitFor({ timeout: 30000 });
      const card = cardFor(SAVED);
      await card.waitFor({ timeout: 30000 });
      // older answers: the ordinary one keeps a collapsed Suggestions toggle; the command and proposal answers have no extras at all
      assert.equal(await dock.locator('[data-answer-suggestions-toggle]').count(), 1, 'only the older ordinary answer has the toggle');
      assert.deepEqual(await extras(answerOf(card)), { explore: 0, spacing: 0, add: 0, regenerate: 0, copy: 1, thumbs: 1 }, 'the saved proposal answer, viewed after a reload');
      assert.deepEqual(await extras(dock.locator('[data-answer]').nth(1)), { explore: 0, spacing: 0, add: 0, regenerate: 0, copy: 1, thumbs: 1 }, 'a saved /quiz answer, viewed after a reload');
      assert.equal(await dock.locator('[data-add-to-canvas]').count(), 1, 'Add as card remains on the ordinary answer only');
      // The saved proposal still renders and waits for its Generate, idle (owner 2026-12-03: old saved proposals still open).
      assert.equal((await card.locator('[data-proposal-generate]').innerText()).trim(), 'Generate');
      assert.equal(await card.locator('[data-proposal-job-status]').count(), 0);
      assert.equal(await card.locator('[data-proposal-generate] svg').count(), 0, 'no spinner before a press');
      await page.waitForTimeout(1500);
      assert.deepEqual([asks.length - asked, manimStarts().length - s0, videoPosts() - v0], [0, 0, 0], 'a reload sends no turn and no start');
      assert.equal(await page.locator('[data-gen-indicator]').count(), 0, 'still no second banner');
      await shot('03-reloaded');
    } finally { restoring = null; }
  });

  // 4 ----------------------------------------------------------------------------------------------------------------
  const SECOND = '10s explain the second topic';
  await step(`${theme}: a New chat shows none of the other thread's outputs; its own /motion line shows its own card only`, async () => {
    await dock.locator('[data-chat-new]').click();
    await until(async () => (await dock.locator('[data-answer], [data-user-turn]').count()) === 0, 'the new chat is empty');
    assert.equal(await dock.locator('[data-chat-output], [data-proposal-job-status]').count(), 0, 'nothing of the other thread');
    assert.equal(await page.locator('[data-gen-indicator]').count(), 0);
    const body = await makeCard(SECOND);
    assert.equal(body.prompt, SECOND);
    await dock.locator(`[data-chat-output="${body.cardId}"]`).waitFor({ timeout: 15000 });
    assert.equal(await dock.locator('[data-chat-output]').count(), 1, 'only its own card');
    assert.equal(await proposalCards.count(), 0, 'no proposal card');
    assert.equal(videoPosts(), 0, 'the Motion video route is not used');
    await shot('04-new-chat');
  });
  // Retired (owner 2026-12-03: "we no longer have ANY approval card.. we create card directly"): a new /motion proposal's Generate
  // (double-click, Starting, Queued, Generating with the card's stage), its reload during a job, Stop and its confirmation, Ready,
  // failure, an unknown outcome, several jobs' states, the first thread's job finishing, and the keyboard, reduced-motion and
  // narrow-Chat checks of a running proposal: a new /motion has no proposal to run them on.

  console.log(`   ${theme}: model routes refused: ${model.length ? model.join(' ') : 'none'}`);
  assert.deepEqual(errors, [], `${theme}: no page errors`);
  await context.close();
}
await browser.close();
const passed = results.filter(Boolean).length;
console.log(`${passed}/${total} passed${results.length === total ? '' : ` (ran ${results.length})`}`);
process.exit(passed === total && results.length === total ? 0 : 1);
