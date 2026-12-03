// /motion as the command for the explainer video (owner, 2026-10-20, lane L8; owner 2026-12-03: "we no longer have ANY approval card..
// we create card directly"), against the LOCAL stack only, in light and in dark. No model call and no paid call: every model route is
// aborted and counted, no Motion orchestrator is configured on a local stack (its .dev.vars has no MOTION_* key), and every
// /api/learn/manim route is MOCKED in the browser (a deterministic job transport), so no Manim job, model or renderer runs: this proves
// wiring and states, not real generation.
// MOTION=on (default; the stack's development build, VITE_COACHING_DEV, offers /motion). Per theme:
//   1. saved /animate work still renders, first on a fresh page: a maths-animation video card made by /animate and an animation
//      scene card, nothing regenerated;
//   2. discovery: the Chat picker lists /motion under Create, "Turn a topic into a narrated explainer video.", and no /animate;
//   3. the selected pill reads motion (no /; owner spec 2026-10-29: the typed name) with Remove Animated explainer, picked or typed;
//   4. typed /motion makes the Explainer video card directly (learn-slash.js, LearnPage startManim): no chat turn, no router call
//      and no proposal card; one POST /api/learn/manim/jobs with the line's words; the card shows its step bar (Plan, Voice, Code,
//      Render) at Plan, and the notice opens it; the line is ONE user bubble, saved once by the page (bug lane 3aba249a; ask.jsx
//      recordCommand), never also by a chat turn;
//   5. MOCKED job: the card follows its job's step (Voice after its next read), then plays the ready video with the plan's title;
//      a ready explainer video is the player only (no Download, no caption line); one start, the card only reads its job;
//   6. the same /motion sent again is its own line and its own job (bug lane 3aba249a, owner message 37): one more bubble and save,
//      a second card, its own request id;
//   7. MOCKED failure: the card says why (the job's failure words), with no step bar, player or retry; after a reload it keeps the
//      reason, reads nothing and starts nothing;
//   8. MOCKED refusals (manim_killed, not_configured): the notice says the server's approved words (whiteboard/client.js
//      MANIM_REFUSALS), the line is kept and no card is added;
//   9. MOCKED reload mid-job: the saved card keeps its job, reads it again after the reload with no second start, shows the step the
//      job is at, then plays the video;
//  10. the Slash commands window: opening it and choosing /motion sends no request but the committed clip's own GET; its card
//      plays that real Motion video (job 8a2015a4) from memory, pauses and seeks (static assets answer without byte ranges, so
//      the plain path could not seek); no /animate row;
//  11-16. every entry point makes the same card directly (CR-1's POST /api/learn/chat/route MOCKED, a named capability decided with
//      no router call): the picker (pill then words: no router call, no chat turn); Auto-mode prose (owner, 2026-10-24: ordinary
//      prose stays an ordinary chat turn): prose that mentions a video is routed as an answer and sent as one plain /api/learn/ask
//      turn with no command and no route token, no proposal card and no video start; then, IN ASK MODE (the mode is set for the
//      step and put back to Auto), natural language ("Create a 15-second animated explanation of photosynthesis", no /motion)
//      routed to Motion runs /motion (generation-proposal-chat.js routeOutcome: direct), with no chat turn; clarification (one
//      question with its options, the draft kept, no turn); router failure (an answer-only turn, never a paid capability); an
//      answer suggestion (a click only prepares the composer; its Send makes the card);
//  17. MOCKED selected card: with a card selected, /motion explain this sends the card's text as the job's context; the line stays
//      the learner's words;
//  18. Ctrl+K on the selected card hands /motion to the Chat, which makes the card directly (the editor closes, stages nothing, the
//      Chat draft stays);
//  19. a reload restores a thread saved before 2026-12-03 (MOCKED thread restore): its Motion proposal card still renders and is
//      live (old saved proposals still render and generate), one user bubble per saved turn, nothing sent.
//   Retired with the proposal (owner 2026-12-03): the proposal card's Duration, Audio, Aspect ratio, credits lines, revisions and
//   readiness, its Generate, and the Motion video card's MOT-22 refusal, Stop confirmation and pending-hold reads, which only a new
//   /motion proposal reached. The step count per theme is 19 with Motion on (38 in all) and 3 with it off (6 in all).
// MOTION=off (a production-like build: VITE_RABBIT_HOLE=true only). Per theme: no /motion or /animate in the picker or the
//   window, and a typed /motion says Motion is not available here and runs nothing.
// Usage: BASE=http://127.0.0.1:9261 SMALL_CP=http://127.0.0.1:9263 VARS=C:/s/toc-uimotion/.dev.vars [MOTION=off] node e2e/motion-command-check.mjs [shotsDir]
import { openSlashHelp } from './canvas-menu-helpers.mjs';
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { causalAttentionScene } from '../src/reference-scenes.js';

const BASE = process.env.BASE || 'http://127.0.0.1:9261';
const CP = process.env.SMALL_CP || 'http://127.0.0.1:9263';
for (const url of [BASE, CP]) if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) throw Error('motion-command-check runs against a local stack only');
const OFF = process.env.MOTION === 'off';
const OUT = process.argv[2] || 'motion-command-shots';
mkdirSync(OUT, { recursive: true });
const vars = readFileSync(process.env.VARS || new URL('../../control-plane/.dev.vars', import.meta.url), 'utf8');
assert.doesNotMatch(vars, /^MOTION_/m, 'a local stack has no Motion orchestrator');
const secret = vars.match(/^TEST_BYPASS_SECRET=(.*)$/m)[1].trim();
const run = Date.now().toString(36);
const { session } = await (await fetch(`${CP}/test/session`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: `motion-${run}@example.com`, secret }) })).json();
const cookie = `small_session=${session}`;
const api = async (path, init = {}) => {
  const response = await fetch(`${BASE}${path}`, { ...init, headers: { cookie, origin: BASE, 'content-type': 'application/json' } });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw Error(`${init.method || 'GET'} ${path}: HTTP ${response.status} ${body?.error || ''}`);
  return body;
};

const LINE = '/motion 15s explain me softmax func';
const CLIP = '/lesson-assets/motion-softmax-8a2015a4.mp4';
const CLIP_BYTES = readFileSync(new URL(`../public${CLIP}`, import.meta.url));
const TITLE = 'Softmax: Turning Attention Scores into Weights';
// Saved before this change: a maths animation made by /animate (its clip a committed file here, as a stored clip would be) and
// an animation scene card. Neither may regenerate or break.
const OLD_ANIMATE = { id: 'k-animate', type: 'video', mode: 'generate', title: 'Why the sigmoid saturates', caption: 'Made by /animate before /motion replaced it.', status: 'ready',
  src: '/landing/softmax-overview-v1.mp4', variants: [{ src: '/landing/softmax-overview-v1.mp4' }], variant: 0, promptUsed: '/animate why the sigmoid saturates', dx: 0, dy: 0,
  operation: { op: 'generate_math_animation', id: 'sigmoid-saturation', concept: 'Sigmoid saturation', purpose: 'derivation', caption: 'The derivative peaks at a quarter.',
    scene: { title: 'Where the slope goes', steps: [{ kind: 'equation', expressions: ['\\sigma(x) = \\frac{1}{1 + e^{-x}}'], note: 'the sigmoid', hold: 2 }] } } };
const PHOTO = { id: 'k-photo', type: 'explanation', dx: 0, dy: 0, title: 'Photosynthesis', body: 'Plants use light energy to turn carbon dioxide and water into glucose and oxygen.' };
const OLD_SCENE = { id: 'k-scene', type: 'animation', title: causalAttentionScene.title, scene: causalAttentionScene, time: 0, selectedObject: null, marked: null, dx: 620, dy: 0 };
const canvas = await api('/api/canvases', { method: 'POST', body: JSON.stringify({ title: `Motion check ${run}` }) });
// The saved cards get a canvas of their own per theme, so the cards this check makes never move them out of view.
const savedCanvas = async theme => {
  const made = await api('/api/canvases', { method: 'POST', body: JSON.stringify({ title: `Saved animate cards ${theme} ${run}` }) });
  await api(`/api/learn/boards/${made.name}/main`, { method: 'PUT', body: JSON.stringify({ state: { strokes: [], shapes: [], items: [], links: [], groups: [], areas: [], exchanges: [], blocks: [OLD_ANIMATE, OLD_SCENE] } }) });
  return made;
};

const total = OFF ? 6 : 38; // per theme: 19 steps with Motion on (6 for the entry points and route decisions; 1 for the saved proposal's reload; 1 for the repeated /motion as its own line), 3 with it off
const results = [];
let failShot = null; // set per theme: what the page showed when a step failed (a screenshot beside the others, and the dock's words)
const step = async (name, fn) => {
  try { await fn(); results.push(true); console.log(`ok ${results.length}. ${name}`); }
  catch (error) { results.push(false); console.log(`FAIL ${results.length}. ${name}: ${error.message.split('\n')[0]}`); console.log(error.message.split('\n').slice(1, 6).map(line => `      ${line.slice(0, 240)}`).join('\n')); await failShot?.(results.length); }
};
const until = async (fn, what, ms = 15000) => { const end = Date.now() + ms; for (;;) { if (await fn()) return; if (Date.now() > end) throw Error(`timed out: ${what}`); await new Promise(r => setTimeout(r, 200)); } };

const browser = await chromium.launch();
for (const theme of ['light', 'dark']) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 950 } });
  await context.addCookies([{ name: 'small_session', value: session, url: BASE }]);
  await context.addInitScript(value => { try { localStorage.setItem('small.theme', value); } catch {} }, theme);
  // Every request the page makes to /api/learn, with its method and body, and every model route refused.
  const seen = [], model = [];
  context.on('request', request => { const url = new URL(request.url()); if (url.pathname.startsWith('/api/learn/') || url.pathname === CLIP) seen.push({ method: request.method(), path: url.pathname, query: url.search, body: request.postData() || '' }); });
  await context.route(/\/api\/learn\/(artifact|tutor\/plan|ask|selection|inline\/[\w-]+|image|scene|search|voice\/[\w-]+)(\?|$)/, route => { model.push(new URL(route.request().url()).pathname); return route.abort(); });
  // MOCKED chat answers: every turn is an answer. /motion is no chat turn now (owner 2026-12-03: "we no longer have ANY approval
  // card.. we create card directly"); proposals holds the Motion proposal a thread saved before that change still carries (the
  // reload step), merged into its answer on restore as the server's answer meta would hold it.
  const asks = [], proposals = new Map(), routes = [], turns = [];
  const sse = (event, data) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  // MOCKED route decision (CR-1, chat-route-interface.md): a named capability is decided with no router call, as the server
  // does; plain words are answered from this script (stand-ins for real JEV answers, which the CR-1 corpus covers).
  const scripted = new Map([
    ['Create a 15-second animated explanation of photosynthesis', { route: 'capability:motion', flow: 'proposal', via: 'jev', capability: 'motion', confidence: 0.93, probability: 0.9 }],
    ['make something about this', { route: 'clarify', via: 'jev', capability: null, clarification: { question: 'Did you want a Motion video or an answer in chat?', options: ['motion', 'answer'] } }],
    ['the router times out on this', { route: 'answer', via: 'fallback', recoverable: true, code: 'timeout', capability: null, token: null, message: 'The request check did not finish. The turn is answered in text only.' }],
  ]);
  await context.route(/\/api\/learn\/chat\/route$/, route => {
    const body = JSON.parse(route.request().postData() || '{}');
    routes.push(body);
    const n = routes.length, named = body.capability && body.capability !== 'answer' ? body.capability : null;
    const decided = named ? { route: `capability:${named}`, flow: named === 'motion' ? 'proposal' : 'direct', via: 'capability', capability: named, args: body.text }
      : scripted.get(body.text) || { route: 'answer', via: 'jev', capability: null, confidence: 0.9, probability: 0.9 };
    return route.fulfill({ json: { args: body.text, clarification: null, message: null, settings: null, paid: false, retryable: false, code: null, token: decided.flow === 'proposal' ? `route-token-${n}` : null, ...decided } });
  });
  // MOCKED Ctrl+K decision: the shared free checks and fixed routes the worker runs (inline-ai-decide.js), for an explicit command.
  const decide = await import('../src/inline-ai-decide.js');
  await context.route(/\/api\/learn\/inline\/decide$/, route => {
    const { request, enabled } = JSON.parse(route.request().postData() || '{}');
    const local = decide.checkRequest(request);
    if (local) return route.fulfill({ json: local.error ? { error: local.error, code: 'invalid', retryable: false } : local });
    const out = decide.settle(decide.fixedRoute(request, enabled), { decision: 'proceed', capability: 'note' }, enabled);
    if (out.decision === 'proceed') out.token = 'inline-token';
    return route.fulfill({ json: { ...decide.checkDecision(out), meta: { validator: 'jev' } } });
  });
  // Every turn is an answer, with the suggestions a step queues (nextActions).
  let nextActions = [];
  await context.route(/\/api\/learn\/ask(\?|$)/, route => {
    const body = JSON.parse(route.request().postData() || '{}');
    asks.push(body);
    const n = asks.length, words = String(body.message || ''), id = String(900000 + n);
    const threadId = body.thread_id ?? `canvaschat-mock-${run}-${n}`;
    const actions = nextActions.map((a, i) => ({ id: `a${i + 1}`, sourceMessageId: id, contextRefs: [], generationRequired: true, paid: true, ...a })); nextActions = [];
    turns.push({ threadId, user: { role: 'user', content: words, messageId: String(800000 + n) }, answer: { role: 'assistant', content: 'Photosynthesis turns light into sugar.', messageId: id, kind: 'answer', status: 'done', meta: { actions, followUps: [] } } });
    return route.fulfill({ headers: { 'content-type': 'text/event-stream' }, body: sse('chunk', { text: 'Photosynthesis turns light into sugar.' })
      + sse('answer_meta', { messageId: id, actions, followUps: [], alternatives: [id], kind: 'answer', syllabus: null })
      + sse('done', { ok: true, threadId, userMessageId: String(800000 + n), messageId: id }) });
  });
  // MOCKED restore after a reload (the reload step only): the Chat's active thread and its saved messages, each answer with the
  // proposal version saved over it (proposals), as the server's answer meta would hold them.
  let restoring = null;
  await context.route(/\/api\/learn\/chat\/active(\?|$)/, route => (restoring && route.request().method() === 'GET' ? route.fulfill({ json: { threadId: restoring } }) : route.fallback()));
  await context.route(/\/api\/ask\/threads\/[^/?]+$/, route => {
    const id = decodeURIComponent(new URL(route.request().url()).pathname.split('/').pop());
    if (!restoring || id !== restoring || route.request().method() !== 'GET') return route.fallback();
    const messages = turns.filter(t => t.threadId === id).flatMap(t => [t.user, { ...t.answer, meta: { ...t.answer.meta, ...(proposals.has(t.answer.messageId) ? { proposal: proposals.get(t.answer.messageId) } : {}), alternatives: [t.answer.messageId] } }]);
    return route.fulfill({ json: { id, title: 'Motion check', mode: 'auto', contextRefs: [], draft: null, messages } });
  });
  // MOCKED explainer video jobs (owner 2026-12-03: "we no longer have ANY approval card.. we create card directly"; control-plane
  // manim-routes.js, manim-job.js publicManimJob): every start is a new job that a step moves through its stages, and refuse makes
  // the next start a refusal with that code, once. Nothing reaches the worker, so no Manim job, model or renderer runs here.
  // shortcut: the mock never refuses a second running job (the server's canvas_busy); control-plane's manim-job tests own that rule.
  const STEP = { queued: 'plan', planning: 'plan', narrating: 'voice', authoring: 'code', repairing: 'code', rendering: 'render' };
  const manim = { jobs: new Map(), refuse: null, serial: 0 };
  const publicJob = job => {
    const title = job.title || job.prompt.slice(0, 60);
    return { id: job.id, version: 1, boardId: job.boardId, cardId: job.cardId, stage: job.stage, terminal: ['ready', 'failed'].includes(job.stage), title,
      step: STEP[job.stage] ?? null, correcting: job.stage === 'repairing', lengthLine: null,
      failure: job.stage === 'failed' ? { code: 'render_failed', stage: 'rendering', message: `${title}: the video could not be rendered.` } : null,
      result: job.stage === 'ready' ? { schema: 'manim-result/1', artifactId: job.artifactId, revision: 1 } : null, usage: { credits: 0, unknown: false } };
  };
  await context.route(/\/api\/learn\/manim\//, route => {
    const request = route.request(), url = new URL(request.url()), path = url.pathname;
    if (path === '/api/learn/manim/assets') {
      const kind = url.searchParams.get('kind');
      if (kind === 'final') return route.fulfill({ body: CLIP_BYTES, headers: { 'content-type': 'video/mp4', 'accept-ranges': 'bytes' } });
      return kind === 'captions' ? route.fulfill({ body: 'WEBVTT\n\n', headers: { 'content-type': 'text/vtt' } }) : route.fulfill({ status: 404, json: { error: 'Not available' } });
    }
    if (path === '/api/learn/manim/jobs' && request.method() === 'GET') return route.fulfill({ json: { available: true } });
    if (path === '/api/learn/manim/jobs' && request.method() === 'POST') {
      const body = JSON.parse(request.postData() || '{}');
      if (manim.refuse) { const code = manim.refuse; manim.refuse = null; return route.fulfill({ status: 503, json: code === 'manim_killed' ? { error: 'AI is paused.', code } : { error: 'Not available', code } }); }
      manim.serial += 1;
      const job = { id: `mj-${theme}-${String(manim.serial).padStart(4, '0')}`, boardId: body.boardId, cardId: body.cardId, prompt: String(body.prompt || ''), stage: 'queued', title: null, artifactId: `ma_${String(manim.serial).padStart(32, '0')}` };
      manim.jobs.set(job.id, job);
      return route.fulfill({ status: 202, json: { job: publicJob(job) } });
    }
    const job = request.method() === 'GET' ? manim.jobs.get(decodeURIComponent(path.split('/').pop())) : null;
    return job ? route.fulfill({ json: { job: publicJob(job) } }) : route.fulfill({ status: 404, json: { error: 'Not available' } });
  });
  await context.route('**/main/thumbnail', route => (route.request().method() === 'PUT' ? route.fulfill({ status: 204 }) : route.continue()));
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message.slice(0, 160)));
  const shot = name => page.screenshot({ path: `${OUT}/${theme}-${OFF ? 'off-' : ''}${name}.png` });
  await page.goto(`${BASE}/apps/${canvas.name}`);
  await page.waitForSelector('[data-tool-gutter]', { timeout: 60000 });
  await page.locator('[data-chat-pane][data-chat-restore="ready"]').waitFor({ timeout: 30000 });
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains('dark')), theme === 'dark', 'the theme is applied');
  const dock = page.locator('[data-chat-pane]');
  const composer = () => page.locator('[data-chat-pane] [data-chat-composer] textarea, [data-chat-pane] [data-chat-composer] input:not([type="file"]):not([data-slash-search])').first();
  const picker = dock.locator('[data-slash-picker]');
  // The composer's chosen-command pill only: the transcript's sent messages and the proposal cards carry pills too.
  const pill = dock.locator('[data-chat-composer] [data-command-pill]');
  const notice = dock.locator('[data-slash-result]');
  const videoPosts = () => seen.filter(r => r.path === '/api/learn/video' && r.method === 'POST' && !r.body.includes('"action"'));
  // A Motion proposal card: only a thread saved before 2026-12-03 still holds one (the reload step); a new /motion never draws one.
  const proposalCards = dock.locator('[data-generation-proposal]');
  // One submit is one user line (bug lane 3aba249a): the transcript's user bubbles, and the user messages the page saves by itself
  // (POST .../chat/threads/<id>/messages). A /motion line is no chat turn now (owner 2026-12-03), so the page saves it, exactly once
  // (ask.jsx recordCommand); a chat turn is saved by the server it is sent to (/api/learn/ask is MOCKED here), so the page adds none.
  const userBubbles = dock.locator('[data-user-turn]');
  const userSaves = () => seen.filter(r => r.method === 'POST' && /^\/api\/learn\/chat\/threads\/[^/]+\/messages$/.test(r.path) && JSON.parse(r.body || '{}').role === 'user');
  const oneUserTurn = async (u0, s0, what, saves = 0) => {
    await until(async () => (await userBubbles.count()) > u0, `${what}: its user bubble`);
    await page.waitForTimeout(500); // a second bubble or save would come moments after the first
    assert.equal((await userBubbles.count()) - u0, 1, `${what}: one user bubble`);
    assert.equal(userSaves().length - s0, saves, saves ? `${what}: the line is saved once, by the page` : `${what}: no user message saved by the page as well as by the chat turn`);
  };
  // The explainer video starts (MOCKED above) and the job behind a card. makeCard sends a line and waits for its start and its card,
  // which is placed under the card id the start sent (LearnPage startManim).
  const MADE = 'Making the explainer video on the canvas.';
  const manimStarts = () => seen.filter(r => r.method === 'POST' && r.path === '/api/learn/manim/jobs');
  const jobFor = cardId => [...manim.jobs.values()].find(job => job.cardId === cardId);
  const makeCard = async line => {
    const s0 = manimStarts().length;
    await composer().fill(line); await composer().press('Enter');
    await until(() => manimStarts().length > s0, `the start for ${line}`);
    const body = JSON.parse(manimStarts().at(-1).body);
    const card = page.locator(`[data-block-id="${body.cardId}"]`);
    await card.waitFor({ timeout: 15000 });
    return { body, card };
  };
  // The card's step bar (StageProgress, prefix manim): "Step n of 4", or '' while it is not drawn.
  const stepLabel = async card => { const label = card.locator('[data-manim-progress-label]'); return (await label.count()) ? (await label.innerText()).trim() : ''; };
  const dismiss = async () => { await dock.getByRole('button', { name: 'Dismiss' }).click({ timeout: 1500 }).catch(() => {}); await composer().fill(''); };
  const pickerRows = async () => {
    await composer().click(); await composer().fill('/');
    await picker.waitFor();
    // Owner spec 2026-10-29: three sections hold every command; there is no More section to open.
    return picker.locator('[data-slash-command]').evaluateAll(nodes => nodes.map(node => node.dataset.slashCommand));
  };
  const openWindow = async () => {
    await openSlashHelp(page); // View > Slash Commands (owner spec 2026-10-29)
    const sheet = page.getByRole('dialog', { name: 'Slash Commands' });
    await sheet.waitFor();
    return sheet;
  };
  // The Chat's mode, through its selector (ModeSelector.jsx). inAsk runs a step in Ask mode and puts Auto back.
  const modeButton = dock.getByRole('button', { name: 'Mode', exact: true });
  const setMode = async mode => {
    if ((await modeButton.getAttribute('data-chat-mode')) === mode) return;
    await modeButton.click();
    await page.locator(`[data-chat-mode-option="${mode}"]`).click();
    await until(async () => (await modeButton.getAttribute('data-chat-mode')) === mode, `mode ${mode}`);
  };
  const inAsk = fn => async () => { await setMode('ask'); try { await fn(); } finally { await setMode('auto'); } };
  failShot = async n => {
    await page.screenshot({ path: `${OUT}/FAIL-${String(n).padStart(2, '0')}-${theme}.png` }).catch(() => {});
    const dockText = (await dock.innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 600);
    const cards = await page.locator('[data-block-id]').evaluateAll(nodes => nodes.map(node => `${node.dataset.blockId}: ${node.innerText.replace(/\s+/g, ' ').slice(0, 70)}`)).catch(() => []);
    console.log(`   [step ${n} page] mode ${await modeButton.getAttribute('data-chat-mode').catch(() => '?')}; proposal cards ${await proposalCards.count().catch(() => '?')}; dock: ${dockText}`);
    console.log(`   [step ${n} page] blocks: ${cards.join(' | ')}`);
  };
  const closeWindow = async sheet => { await sheet.locator('[data-slash-search]').focus(); await page.keyboard.press('Escape'); await sheet.waitFor({ state: 'detached', timeout: 5000 }).catch(() => page.keyboard.press('Escape')); };

  if (OFF) {
    await step(`${theme} off: the picker offers neither /motion nor /animate`, async () => {
      const rows = await pickerRows();
      assert.ok(rows.length > 10 && !rows.includes('motion') && !rows.includes('animate'), rows.join(' '));
      await shot('01-picker');
      await composer().fill('');
    });
    await step(`${theme} off: a typed /motion says Motion is not available here and runs nothing`, async () => {
      const before = seen.length;
      await composer().fill(LINE); await composer().press('Enter');
      await notice.getByText('Motion (animated explainer videos) is not available here.', { exact: true }).waitFor({ timeout: 8000 });
      assert.equal(await dock.locator('[data-paid-generate], [data-generation-proposal]').count(), 0, 'no confirmation and no proposal');
      assert.equal(asks.length, 0, 'no chat turn');
      assert.equal(seen.slice(before).filter(r => r.path === '/api/learn/video').length, 0, 'no video request');
      assert.equal(seen.slice(before).filter(r => r.path.startsWith('/api/learn/manim/')).length, 0, 'no explainer video request');
      assert.equal(await page.getByText(`Motion: ${LINE.slice(8)}`).count(), 0, 'no card');
      await shot('02-typed-motion-off');
      await dismiss();
    });
    await step(`${theme} off: the Slash commands window lists neither /motion nor /animate`, async () => {
      const sheet = await openWindow();
      const listed = await sheet.locator('[data-slash-help]').evaluateAll(nodes => nodes.map(node => node.dataset.slashHelp));
      assert.ok(listed.length > 10 && !listed.includes('motion') && !listed.includes('animate'), listed.join(' '));
      await sheet.screenshot({ path: `${OUT}/${theme}-off-03-window.png` });
      await closeWindow(sheet);
    });
    assert.deepEqual(errors, [], 'no page errors');
    await context.close();
    continue;
  }

  await step(`${theme}: saved /animate work still renders: its maths-animation video and an animation scene, nothing regenerated`, async () => {
    const saved = await savedCanvas(theme);
    await page.goto(`${BASE}/apps/${saved.name}`);
    await page.waitForSelector('[data-tool-gutter]', { timeout: 60000 });
    await shot('10-board');
    const old = page.locator('[data-block-id="k-animate"]');
    await old.scrollIntoViewIfNeeded();
    const video = old.locator('video[data-lesson-video]');
    await video.waitFor();
    const duration = await video.evaluate(node => new Promise(done => { if (node.readyState >= 1) return done(node.duration); node.addEventListener('loadedmetadata', () => done(node.duration), { once: true }); setTimeout(() => done(0), 10000); }));
    assert.ok(duration > 20, `the saved clip loads: ${duration}s`);
    assert.match(await old.innerText(), /Why the sigmoid saturates/);
    assert.equal(await old.locator('[data-generate-video]').count(), 0);
    const scene = page.locator('[data-block-id="k-scene"]');
    await scene.scrollIntoViewIfNeeded();
    // The scene draws as an SVG with its objects (AnimatedScene.jsx).
    const drawn = scene.locator('svg[viewBox]').first();
    await drawn.waitFor({ state: 'attached' });
    assert.ok(await drawn.evaluate(node => node.querySelectorAll('*').length) > 10, 'the scene draws its objects');
    assert.match(await scene.innerText(), new RegExp(causalAttentionScene.title));
    // Played (a DOM click: the minimap and Curious panel may sit over its transport), the scene moves on and draws its beats.
    await scene.getByRole('button', { name: /^Play/ }).first().evaluate(button => button.click());
    await page.waitForTimeout(2500);
    assert.equal(seen.filter(r => r.method === 'POST' && r.path === '/api/learn/video' && r.body.includes('generate_math_animation')).length, 0, 'nothing regenerated');
    await old.screenshot({ path: `${OUT}/${theme}-10-saved-animate-card.png` });
    await scene.screenshot({ path: `${OUT}/${theme}-11-saved-scene-card.png` });
  });

  await page.goto(`${BASE}/apps/${canvas.name}`);
  await page.waitForSelector('[data-tool-gutter]', { timeout: 60000 });
  await page.locator('[data-chat-pane][data-chat-restore="ready"]').waitFor({ timeout: 30000 });

  await step(`${theme}: discovery: /motion is under Create with its description; no /animate`, async () => {
    const rows = await pickerRows();
    assert.ok(rows.includes('motion') && !rows.includes('animate'), rows.join(' '));
    // Owner spec 2026-10-29: Create is code, graph, diagram, notebook, image, motion, cad, 3d, browser.
    assert.ok(rows.indexOf('diagram') < rows.indexOf('motion') && rows.indexOf('motion') < rows.indexOf('cad'), `Create order: ${rows.join(' ')}`);
    // Owner 2026-12-03: no plan to review any more ("we create card directly"), so the description says what it makes.
    assert.equal((await picker.locator('[data-slash-command="motion"]').innerText()).replace(/\s+/g, ' ').trim(), 'motion Turn a topic into a narrated explainer video.');
    await picker.locator('[data-slash-command="motion"]').scrollIntoViewIfNeeded();
    await shot('01-picker');
    // Owner 2026-10-30: /anim now finds the 3D /animation command (plan 2026-10-30-animation.md); the removed /animate stays gone.
    await composer().fill('/anim');
    assert.deepEqual(await picker.locator('[data-slash-command]').evaluateAll(nodes => nodes.map(node => node.dataset.slashCommand)), ['animation']);
    await composer().fill('/animate');
    await dock.locator('[data-slash-none]').waitFor({ timeout: 5000 });
    await composer().fill('/mot');
    assert.deepEqual(await picker.locator('[data-slash-command]').evaluateAll(nodes => nodes.map(node => node.dataset.slashCommand)), ['motion']);
    await composer().fill('');
  });

  await step(`${theme}: the selected pill reads motion, never /motion, picked or typed`, async () => {
    await composer().fill('/');
    await picker.locator('[data-slash-command="motion"]').click();
    await pill.waitFor();
    assert.deepEqual([await pill.getAttribute('data-command-pill'), (await pill.innerText()).trim()], ['motion', 'motion']);
    assert.equal(await dock.getByRole('button', { name: 'Remove Animated explainer', exact: true }).count(), 1);
    await shot('02-pill-picked');
    await dock.getByRole('button', { name: 'Remove Animated explainer', exact: true }).click();
    await composer().fill('/motion ');
    await pill.waitFor();
    assert.deepEqual([await pill.getAttribute('data-command-pill'), (await pill.innerText()).trim()], ['motion', 'motion']);
    await dock.getByRole('button', { name: 'Remove Animated explainer', exact: true }).click();
    await composer().fill('');
  });

  // Owner 2026-12-03: "we no longer have ANY approval card.. we create card directly". Typed /motion starts the explainer video job
  // and places its card at once (learn-slash.js, LearnPage startManim); this replaces MOT-20/UI-15's proposal card, its settings and
  // its Generate.
  await step(`${theme}: typed /motion makes the Explainer video card directly: no chat turn or proposal card, one start with its words, the step bar at Plan; one line, saved once`, async () => {
    const r0 = routes.length, a0 = asks.length, v0 = videoPosts().length, s0 = manimStarts().length;
    const u0 = await userBubbles.count(), us0 = userSaves().length;
    const { body, card } = await makeCard(LINE);
    await oneUserTurn(u0, us0, 'typed /motion', 1);
    assert.deepEqual([routes.length - r0, asks.length - a0, manimStarts().length - s0], [0, 0, 1], 'no router call, no chat turn, one start');
    assert.equal(body.prompt, LINE.replace(/^\/motion /, ''), 'the line\'s words are the request');
    assert.ok(/^[A-Za-z0-9_-]{8,128}$/.test(body.requestId || '') && body.context === undefined, `a request id and no selected card: ${JSON.stringify(body).slice(0, 200)}`);
    assert.equal((await card.locator('[data-whiteboard-video-card] [data-card-meta]').innerText()).trim(), 'Explainer video', 'the card says what it is (whiteboard/card.js MANIM_TITLE)');
    const bar = card.locator('[data-manim-progress]');
    await bar.waitFor({ timeout: 10000 });
    assert.equal(await bar.getAttribute('aria-label'), 'Explainer video progress');
    assert.deepEqual(await card.locator('[data-step-name]').evaluateAll(nodes => nodes.map(node => node.dataset.stepName)), ['Plan', 'Voice', 'Code', 'Render']);
    assert.equal(await stepLabel(card), 'Step 1 of 4');
    assert.equal(await card.locator('[data-manim-progress-step="current"]').getAttribute('data-step-name'), 'Plan');
    assert.equal((await dock.locator(`[data-slash-open="${body.cardId}"]`).innerText()).trim(), MADE, 'the notice opens the card');
    assert.equal(await dock.locator('[data-generation-proposal], [data-paid-generate]').count(), 0, 'no proposal card and no confirmation');
    assert.equal(videoPosts().length, v0, 'the Motion video route is not used');
    await card.scrollIntoViewIfNeeded();
    await card.screenshot({ path: `${OUT}/${theme}-03-explainer-card.png` });
    await dismiss();
  });

  // The job behind a card moves on the MOCKED server; the card reads it every 10 s while it runs (whiteboard/client.js
  // whiteboardPollDelay), so a step waits up to 25 s for the next read.
  await step(`${theme}: MOCKED job: the card follows its job's step, then plays the ready video with the plan's title; the player only, one start`, async () => {
    const s0 = manimStarts().length, v0 = videoPosts().length;
    const { body, card } = await makeCard(`/motion 15s explain attention heads ${theme}`);
    const job = jobFor(body.cardId);
    job.stage = 'narrating';
    await until(async () => (await stepLabel(card)) === 'Step 2 of 4', 'Voice after the next read', 25000);
    assert.equal(await card.locator('[data-manim-progress-step="current"]').getAttribute('data-step-name'), 'Voice');
    assert.equal(await card.locator('[data-manim-progress-step="done"]').count(), 1, 'Plan is done');
    await card.scrollIntoViewIfNeeded();
    await card.screenshot({ path: `${OUT}/${theme}-04-explainer-voice.png` });
    Object.assign(job, { stage: 'ready', title: TITLE });
    const video = card.locator('video[data-whiteboard-player]');
    await video.waitFor({ timeout: 25000 });
    const duration = await video.evaluate(node => new Promise(done => { if (node.readyState >= 1) return done(node.duration); node.addEventListener('loadedmetadata', () => done(node.duration), { once: true }); setTimeout(() => done(0), 10000); }));
    assert.equal(Math.round(duration), 15, `duration ${duration}`);
    assert.match(await card.innerText(), new RegExp(TITLE), 'the plan\'s title');
    // Owner 2026-12-03 (WhiteboardVideoCard.jsx): a ready explainer video is the player only; the player's own menu saves it.
    assert.equal(await card.locator('[data-manim-progress], [data-whiteboard-download], [data-whiteboard-caption]').count(), 0, 'no step bar, Download or caption line');
    assert.deepEqual([manimStarts().length - s0, videoPosts().length - v0], [1, 0], 'one start; the card only reads its job');
    await card.scrollIntoViewIfNeeded();
    await card.screenshot({ path: `${OUT}/${theme}-05-ready-card.png` });
    await dismiss();
  });

  // Bug lane 3aba249a: identical words sent again are a new submission, never merged into the first and never doubled; owner message
  // 37: an identical prompt twice is two videos, each with its own request id.
  await step(`${theme}: the same /motion sent again is its own line and its own job: one more bubble and save, a second card, its own request id`, async () => {
    const line = `/motion 9s explain residual streams ${theme}`, words = line.replace(/^\/motion /, '');
    const first = await makeCard(line);
    await dismiss();
    const same = userBubbles.filter({ hasText: words });
    const n0 = await same.count(), u0 = await userBubbles.count(), us0 = userSaves().length, a0 = asks.length;
    assert.ok(n0 >= 1, 'the first line is in the transcript');
    const second = await makeCard(line);
    await oneUserTurn(u0, us0, 'the repeated /motion', 1);
    assert.equal((await same.count()) - n0, 1, 'the identical words are a second line');
    assert.equal(asks.length - a0, 0, 'no chat turn');
    assert.notEqual(second.body.cardId, first.body.cardId, 'a second card');
    assert.notEqual(second.body.requestId, first.body.requestId, 'each line has its own request id');
    assert.deepEqual([await first.card.count(), await second.card.count()], [1, 1], 'both cards are on the canvas');
    await dismiss();
  });

  await step(`${theme}: MOCKED failure: the card says why, with no step bar, player or retry; after a reload it keeps the reason, reads nothing and starts nothing`, async () => {
    const { body, card } = await makeCard(`/motion 10s explain the causal mask ${theme}`);
    const job = jobFor(body.cardId);
    job.stage = 'failed';
    const reason = `${body.prompt}: the video could not be rendered.`; // manim-job.js publicManimJob: the title (the prompt until a plan names it), then the reason
    const failed = card.locator('[data-whiteboard-pending="failed"]');
    await failed.waitFor({ timeout: 25000 });
    assert.equal((await failed.innerText()).trim(), reason);
    assert.equal(await card.locator('[data-manim-progress], video, [data-generate-video], [data-recovery-action]').count(), 0, 'no step bar, nothing playable and no retry');
    await card.scrollIntoViewIfNeeded();
    await card.screenshot({ path: `${OUT}/${theme}-06-failed-card.png` });
    await until(() => seen.some(r => r.method === 'PUT' && /\/api\/learn\/boards\/[^/]+\/main$/.test(r.path) && r.body.includes(JSON.stringify(reason))), 'the board saved with the failed card');
    const s0 = manimStarts().length, atReload = seen.length;
    await page.reload();
    await page.waitForSelector('[data-tool-gutter]', { timeout: 60000 });
    const kept = page.locator(`[data-block-id="${body.cardId}"] [data-whiteboard-pending="failed"]`);
    await kept.waitFor({ timeout: 30000 });
    assert.equal((await kept.innerText()).trim(), reason, 'the reason is kept after the reload');
    await page.waitForTimeout(2000);
    assert.equal(seen.slice(atReload).filter(r => r.path === `/api/learn/manim/jobs/${job.id}`).length, 0, 'an ended card does not read its job again');
    assert.equal(manimStarts().length - s0, 0, 'no start after the reload');
    await page.locator('[data-chat-pane][data-chat-restore="ready"]').waitFor({ timeout: 30000 });
    await dismiss();
  });

  // Replaces the Motion video route's paused (motion_paused) and REAL no-orchestrator refusals: a REAL start is not sent, as on a
  // stack whose worker has MANIM_ENABLED it would run a real Manim job.
  await step(`${theme}: MOCKED refusals: a start the server refuses says why in its approved words, keeps the line and adds no card`, async () => {
    for (const [code, words] of [['manim_killed', 'AI is paused.'], ['not_configured', 'Explainer videos aren\'t available here.']]) { // whiteboard/client.js MANIM_REFUSALS
      const line = `/motion 11s explain dropout ${code} ${theme}`;
      const s0 = manimStarts().length, blocks = await page.locator('[data-block-id]').count();
      manim.refuse = code;
      try {
        await composer().fill(line); await composer().press('Enter');
        await notice.getByText(words, { exact: true }).waitFor({ timeout: 10000 });
        assert.equal(manimStarts().length - s0, 1, `${code}: one start, refused`);
        assert.equal(await page.locator('[data-block-id]').count(), blocks, `${code}: no card`);
        // The kept line comes back as the motion pill and its words (ask.jsx setComposerInput).
        assert.deepEqual([await pill.getAttribute('data-command-pill'), (await composer().inputValue()).trim()], ['motion', line.slice('/motion '.length)], `${code}: the line is kept`);
        await notice.screenshot({ path: `${OUT}/${theme}-06a-refused-${code}.png` });
      } finally { manim.refuse = null; }
      await dismiss();
    }
  });

  // Task 733e996d (a reload reset the progress), for the explainer video card: a card saved while its job runs keeps that job, reads
  // it again after the reload (GET only, never a second start) and shows the step the job is at, then the video once it is ready.
  await step(`${theme}: MOCKED reload mid-job: the saved card keeps its job, reads it again with no second start, shows the job's step, then plays the video`, async () => {
    const { body } = await makeCard(`/motion 15s explain layer norm ${theme}`);
    const job = jobFor(body.cardId);
    await until(() => seen.some(r => r.method === 'PUT' && /\/api\/learn\/boards\/[^/]+\/main$/.test(r.path) && r.body.includes(job.id)), 'the board saved with the job');
    job.stage = 'authoring';
    const s0 = manimStarts().length, atReload = seen.length;
    await page.reload();
    await page.waitForSelector('[data-tool-gutter]', { timeout: 60000 });
    const mine = page.locator(`[data-block-id="${body.cardId}"]`);
    await mine.waitFor({ timeout: 30000 });
    await until(() => seen.slice(atReload).some(r => r.method === 'GET' && r.path === `/api/learn/manim/jobs/${job.id}`), 'the restored card reads its job');
    await until(async () => (await stepLabel(mine)) === 'Step 3 of 4', 'the step the job is at');
    assert.equal(await mine.locator('[data-manim-progress-step="current"]').getAttribute('data-step-name'), 'Code');
    await mine.scrollIntoViewIfNeeded();
    await mine.screenshot({ path: `${OUT}/${theme}-06b-restored-step.png` });
    Object.assign(job, { stage: 'ready', title: `Layer norm ${theme}` });
    await mine.locator('video[data-whiteboard-player]').waitFor({ timeout: 25000 });
    assert.equal(manimStarts().length - s0, 0, 'one start; the reload only follows it');
    assert.equal(seen.slice(atReload).filter(r => r.method !== 'GET' && r.path.startsWith('/api/learn/manim/')).length, 0, 'after the reload: no start or other job request');
    await mine.screenshot({ path: `${OUT}/${theme}-06b-reloaded-ready-card.png` });
    await page.locator('[data-chat-pane][data-chat-restore="ready"]').waitFor({ timeout: 30000 });
    await dismiss();
  });
  // Retired (owner 2026-12-03: "we no longer have ANY approval card.. we create card directly"): MOT-22's refused proposal and the
  // Motion video card's Stop confirmation and pending-hold reads after a reload were reached only through a new /motion proposal's
  // Generate; the explainer video card has no proposal, Stop or hold.

  await step(`${theme}: the window: opening it and choosing /motion sends nothing; the real Motion video plays, pauses and seeks`, async () => {
    // A fresh page, settled, so the earlier steps' board saves (debounced PUTs of the board and its thumbnail) are done first.
    await page.reload();
    await page.waitForSelector('[data-tool-gutter]', { timeout: 60000 });
    await page.waitForTimeout(4000);
    const before = seen.length;
    const sheet = await openWindow();
    try {
    const listed = await sheet.locator('[data-slash-help]').evaluateAll(nodes => nodes.map(node => node.dataset.slashHelp));
    assert.ok(listed.includes('motion') && !listed.includes('animate'), listed.join(' '));
    await sheet.locator('button[data-slash-help="motion"]').click();
    const card = sheet.locator('[data-slash-card="videoGenerate"]');
    const video = card.locator('video[data-lesson-video]');
    await video.waitFor();
    // The committed clip, fetched once as a plain GET and played from memory.
    assert.ok((await video.getAttribute('src')).startsWith('blob:'), await video.getAttribute('src'));
    assert.deepEqual(seen.slice(before).filter(r => r.path === CLIP).map(r => r.method), ['GET']);
    // Owner spec 2026-10-29 section 8.11: the title, description and example, and the sample note.
    assert.equal((await sheet.locator('[data-slash-label]').innerText()).trim(), 'Animated explainer');
    assert.match(await sheet.locator('[data-slash-about]').innerText(), /^Turn a topic into a narrated explainer video\./); // owner 2026-12-03: no plan to review
    assert.equal((await sheet.locator('[data-slash-example]').innerText()).trim(), LINE);
    assert.match(await sheet.locator('[data-slash-sample]').innerText(), /^Example preview\. Nothing is generated or saved here\. A real Motion video, made from this example\./);
    // Owner message 31: no meta line; the title and sources stay.
    assert.match(await card.innerText(), new RegExp(`${TITLE}[\\s\\S]*Sources: model\\.py:44–45, model\\.py:48–50, model\\.py:62–64, model\\.py:65–71`));
    assert.doesNotMatch(await card.innerText(), /Motion explainer|Not grounded/);
    assert.equal(await card.locator('[data-generate-video]').count(), 0, 'no Generate in the window');
    const duration = await video.evaluate(node => new Promise(done => { if (node.readyState >= 1) return done(node.duration); node.addEventListener('loadedmetadata', () => done(node.duration), { once: true }); setTimeout(() => done(0), 10000); }));
    assert.equal(Math.round(duration), 15, `duration ${duration}`);
    // Play with a click on the video (a user gesture), as a learner would.
    await video.click();
    await until(() => video.evaluate(node => !node.paused && node.currentTime > 1), 'playback advances', 8000);
    await sheet.screenshot({ path: `${OUT}/${theme}-08-window-playing.png` });
    await video.click();
    await until(() => video.evaluate(node => node.paused), 'pause', 4000);
    const paused = await video.evaluate(node => node.currentTime);
    await page.waitForTimeout(700);
    assert.equal(await video.evaluate(node => node.currentTime), paused, 'paused stays put');
    await video.evaluate(node => new Promise((done, fail) => { node.addEventListener('seeked', done, { once: true }); setTimeout(() => fail(Error('no seeked event')), 5000); node.currentTime = 10; }));
    const at = await video.evaluate(node => ({ t: node.currentTime, ready: node.readyState }));
    assert.ok(Math.abs(at.t - 10) < 0.2 && at.ready >= 2, JSON.stringify(at));
    await page.waitForTimeout(300);
    await sheet.screenshot({ path: `${OUT}/${theme}-09-window-seeked-10s.png` });
    const during = seen.slice(before);
    // The canvas behind the window keeps its own persistence (the board thumbnail is drawn after its saves pause, LearnPage.jsx
    // thumbnailScheduler) and may reload a saved card's clip (a GET of its asset). Choosing /motion reads the server's reservation
    // (a GET of the video list, owner message 25). The window itself sends nothing: no POST, no generation or model route.
    // The Chat's own thread state (its debounced draft save, chat-threads.js) is persistence too: opening the window types "/" in the
    // composer, and the thread exists now that /motion turns reach the Chat (before 2026-10-24 none were saved).
    const persistence = r => r.method === 'PUT' && /^\/api\/learn\/(boards\/[^/]+\/main(\/thumbnail)?|chat\/threads\/[^/]+\/state)$/.test(r.path);
    const sent = during.filter(r => !persistence(r) && (r.method !== 'GET' || (/\/api\/learn\/(artifact|scene|image)/.test(r.path) && !r.query.includes('asset=')))).map(r => `${r.method} ${r.path}${r.query}`);
    console.log(`   ${theme}: requests while the window was open: ${during.map(r => `${r.method} ${r.path}`).join(', ') || 'none'}`);
    assert.deepEqual(sent, [], `the window sends nothing: ${sent.join(' ')}`);
    } finally { await closeWindow(sheet); }
  });

  // ---- Every entry point makes the same card directly (owner 2026-12-03: "we no longer have ANY approval card.. we create card
  // directly"; MOT-20b's shared proposal card is retired for new requests). CR-1's route decision is MOCKED above. ----
  const NL = 'Create a 15-second animated explanation of photosynthesis';
  await step(`${theme}: the picker: choosing /motion then typing makes the same card directly: no router call, no chat turn, one start with the words`, async () => {
    const r0 = routes.length, a0 = asks.length, s0 = manimStarts().length, u0 = await userBubbles.count(), us0 = userSaves().length;
    await composer().click(); await composer().fill('/');
    await picker.locator('[data-slash-command="motion"]').click();
    await pill.waitFor();
    await composer().pressSequentially('10s explain friction');
    await composer().press('Enter');
    await until(() => manimStarts().length > s0, 'the picked start');
    const body = JSON.parse(manimStarts().at(-1).body);
    await page.locator(`[data-block-id="${body.cardId}"]`).waitFor();
    assert.equal(body.prompt, '10s explain friction');
    await oneUserTurn(u0, us0, 'the Motion pill', 1); // bug lane 3aba249a: the pill sends "/motion words", the same one line as typing it
    assert.deepEqual([routes.length - r0, asks.length - a0, manimStarts().length - s0], [0, 0, 1], 'no router call, no chat turn, one start');
    await dismiss();
  });

  // Owner, 2026-10-24: an explicit /motion in Auto requests the Motion flow; ordinary prose stays an ordinary chat turn. The
  // router here answers it (unscripted words), so this proves the line became a plain answer turn, not a Motion proposal.
  await step(`${theme}: Auto: prose that mentions a video is a plain chat turn: routed as an answer, one ask with no command or route token, no proposal card, no video route`, async () => {
    await setMode('auto');
    const LINE = 'Can you show me a short video of how photosynthesis works?';
    const r0 = routes.length, a0 = asks.length, cards = await proposalCards.count(), s0 = seen.length;
    await composer().fill(LINE); await composer().press('Enter');
    await until(() => asks.length > a0, 'the plain chat turn is sent to /api/learn/ask');
    await dock.getByText('Photosynthesis turns light into sugar.').last().waitFor();
    await page.waitForTimeout(600);
    assert.deepEqual([routes.length - r0, asks.length - a0], [1, 1], 'one router call and one /api/learn/ask turn');
    assert.deepEqual([asks[a0].message, asks[a0].command ?? null, asks[a0].route_token ?? null, asks[a0].mode], [LINE, null, null, 'auto'], 'an ordinary Auto turn: no command, no route token');
    assert.equal(await proposalCards.count(), cards, 'no proposal card');
    assert.equal(seen.slice(s0).filter(r => r.path === '/api/learn/video' && r.method !== 'GET').length, 0, 'no video route');
    assert.equal(seen.slice(s0).filter(r => r.path.startsWith('/api/learn/manim/') && r.method !== 'GET').length, 0, 'no explainer video start');
    await dismiss();
  });

  // The router's Motion decision runs /motion (generation-proposal-chat.js routeOutcome: direct), so the card is made directly
  // with no chat turn and no route token (owner 2026-12-03).
  await step(`${theme}: natural language: "${NL}" is routed to Motion and makes the same card directly, with no chat turn (Ask mode)`, inAsk(async () => {
    const r0 = routes.length, a0 = asks.length, s0 = manimStarts().length, before = await proposalCards.count();
    await composer().fill(NL); await composer().press('Enter');
    await until(() => manimStarts().length > s0, 'the routed start');
    assert.deepEqual([routes[r0]?.capability, routes[r0]?.text, routes[r0]?.mode], [null, NL, 'ask'], 'a plain line asks the router');
    const body = JSON.parse(manimStarts().at(-1).body);
    assert.equal(body.prompt, NL, 'the routed words are the request');
    await page.locator(`[data-block-id="${body.cardId}"]`).waitFor();
    await page.waitForTimeout(600);
    assert.deepEqual([routes.length - r0, asks.length - a0, manimStarts().length - s0], [1, 0, 1], 'one router call, no chat turn, one start');
    assert.equal(await proposalCards.count(), before, 'no proposal card');
    assert.equal(videoPosts().filter(r => r.body.includes(NL)).length, 0, 'the Motion video route is not used');
    await dismiss();
  }));

  await step(`${theme}: clarification: one question as a line in the Chat, the draft kept and no turn; sending it again answers in chat (Ask mode)`, inAsk(async () => {
    const r0 = routes.length, a0 = asks.length, before = await proposalCards.count();
    await composer().fill('make something about this'); await composer().press('Enter');
    await dock.getByText('Did you want a Motion video or an answer in chat?').last().waitFor();
    assert.equal(await dock.locator('[data-route-decision], [data-route-option]').count(), 0, 'no banner or buttons: the question is a line in the Chat');
    assert.equal(asks.length, a0, 'no chat turn');
    assert.equal(await composer().inputValue(), 'make something about this', 'the draft is kept');
    await composer().press('Enter');
    await until(() => asks.length > a0, 'sending the same words again is the answer in chat');
    assert.deepEqual([asks[a0].answer_only, asks[a0].route_token ?? null, asks[a0].command ?? null, routes.length - r0], [true, null, null, 1], 'answer-only, no token, no second route call');
    assert.equal(await proposalCards.count(), before, 'no proposal card');
    await dismiss();
  }));

  await step(`${theme}: router failure: an ordinary message is sent once as an answer-only turn; no banner, no buttons; never a paid capability (Ask mode)`, inAsk(async () => {
    const r0 = routes.length, a0 = asks.length, before = await proposalCards.count();
    await composer().fill('the router times out on this'); await composer().press('Enter');
    await until(() => asks.length > a0, 'the turn is sent without a banner');
    assert.deepEqual([asks[a0].message, asks[a0].answer_only, asks[a0].route_token ?? null, asks[a0].command ?? null, routes.length - r0], ['the router times out on this', true, null, null, 1], 'one route call, then an answer-only chat turn: no token, no command');
    assert.equal(await dock.locator('[data-route-decision], [data-route-answer], [data-route-retry]').count(), 0, 'no banner, no Answer normally, no Retry');
    await dock.getByText('Photosynthesis turns light into sugar.').last().waitFor();
    assert.equal(await proposalCards.count(), before, 'no proposal card');
    await dismiss();
  }));

  await step(`${theme}: answer suggestion: a click only prepares the composer; its Send makes the same card directly (Ask mode)`, inAsk(async () => {
    nextActions = [{ capabilityId: 'motion', label: 'Animate photosynthesis', args: { subject: 'photosynthesis in 15s' } }];
    await composer().fill('what is photosynthesis?'); await composer().press('Enter');
    const action = dock.locator('[data-answer-action="motion"]').last();
    await action.waitFor();
    const a0 = asks.length, r0 = routes.length, s0 = manimStarts().length;
    await action.click();
    await pill.waitFor();
    await page.waitForTimeout(600);
    assert.deepEqual([asks.length - a0, routes.length - r0, manimStarts().length - s0], [0, 0, 0], 'a click sends nothing');
    await composer().press('Enter');
    await until(() => manimStarts().length > s0, 'the suggestion\'s start');
    const body = JSON.parse(manimStarts().at(-1).body);
    assert.equal(body.prompt, 'photosynthesis in 15s');
    await page.locator(`[data-block-id="${body.cardId}"]`).waitFor();
    assert.deepEqual([asks.length - a0, routes.length - r0], [0, 0], 'no router call and no chat turn');
    await dismiss();
  }));

  await step(`${theme}: MOCKED selected card: /motion explain this sends the card's text as the job's context, the line unchanged`, async () => {
    const made = await api('/api/canvases', { method: 'POST', body: JSON.stringify({ title: `Motion selection ${theme} ${run}` }) });
    await api(`/api/learn/boards/${made.name}/main`, { method: 'PUT', body: JSON.stringify({ state: { strokes: [], shapes: [], items: [], links: [], groups: [], areas: [], exchanges: [], blocks: [PHOTO] } }) });
    await page.goto(`${BASE}/apps/${made.name}`);
    const photo = page.locator('[data-block-id="k-photo"]');
    await photo.waitFor({ timeout: 60000 });
    await page.locator('[data-chat-pane][data-chat-restore="ready"]').waitFor({ timeout: 30000 });
    const handle = await photo.locator('[data-drag-handle]').boundingBox();
    await page.mouse.click(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.locator('[data-selected-card="k-photo"]').waitFor({ timeout: 8000 });
    const s0 = manimStarts().length, a0 = asks.length;
    const { body } = await makeCard('/motion explain this');
    assert.equal(body.prompt, 'explain this', 'the line stays the learner\'s words');
    assert.match(String(body.context ?? ''), /Plants use light energy/, `the selected card's text: ${JSON.stringify(body).slice(0, 300)}`);
    assert.ok(body.context.length <= 8000, 'bounded plain text (learn-slash.js sends at most 8,000 characters)');
    assert.deepEqual([manimStarts().length - s0, asks.length - a0], [1, 0], 'one start, no chat turn');
    await shot('10-selected-card-made');
    await dismiss();
  });

  // Owner spec 2026-10-29 4.2: Ctrl+K hands the explicit line to Chat and closes; the Chat makes the card directly (owner 2026-12-03).
  await step(`${theme}: Ctrl+K: /motion about the selected card goes to the Chat, which makes the card directly; the editor closes and the Chat draft stays`, async () => {
    await composer().fill('my draft stays');
    const photo = page.locator('[data-block-id="k-photo"]');
    const handle = await photo.locator('[data-drag-handle]').boundingBox();
    await page.mouse.click(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.locator('[data-selected-card="k-photo"]').waitFor({ timeout: 8000 });
    const a0 = asks.length, r0 = routes.length, s0 = manimStarts().length, posts = videoPosts().length;
    await page.keyboard.press('Control+k');
    await page.locator('[data-inline-prompt]').waitFor();
    await page.locator('[data-inline-prompt]').fill('/motion explain this leaf');
    await page.keyboard.press('Enter');
    await until(() => manimStarts().length > s0, 'the Ctrl+K start');
    const body = JSON.parse(manimStarts().at(-1).body);
    assert.equal(body.prompt, 'explain this leaf');
    assert.match(String(body.context ?? ''), /Plants use light energy/, 'the start is about Ctrl+K\'s selection');
    await page.locator(`[data-block-id="${body.cardId}"]`).waitFor();
    assert.deepEqual([asks.length - a0, routes.length - r0, manimStarts().length - s0], [0, 0, 1], 'no chat turn, no router call, one start');
    await page.locator('[data-inline-ai]').waitFor({ state: 'detached', timeout: 10000 });
    assert.equal(await composer().inputValue(), 'my draft stays', 'the Chat draft is kept');
    assert.equal(videoPosts().length, posts, 'the Motion video route is not used');
    assert.equal(await page.locator('[data-inline-preview], [data-paid-generate]').count(), 0, 'no staged card and no confirmation in the editor');
    await shot('12-ctrlk-handoff');
    await page.keyboard.press('Escape');
    await composer().fill('');
  });

  // Owner 2026-12-03: only new /motion requests skip the proposal. A thread saved before keeps its Motion proposal answer, and that
  // card still renders and can still Generate. MOCKED restore of that thread (its own id), with the proposal the server saved on it.
  await step(`${theme}: reload: a thread saved before 2026-12-03 comes back with its Motion proposal card, still live; one user bubble per saved turn; nothing is sent`, async () => {
    const thread = `canvaschat-saved-${run}-${theme}`, id = String(990000 + (theme === 'dark' ? 1 : 0)), words = `15s explain saved softmax ${theme}`;
    const k = 0xfffff + (theme === 'dark' ? 0x100000 : 0);
    proposals.set(id, { proposal_id: `gp-${(run + k.toString(16).padStart(6, '0')).replace(/[^0-9a-f]/g, '0').padStart(16, '0').slice(-16)}`, version: 1, command: 'motion',
      title: `Motion: ${words}`, description: 'A row of scores appears. Softmax turns it into weights. The weights add up to one.', settings: { duration_seconds: 15, audio: false }, source_refs: [],
      input: { request: `/motion ${words}`, concept: null }, expires_at: Math.floor(Date.now() / 1000) + 3600, sig: 'a'.repeat(64), usage: { estimate_credits: 100, max_credits: 350, reserve_credits: 896 } });
    turns.push({ threadId: thread, user: { role: 'user', content: words, messageId: String(Number(id) + 100000) }, answer: { role: 'assistant', content: 'Here is a video proposal.', messageId: id, kind: 'answer', status: 'done', meta: { actions: [], followUps: [] } } });
    restoring = thread;
    const a0 = asks.length, r0 = routes.length, s0 = manimStarts().length, posts = videoPosts().length;
    try {
      await page.reload();
      await page.waitForSelector('[data-tool-gutter]', { timeout: 60000 });
      await page.locator('[data-chat-pane][data-chat-restore="ready"]').waitFor({ timeout: 30000 });
      const saved = proposalCards.filter({ has: page.locator('h3', { hasText: `Motion: ${words}` }) });
      await saved.first().waitFor({ timeout: 15000 });
      assert.equal(await saved.count(), 1, 'the saved proposal card');
      assert.equal(await saved.getAttribute('data-proposal-active'), 'true', 'a saved live proposal can still Generate');
      assert.equal(await saved.locator('[data-proposal-generate]').count(), 1);
      // Bug lane 3aba249a: the restored transcript has one user bubble per saved turn of that thread, none added by the restore.
      assert.equal(await userBubbles.count(), turns.filter(t => t.threadId === restoring).length, 'one user bubble per saved turn after the reload');
      await page.waitForTimeout(800);
      assert.deepEqual([asks.length - a0, routes.length - r0, manimStarts().length - s0, videoPosts().length - posts], [0, 0, 0, 0], 'a reload sends no turn, route or start');
      await shot('13-reloaded-saved-proposal');
    } finally { restoring = null; }
  });

  // Retired (owner 2026-12-03: "we no longer have ANY approval card.. we create card directly"): the readiness step (a typed /motion's
  // 45-second proposal, its duration change and Generate) has no new /motion proposal left to run on.

  console.log(`   ${theme}: model routes refused: ${model.length ? model.join(' ') : 'none'}`);
  assert.deepEqual(errors, [], `${theme}: no page errors`);
  await context.close();
}
await browser.close();
const passed = results.filter(Boolean).length;
console.log(`${passed}/${total} passed${results.length === total ? '' : ` (ran ${results.length})`}`);
process.exit(passed === total && results.length === total ? 0 : 1);
