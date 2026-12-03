import test from 'node:test';
import assert from 'node:assert/strict';
import { isSmallTalk } from './inline-ai-route.js';
import { EDIT_ONE_THING, currentProposal, editPath, editRefusal, editSpent, editTarget, failedStart, generateProposal, generationField, madeFrom, proposalActive, proposalBlock, proposalRefusal, refinementConflictText, refusedReason, settingsConflict } from './generation-proposal-chat.js';

const soon = Math.floor(Date.now() / 1000) + 3600;
const p = (id, version, over = {}) => ({ proposal_id: id, version, command: 'motion', title: `T ${id} ${version}`, settings: { duration_seconds: 10, audio: false }, input: { request: '/motion explain rain', concept: 'Weather' }, expires_at: soon, ...over });
const answer = proposal => ({ role: 'assistant', content: 'ok', meta: { proposal } });

test('a refinement supersedes: only the newest version of a proposal is live; generated or expired ones are not', () => {
  const v1 = p('gp-a', 1), v2 = p('gp-a', 2), other = p('gp-b', 1);
  const msgs = [{ role: 'user', content: 'a video of rain' }, answer(v1), { role: 'user', content: 'make it 20 seconds' }, answer(v2), answer(other)];
  assert.deepEqual([v1, v2, other].map(x => proposalActive(x, msgs)), [false, true, true]);
  assert.equal(currentProposal(msgs), other, 'the last live one is what a chat turn revises');
  assert.equal(currentProposal(msgs, id => id === 'gp-b'), v2, 'a generated proposal is no longer revised');
  assert.equal(proposalActive(p('gp-c', 1, { expires_at: 10 }), [answer(p('gp-c', 1, { expires_at: 10 }))]), false, 'expired');
  assert.equal(currentProposal([{ role: 'user', content: 'hi' }]), null);
});

test('the chat turn sends what a Motion proposal is about, and only where Motion is offered', () => {
  assert.equal(generationField({ offered: false, concept: 'Weather' }), null);
  assert.deepEqual(generationField({ offered: true, concept: 'Weather' }), { motion: { concept: 'Weather' } });
  const target = { id: 'k1', kind: 'explanation', title: 'Clouds', text: 'Clouds are droplets.' };
  const current = p('gp-a', 2);
  assert.deepEqual(generationField({ offered: true, concept: '', target, current }), { motion: { concept: null, context: { selection: { cardId: 'k1', kind: 'explanation', title: 'Clouds', text: 'Clouds are droplets.' } } }, current });
});

test('Generate adds the existing Motion video card, confirmed, with the exact approved proposal as its operation', () => {
  const v = p('gp-a', 3, { input: { request: '/motion explain this', concept: 'Weather', context: { selection: { cardId: 'k1', kind: 'x', text: 't' } } } });
  const block = proposalBlock(v);
  assert.deepEqual(block.operation, { op: 'motion_request', request: '/motion explain this', location: { concept: 'Weather' }, context: v.input.context, proposal: v });
  assert.deepEqual([block.type, block.mode, block.confirmedStart, block.title], ['video', 'generate', true, v.title]);
  assert.equal(madeFrom('gp-a')(block), true);
  assert.equal(madeFrom('gp-b')(block), false);
});

// MOT-20b: one proposal system, Motion its first capability. The card's fields and Generate's card come from the declaration
// (CHAT_CAPABILITIES via proposal-capabilities.js) and an adapter; a capability with neither shows no settings and cannot Generate here.
test('generic: only declared capabilities are proposed; fields and the Generate card come from the declaration and an adapter', async () => {
  const { proposalFields, reviewRequired } = await import('./proposal-capabilities.js');
  const { CHAT_CAPABILITIES } = await import('./inline-ai-route.js');
  assert.deepEqual(Object.keys(CHAT_CAPABILITIES).filter(reviewRequired), ['motion']);
  assert.deepEqual(['motion', 'search', 'dive', 'notebook', 'whiteboard', 'explain', 'video', 'flashcards'].map(reviewRequired), [true, false, false, false, false, false, false, false], 'search, navigation and blank inserts stay direct; nothing else is enabled');
  assert.deepEqual(proposalFields('motion').map(f => [f.key, f.type, f.available ?? true]), [['aspect_ratio', 'select', true], ['duration_seconds', 'select', true], ['audio', 'boolean', false]]);
  assert.deepEqual(proposalFields('flashcards'), [], 'no duration or audio where a capability does not declare them');
  assert.equal(proposalBlock(p('gp-x', 1, { command: 'flashcards' })), null, 'no adapter: no card to add');
  assert.equal(proposalBlock(p('gp-y', 1)).operation.op, 'motion_request');
});

// CR-1's route decision as the Chat uses it (chat-route-interface.md sections 3-5; MOT-20b keeps the UI).
test('route: the bound fields come from the ask payload; each decision becomes send, direct or a shown decision with the draft kept', async () => {
  const { routeChat, routeOutcome, ROUTE_FAILED } = await import('./generation-proposal-chat.js');
  const sent = [];
  const reply = (status, json) => async (url, init) => { sent.push([url, JSON.parse(init.body)]); return { status, ok: status < 400, json: async () => json }; };
  const payload = { scope: { app: 'canvas-1', pending: null }, message: 'Create a 15-second animated explanation of photosynthesis', mode: 'auto', canvas_target: { id: 'k1' }, context_refs: [{ sourceId: 'card:shape:k1' }], generation: { motion: { concept: 'Biology' } } };
  const proposal = { route: 'capability:motion', flow: 'proposal', via: 'jev', capability: 'motion', token: 'tok' };
  assert.deepEqual(await routeChat(reply(200, proposal), payload), proposal);
  const [url, body] = sent[0];
  assert.equal(url, '/api/learn/chat/route');
  assert.deepEqual({ ...body, request_id: 'x' }, { request_id: 'x', app: 'canvas-1', pending: null, text: payload.message, capability: null, mode: 'auto', selection: { id: 'k1' }, source_refs: [{ sourceId: 'card:shape:k1' }], motion: { concept: 'Biology' } });
  assert.deepEqual(routeOutcome(proposal), { direct: { command: 'motion', args: '' } }, 'owner 2026-12-03: /motion makes its card directly, never a proposal turn');
  assert.deepEqual(routeOutcome({ route: 'capability:graph', flow: 'proposal', token: 'tok' }), { send: true, token: 'tok' }, 'any other proposal route is the ordinary turn with its token');
  assert.deepEqual(routeOutcome({ route: 'capability:graph', flow: 'proposal', token: null }).show.kind, 'error', 'no token: never sent as a proposal');
  assert.deepEqual(routeOutcome({ route: 'answer', via: 'jev' }), { send: true, token: null });
  assert.deepEqual(routeOutcome({ route: 'capability:youtube', flow: 'direct', capability: 'youtube', args: 'photosynthesis' }), { direct: { command: 'youtube', args: 'photosynthesis' } }, 'a search keeps its own handler: no Generate card');
  assert.deepEqual(routeOutcome({ route: 'clarify', clarification: { question: 'Did you want a Motion video or an answer in chat?', options: ['motion', 'answer'] } }).show, { kind: 'clarify', message: 'Did you want a Motion video or an answer in chat?', options: ['motion', 'answer'] });
  assert.deepEqual(routeOutcome({ route: 'unsupported', message: 'Motion is paused.' }).show, { kind: 'unsupported', message: 'Motion is paused.' });
  const failed = { route: 'answer', via: 'fallback', recoverable: true, code: 'timeout', message: ROUTE_FAILED };
  assert.deepEqual(routeOutcome(failed).show, { kind: 'error', message: ROUTE_FAILED }, 'a command that cannot start shows its error, never answered as a paid capability');
  assert.equal(routeOutcome(failed, { plain: true }).show, undefined, 'an ordinary message shows nothing and goes on as an answer-only turn');
  // Not deployed (404): the turn goes as today. A network error or a refusal: the failure, retryable.
  assert.equal(await routeChat(reply(404, null), payload), null);
  assert.deepEqual(routeOutcome(null), { send: true, token: null });
  assert.equal((await routeChat(async () => { throw new Error('offline'); }, payload)).via, 'fallback');
  assert.equal((await routeChat(reply(400, { error: 'bad' }), payload)).message, 'bad');
  await routeChat(reply(200, { route: 'answer' }), payload, { capability: 'motion' });
  assert.equal(sent.at(-1)[1].capability, 'motion', 'a clarification option asks again with the capability named');
});

test('the Chat routes plain turns and proposed commands; other command prompts, regenerations and Tutor turns do not', async () => {
  const { readFileSync } = await import('node:fs');
  const ask = readFileSync(new URL('./ask.jsx', import.meta.url), 'utf8');
  const routable = "const routable = chat && learnChat && !tocView && !privateChat && !attached && !regenerate && !isDemo && !edit && payload.mode !== 'tutor';";
  assert.ok(ask.includes(routable), 'only a plain Learn Chat turn is routable: no private chat, attachment, regeneration, demo, Edit target, Tutor turn or contents conversation');
  assert.ok(ask.includes("if (routable && !answerChosen && ((!prompted && !commandName) || reviewRequired(commandName))) {"), 'plain turns and proposed commands route (a greeting is decided inside routeChat with no request); the clarification option Answer in chat does not; other command prompts never loop back through it');
  assert.ok(ask.includes("if (routable && !commandName && answerChosen) payload.answer_only = true;"), 'the clarification option Answer in chat is a server-enforced answer-only turn');
  assert.ok(ask.includes('if (outcome.answerOnly) Object.assign(payload, { answer_only: true, ...(outcome.failure ? { route_failure: outcome.failure } : {}) });'), 'a greeting or a recoverable router failure continues once as an answer-only turn');
  assert.ok(ask.includes('{ plain: !commandName && !routeAs && !prompted }'), 'only an uncommanded turn recovers; a command keeps its shown failure');
  assert.ok(ask.includes('{ capability: routeAs ?? commandName ?? null, history: routeHistory(msgs) }'), 'an explicit command names its capability: zero router calls; the router reads the last turns (owner 2026-11-13)');
  assert.ok(ask.includes('if (outcome.token) payload.route_token = outcome.token;'));
  assert.ok(ask.includes('if (!keepDraft) setInput(current => current || (commandName ?'), 'a refused or clarified turn gives the words back, never over a kept draft');
  assert.ok(ask.includes("const say = text => setMsgs(m => [...m, { role: 'assistant', content: text }]);"), 'a refusal or clarification is a line in the Chat, not a banner above or below it');
});
test('the e2e route fixture (e2e/dev-cp.mjs) passes the client: routeChat keeps it and the turn is sent; a body with no route falls back', async () => {
  const { routeChat, routeOutcome, ROUTE_FAILED } = await import('./generation-proposal-chat.js');
  const { CHAT_ROUTE_PROTOCOL_VERSION } = await import('./inline-ai-route.js');
  const { chatRouteAnswer, mockChatRoute } = await import('../e2e/dev-cp.mjs');
  const payload = { scope: { app: 'canvas-0a1b2c3d' }, message: 'Why does a metal spoon feel colder than a wooden one?', mode: 'ask' };
  const serve = make => async (url, init) => { const json = make(JSON.parse(init.body)); return { status: 200, ok: true, json: async () => json }; };
  const decision = await routeChat(serve(chatRouteAnswer), payload);
  assert.deepEqual(decision, chatRouteAnswer({ text: payload.message }), 'kept as served, args the line as typed');
  assert.equal(decision.meta.protocol, CHAT_ROUTE_PROTOCOL_VERSION);
  assert.deepEqual(routeOutcome(decision), { send: true, token: null }, 'an answer: the turn is sent, with no token');
  // The catch-all the checks used to answer it with ({ ok: true }) is malformed: the fallback, and no turn.
  const caught = await routeChat(serve(() => ({ ok: true })), payload);
  assert.deepEqual([caught.via, caught.code, routeOutcome(caught).show], ['fallback', 'malformed', { kind: 'error', message: ROUTE_FAILED }]);
  // mockChatRoute answers only the route path, with the request's own body.
  const handlers = [];
  await mockChatRoute({ route: async (pattern, handler) => handlers.push([pattern, handler]) }, []);
  const [[pattern, handler]] = handlers;
  assert.ok(pattern.test('http://127.0.0.1:9261/api/learn/chat/route'));
  assert.ok(!pattern.test('http://127.0.0.1:9261/api/learn/chat/threads/x/state'));
  let fulfilled = null;
  await handler({ request: () => ({ postData: () => JSON.stringify({ text: ' hi ' }) }), fulfill: async reply => { fulfilled = reply; } });
  assert.deepEqual(fulfilled, { json: chatRouteAnswer({ text: ' hi ' }) });
  assert.equal(fulfilled.json.args, 'hi');
});

// MOT-22: a Generate the server refused for its proposal leaves a failed card on the canvas; it must not make the current version
// read Added to the canvas, and the refusal is said in words.
test('a card whose Generate was refused for its proposal is not the card it made; the latest version stays live', () => {
  const v = p('gp-a', 2), msgs = [answer(p('gp-a', 1)), answer(v)];
  const refused = { ...proposalBlock(v), status: 'failed', proposalRefused: 'proposal_stale' };
  assert.equal(madeFrom('gp-a')(refused), false);
  assert.equal(proposalActive(v, msgs, id => [refused].some(madeFrom(id))), true, 'still live, with Generate');
  assert.equal(proposalActive(v, msgs, id => [{ ...refused, proposalRefused: undefined, status: 'ready' }].some(madeFrom(id))), false, 'a card it made still counts');
  const problem = code => Object.assign(new Error('server words'), { status: 409, data: { code } });
  assert.deepEqual(['proposal_stale', 'proposal_canvas', 'proposal_refused', 'proposal_used'].map(code => proposalRefusal(problem(code))),
    ['This proposal changed; use the latest version.', 'Refresh this proposal.', 'Refresh this proposal.', 'This proposal already made a video.']);
  assert.equal(proposalRefusal(Object.assign(new Error('paused'), { status: 503, data: { code: 'motion_paused' } })), null, 'other failures keep their own message');
  // Owner correction 2026-10-23: the server's own sentence (it carries the updated price) is the reason for the Motion readiness, price and renderer refusals.
  const worded = (code, error) => Object.assign(new Error(error), { status: 409, data: { code, error } });
  assert.equal(proposalRefusal(worded('motion_quote_stale', 'The price changed to About 200 credits. Review it and press Generate again to confirm.')), 'The price changed to About 200 credits. Review it and press Generate again to confirm.');
  assert.equal(proposalRefusal(worded('motion_not_ready', 'A 60 second 9:16 video is not ready to generate yet. Pick other settings or try again later.')), 'A 60 second 9:16 video is not ready to generate yet. Pick other settings or try again later.');
  assert.equal(proposalRefusal(problem('motion_renderer_changed')), 'The video renderer was updated. Ask for the proposal again.', 'without a sentence, the fixed one');
  assert.equal(refusedReason({ proposalRefused: 'motion_quote_stale' }), 'The price changed. Review the card and generate again.');
  // Owner 2026-10-26: a Generate refused because the maximum possible charge is not available says so (the server's sentence, else the fixed one).
  assert.equal(proposalRefusal(worded('motion_max_unknown', 'The most this video can cost is not available yet, so it cannot be generated.')), 'The most this video can cost is not available yet, so it cannot be generated.');
  assert.equal(refusedReason({ proposalRefused: 'motion_max_unknown' }), 'The most this video can cost is not available yet, so it cannot be generated.');
});

// MOT-22 owner acceptance: through the Chat's own helpers (the Generate handler's generateProposal and its in-flight guard, the
// video card's failedStart, madeFrom and proposalActive) over a board that inserts like the canvas (a `same` card is found again).
function board() {
  const blocks = [];
  return { blocks, insertCard: (block, { same } = {}) => { const found = same && blocks.find(same); if (found) return { id: found.id }; const id = `b${blocks.length + 1}`; blocks.push({ ...block, id }); return { id }; },
    made: id => blocks.some(madeFrom(id)), refuse: (id, code) => { const i = blocks.findIndex(b => b.id === id); blocks[i] = failedStart(blocks[i], Object.assign(new Error('x'), { status: 409, data: { code } })).block; } };
}
const stale = code => Object.assign(new Error('x'), { status: 409, data: { code } });

test('MOT-22: a refused Generate leaves a marked, unplayable card; the current version then Generates once; a reload keeps that', () => {
  const v1 = p('gp-a', 1), v2 = p('gp-a', 2), b = board();
  const msgs = [answer(v1)]; // a stale tab: it has not seen v2
  const first = generateProposal(v1, { inFlight: false, insertCard: b.insertCard });
  assert.equal(generateProposal(v1, { inFlight: true, insertCard: b.insertCard }), null, 'a second click while in flight adds nothing');
  b.refuse(first, 'proposal_stale');
  const card = b.blocks[0];
  assert.deepEqual([card.status, card.proposalRefused, card.src, card.placementId, refusedReason(card)], ['failed', 'proposal_stale', '', undefined, 'This proposal changed; use the latest version.']);
  assert.equal(proposalActive(v1, msgs, b.made), true, 'nothing reads Added to the canvas');
  // Reload: the saved board keeps the refused card; the restored chat has v2, which is live.
  const restored = JSON.parse(JSON.stringify(b.blocks)), after = [answer(v1), answer(v2)], made = id => restored.some(madeFrom(id));
  assert.deepEqual([proposalActive(v1, after, made), proposalActive(v2, after, made)], [false, true], 'the stale card is inactive; the current one is live');
  const next = board(); next.blocks.push(...restored);
  const id = generateProposal(v2, { inFlight: false, insertCard: next.insertCard });
  assert.notEqual(id, first, 'a new card, not the refused one');
  assert.equal(generateProposal(v2, { inFlight: false, insertCard: next.insertCard }), id, 'pressed again (another click or tab): the same card');
  assert.equal(next.blocks.filter(x => !x.proposalRefused).length, 1, 'one card that can run, so one start');
  assert.equal(proposalActive(v2, after, next.made), false, 'now Added to the canvas');
});

test('MOT-22: repeated clicks on the stale and current cards, and a revision landing while Generate is in flight', () => {
  const v1 = p('gp-a', 1), v2 = p('gp-a', 2), v3 = p('gp-a', 3), b = board();
  let msgs = [answer(v1), answer(v2)];
  assert.equal(proposalActive(v1, msgs, b.made), false, 'the stale card has no live Generate');
  const pressed = generateProposal(v2, { inFlight: false, insertCard: b.insertCard });
  for (let i = 0; i < 3; i++) assert.equal(generateProposal(v2, { inFlight: true, insertCard: b.insertCard }), null);
  // Another tab saves v3 while v2's start is in flight; the server refuses v2 as stale.
  msgs = [...msgs, answer(v3)];
  b.refuse(pressed, 'proposal_stale');
  assert.deepEqual([proposalActive(v2, msgs, b.made), proposalActive(v3, msgs, b.made)], [false, true]);
  const third = generateProposal(v3, { inFlight: false, insertCard: b.insertCard });
  assert.deepEqual([b.blocks.length, b.blocks.filter(x => x.proposalRefused).map(x => x.id), third], [2, [pressed], 'b2']);
  assert.equal(proposalActive(v3, msgs, b.made), false);
  // Any other failure (paused) keeps today's failed card, which still counts as made: it offers Generate again itself.
  const paused = failedStart({ ...proposalBlock(v3), id: 'x' }, Object.assign(new Error('paused'), { status: 503, data: { code: 'motion_paused' } }));
  assert.deepEqual([paused.reason, paused.block.proposalRefused, madeFrom('gp-a')(paused.block)], [null, undefined, true]);
  assert.equal(refusedReason(failedStart({}, stale('proposal_canvas')).block), 'Refresh this proposal.');
});

// MOT-22 reopened: a settings save names its revision; refused, the learner's choice is kept beside the latest, never dropped.
test('a refused settings save keeps the draft beside the latest; a lost chat refinement keeps its text; nothing reads Added to the canvas', () => {
  const v2 = p('gp-a', 2, { settings: { duration_seconds: 20, audio: false } });
  const refusal = (code, here) => Object.assign(new Error('changed'), { status: 409, data: { code, current: v2, current_message_id: here } });
  const draft = { duration_seconds: 30, audio: false };
  const same = settingsConflict(refusal('proposal_stale', '40'), draft, 40);
  assert.deepEqual([same.here, same.retryable, same.draft, same.current], [true, true, draft, v2], 'this card shows the latest; Use mine saves the draft from it');
  assert.equal(same.message, 'Not saved: this proposal changed meanwhile. Latest: 20 seconds (version 2). Yours: 30 seconds.');
  const withRatio = settingsConflict(refusal('proposal_stale', '40'), { duration_seconds: 45, aspect_ratio: '9:16', audio: false }, 40);
  assert.equal(withRatio.message, 'Not saved: this proposal changed meanwhile. Latest: 20 seconds (version 2). Yours: 9:16 portrait, 45 seconds.', 'a saved ratio is named too, by its shared label');
  assert.equal(settingsConflict(refusal('proposal_stale', '41'), draft, 40).here, false, 'the latest is on another answer');
  const used = settingsConflict(refusal('proposal_used', '40'), draft, 40);
  assert.deepEqual([used.retryable, used.message], [false, 'Not saved: this proposal already made a video. Your choice was 30 seconds.']);
  assert.equal(settingsConflict(Object.assign(new Error('bad'), { status: 400, data: {} }), draft, 40), null, 'other failures keep their message');
  assert.equal(refinementConflictText({ draft: { title: 'Rivers', description: 'Rain runs to the sea.' } }), 'Not applied: the proposal changed meanwhile. Your version: Rivers. Rain runs to the sea.');
  // A conflict changes no canvas card: the latest stays live with Generate.
  const msgs = [answer(p('gp-a', 1)), answer(v2)];
  assert.equal(proposalActive(v2, msgs, () => false), true);
});

// UI-15.1: /explain's Generate approves an existing job, so its enablement comes from its own adapter. It was gated on Motion's output-card
// adapter (proposalBlock), which Explain has none of, so its Generate could never be pressed.
test('each command starts by its own adapter: Motion adds its output card, Explain approves its existing job, anything else cannot start', async () => {
  const { startAdapter, settingsText, approvesJob } = await import('./generation-proposal-chat.js');
  const motion = p('gp-m', 1), explain = { proposal_id: 'gp-e', version: 1, command: 'explain', title: 'Pendulum', settings: { presentation: 'steps' }, input: { request: 'Explain a pendulum.', job: 'ej_1' }, expires_at: soon };
  const insertCard = () => {}, approveExplain = async () => 'card-1';
  assert.equal(proposalBlock(explain), null, 'Explain has no output-card adapter');
  assert.equal(approvesJob(explain), true);
  const before = ops => !!ops?.insertCard && !!proposalBlock(explain);
  assert.equal(before({ approveExplain }), false, 'the old gate left Explain\'s Generate disabled');
  assert.equal(startAdapter(explain, { approveExplain }), 'job');
  assert.equal(startAdapter(explain, { approveExplain, insertCard }), 'job');
  assert.equal(startAdapter(explain, { insertCard }), null, 'no way to approve the job: not pressable');
  assert.equal(startAdapter({ ...explain, input: { request: 'x' } }, { approveExplain }), null, 'no job bound to it');
  assert.equal(startAdapter(motion, { insertCard }), 'output');
  assert.equal(startAdapter(motion, { approveExplain }), null);
  assert.equal(startAdapter(p('gp-x', 1, { command: 'flashcards' }), { insertCard, approveExplain }), null);
  assert.equal(startAdapter(null, { insertCard }), null);
  // Explain's Generate presses once: the card's own press guard and the proposal's one-shot state do the rest
  assert.equal(settingsText('motion', { duration_seconds: 20, audio: false }), '20 seconds');
  assert.equal(settingsText('explain', { presentation: 'steps' }), 'Steps');
  assert.equal(settingsText('explain', {}), '');
  assert.equal(settingsText('generate-image', { model: 'gpt-image-2.5-flare', quality: 'high', aspect_ratio: '16:9' }), 'GPT Image 2.5 Flare, High, 16:9');
});

test('a refused save or Generate keeps the learner\'s choice and says what it was, per command', () => {
  const explain = p('gp-e', 3, { command: 'explain', settings: { presentation: 'time' } });
  const refusal = (code, id) => Object.assign(new Error('x'), { status: 409, data: { code, current: explain, current_message_id: id } });
  assert.equal(settingsConflict(refusal('proposal_stale', '40'), { presentation: 'steps' }, 40).message, 'Not saved: this proposal changed meanwhile. Latest: Over time (version 3). Yours: Steps.');
  assert.equal(settingsConflict(refusal('proposal_used', '40'), { presentation: 'steps' }, 40).message, 'Not saved: this proposal already made an explanation. Your choice was Steps.');
});

// Conversational editing: the card's Edit makes one exact revision the Chat's target, and the next turn revises that one only.
test('Edit: the target is the clicked revision with its routing fields, which commands revise in chat, and when a target is spent', () => {
  const a = p('gp-a', 2, { input: { request: '/motion rain', concept: 'Weather', org: 'w', app: 'canvas-1' } }), b = p('gp-b', 1);
  const brief = p('gp-e', 3, { command: 'explain', settings: { presentation: 'steps' }, input: { org: 'w', app: 'canvas-1', job: 'ej_1', brief_hash: 'bh-1', request: 'rain' } });
  assert.deepEqual(editTarget(a, 41, 'canvaschat-1'), { command: 'motion', proposalId: 'gp-a', version: 2, messageId: '41', threadId: 'canvaschat-1', canvas: 'canvas-1', title: a.title, proposal: a });
  assert.deepEqual([editTarget(brief, '7').jobId, editTarget(brief, '7').briefHash, editTarget(brief, '7').version], ['ej_1', 'bh-1', 3], 'an Explain brief carries its job and brief hash');
  // Which commands revise in chat: Motion where it is offered, Explain through its job's refine; Image and CAD keep the card form,
  // and so does a proposal with attached references (neither path carries them).
  const ops = { generation: () => ({ motion: {} }), refineExplain: async () => {} };
  assert.equal(editPath(a, ops), 'motion');
  assert.equal(editPath(a, { ...ops, generation: () => null }), null, 'no Motion here: no chat revision');
  assert.equal(editPath(brief, ops), 'explain');
  assert.equal(editPath(brief, { generation: ops.generation }), null);
  assert.equal(editPath(p('gp-i', 1, { command: 'generate-image' }), ops), null, 'Image: no chat revision path');
  assert.equal(editPath(p('gp-c', 1, { command: 'cad' }), ops), null, 'CAD: no chat revision path');
  assert.equal(editPath({ ...a, references: [{ id: 'r1' }] }, ops), null);
  // A target turn never runs another command or takes a file; the draft stays.
  assert.equal(editRefusal(editTarget(a, 1), { command: 'cad' }), EDIT_ONE_THING);
  assert.equal(editRefusal(editTarget(a, 1), { file: {} }), EDIT_ONE_THING);
  assert.equal(editRefusal(editTarget(a, 1), {}), null);
  assert.equal(editRefusal(null, { command: 'cad' }), null);
  // Spent: a newer revision published, generated or expired; a newer OTHER proposal (the implicit latest) never spends it.
  const target = editTarget(a, 1), msgs = [answer(a), answer(b)];
  assert.equal(currentProposal(msgs), b, 'the implicit latest is the other proposal');
  assert.equal(editSpent(target, msgs), false);
  assert.equal(editSpent(target, [...msgs, answer(p('gp-a', 3))]), true, 'its next revision was published');
  assert.equal(editSpent(target, msgs, id => id === 'gp-a'), true, 'generated');
  assert.equal(editSpent(editTarget(p('gp-x', 1, { expires_at: 10 }), 1), [answer(p('gp-x', 1, { expires_at: 10 }))]), true, 'expired');
  assert.equal(editSpent(null, msgs), false);
  // The turn names it explicitly: edit rides only with its current.
  assert.deepEqual(generationField({ offered: true, concept: 'Weather', current: a, edit: true }), { motion: { concept: 'Weather' }, current: a, edit: true });
  assert.deepEqual(generationField({ offered: true, concept: 'Weather', edit: true }), { motion: { concept: 'Weather' } });
});

test('the source pins it: an Edit target takes precedence over the implicit latest proposal, per command, and is never routed or sent to the Tutor', async () => {
  const { readFileSync } = await import('node:fs');
  const ask = readFileSync(new URL('./ask.jsx', import.meta.url), 'utf8');
  assert.ok(ask.includes("const brief = edit ? ((edit.command === 'explain' || edit.command === 'animation') && workspace?.canvasOps?.refineExplain ? edit.proposal : null)"), 'Explain and Animation (AN-03): the target brief, never the latest one');
  assert.ok(ask.includes('refineExplain(brief, message, edit ? { proposal_id: edit.proposalId, version: edit.version } : undefined)'), 'Explain: the refine names the revision');
  assert.ok(ask.includes("edit?.command === 'motion' ? edit.proposal : currentProposal(msgs, canvasOps.proposalMade), about?.concept, edit?.command === 'motion')"), 'Motion: the target revision, marked as an Edit');
  assert.ok(ask.includes("if (editTarget?.command !== 'roadmap' && editSpent(editTarget, msgs, outputOps?.proposalMade)) chat.editing.clear();"), 'a spent target never stays hidden (a roadmap target is not a generation proposal)');
});

// Owner spec 2026-10-29 section 6: a simple material brief starts through its own adapter (the existing generator with the signed
// brief), is revised in chat by its words (editPath material), and the card it made carries its id (madeFrom).
test('simple material briefs: their start adapter, their conversational Edit and the card they made', async () => {
  const { startAdapter } = await import('./generation-proposal-chat.js');
  const quiz = p('gp-q', 1, { command: 'quiz', settings: {}, input: { request: '/quiz forces', args: 'forces', changes: [] } });
  assert.equal(startAdapter(quiz, { generateMaterial: async () => ({}) }), 'material');
  assert.equal(startAdapter(quiz, { insertCard: () => {} }), null, 'no adapter here: Generate stays off');
  assert.equal(editPath(quiz, { generateMaterial: async () => ({}) }), 'material');
  assert.equal(editPath(quiz, {}), null);
  assert.equal(proposalBlock(quiz), null, 'never a Motion card');
  assert.equal(madeFrom('gp-q')({ id: 'c1', type: 'quiz', proposalId: 'gp-q' }), true);
  assert.equal(madeFrom('gp-q')({ id: 'c2', type: 'quiz', proposalId: 'gp-other' }), false);
  assert.equal(startAdapter(p('gp-c', 1, { command: 'cad' }), { generateMaterial: async () => ({}), insertCard: () => {} }), null, 'CAD keeps its own job flow');
});

// AN-05 (/animation): its plan is a job proposal like /explain's brief. Generate approves the waiting job (no card is added), Edit
// refines it through the same path, and the review card says it is a 3D animation, never an explanation.
test('an /animation plan approves its job like an /explain brief, with its own heading and no cost note', async () => {
  const { approvesJob, startAdapter, jobReviewCopy, EXPLAIN_REVIEW_HEADING } = await import('./generation-proposal-chat.js');
  const plan = { command: 'animation', proposal_id: 'gp-1', version: 1, input: { job: 'aj_1', plan_hash: 'h' } };
  assert.equal(approvesJob(plan), true);
  assert.equal(startAdapter(plan, { approveExplain: () => {} }), 'job');
  assert.equal(startAdapter(plan, {}), null, 'no approve here, no Generate');
  assert.equal(editPath(plan, { refineExplain: () => {} }), 'explain', 'Edit refines the job (LearnPage routes it to the animation job)');
  assert.equal(approvesJob({ command: 'animation', input: {} }), false, 'no job, nothing to approve');
  assert.deepEqual(jobReviewCopy(plan), { eyebrow: 'Review your scene' }, 'no figure from the server, no cost sentence');
  assert.equal(jobReviewCopy({ command: 'explain' }).eyebrow, EXPLAIN_REVIEW_HEADING);
});

// Owner decision 35 (2026-11-04): /animation's Generate line states the most a build can cost, from the server's figure, in the owner's words. Explain keeps its own cost note.
test('the /animation card says what Generate costs from the server figure, with the Edit plan cost beside it; Explain keeps its own note', async () => {
  const { jobReviewCopy, animationCostNote } = await import('./generation-proposal-chat.js');
  const plan = { command: 'animation', usage: { estimate_credits: null, max_credits: 591, reserve_credits: null }, input: { job: 'aj_1', scene: {} } };
  assert.equal(jobReviewCopy(plan).note, 'Generate: up to 591 credits; most animations use 50–100; a failed one is refunded.');
  assert.equal(jobReviewCopy({ ...plan, usage: { max_credits: 1234 } }).note, 'Generate: up to 1,234 credits; most animations use 50–100; a failed one is refunded.', 'the number comes from the server, never typed here');
  assert.equal(animationCostNote({ ...plan, input: { scene: { planCredits: 56 } } }), 'Edit plan uses up to 56 AI units to rewrite the plan. Generate: up to 591 credits; most animations use 50–100; a failed one is refunded.');
  assert.equal(animationCostNote({ ...plan, usage: {} , input: { scene: { planCredits: 56 } } }), 'Edit plan uses up to 56 AI units to rewrite the plan.', 'the plan credits alone when the server sent no maximum');
  assert.doesNotMatch(jobReviewCopy(plan).note, /\.\.\.|…|\$|dollar/);
  assert.equal(jobReviewCopy({ command: 'explain', usage: { max_credits: 591 } }).note, undefined, 'the Explain review card carries no cost note (owner 2026-11-07)');
});

test('a recoverable router failure on an ordinary turn goes on once as an answer-only turn; a refusal, a command and a decided route do not', async () => {
  const { routeChat, routeOutcome, ROUTE_FAILED } = await import('./generation-proposal-chat.js');
  const payload = { scope: { app: 'canvas-0a1b2c3d' }, message: 'why is the sky blue', mode: 'auto' };
  const reply = (status, body) => async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const down = await routeChat(async () => { throw new Error('offline'); }, payload, { requestId: 'req-0000aaaa' });
  assert.deepEqual([down.via, down.recoverable, down.code, down.requestId, down.status], ['fallback', true, 'unavailable', 'req-0000aaaa', null]);
  assert.deepEqual(routeOutcome(down, { plain: true }), { send: true, token: null, answerOnly: true, failure: { request_id: 'req-0000aaaa', status: null, code: 'unavailable' } });
  const server = await routeChat(reply(200, { route: 'answer', via: 'fallback', retryable: true, code: 'timeout', message: ROUTE_FAILED }), payload, { requestId: 'req-0000bbbb' });
  assert.deepEqual(routeOutcome(server, { plain: true }), { send: true, token: null, answerOnly: true, failure: { request_id: 'req-0000bbbb', status: 200, code: 'timeout' } });
  for (const status of [500, 502, 503, 408, 429]) assert.equal(routeOutcome(await routeChat(reply(status, { error: 'x' }), payload), { plain: true }).answerOnly, true, String(status));
  // Authorization and validation errors stay shown, with the server's own words: the turn is not sent around them.
  for (const status of [400, 401, 403, 413]) {
    const refused = routeOutcome(await routeChat(reply(status, { error: 'No access to this canvas.' }), payload), { plain: true });
    assert.deepEqual([refused.send, refused.show.kind, refused.show.message], [undefined, 'error', 'No access to this canvas.'], String(status));
  }
  // A command (typed or picked) keeps the shown failure: never a silent answer in place of a tool the learner asked for.
  assert.equal(routeOutcome(down).show.kind, 'error');
  assert.equal(routeOutcome(down, { plain: false }).send, undefined);
  // Decided routes are untouched: an answer sends, a clarification and an unsupported ask show, a proposal needs its token.
  assert.deepEqual(routeOutcome({ route: 'answer', via: 'jev' }, { plain: true }), { send: true, token: null });
  assert.equal(routeOutcome({ route: 'clarify', clarification: { question: 'Which first?', options: ['answer'] } }, { plain: true }).show.kind, 'clarify');
  assert.equal(routeOutcome({ route: 'capability:graph', flow: 'proposal', token: 'tok' }, { plain: true }).token, 'tok');
});

test('isSmallTalk: a whole-message greeting or acknowledgment only; a mixed or real request is never small talk', () => {
  for (const text of ['hi', 'Hi', 'Hello!', ' Hello! ', 'hey', 'HEY.', 'thanks', 'Thanks!!', 'thank you', 'Thank you!', '  hi  ']) assert.equal(isSmallTalk(text), true, text);
  for (const text of ['hi, make me a video', 'hello can you explain softmax', 'thanks, now a diagram', 'hey there', 'ok', 'Good morning.', 'hi hi hi', '/motion hi', 'what is hi', 'ok so why', '', 'hi' + String.fromCharCode(10) + 'make a video']) assert.equal(isSmallTalk(text), false, text);
});

test('no router-failure banner, no Answer normally and no Retry exist anywhere in the Chat', async () => {
  const { readFileSync, existsSync } = await import('node:fs');
  const read = name => readFileSync(new URL('./' + name, import.meta.url), 'utf8');
  assert.ok(!existsSync(new URL('./RouteDecision.jsx', import.meta.url)), 'the banner component is gone');
  for (const name of ['ask.jsx', 'generation-proposal-chat.js', 'ChatMessages.jsx']) {
    const source = read(name);
    for (const gone of ['Answer normally', 'data-route-answer', 'data-route-retry', 'check whether this asks', "kind: 'fallback'", 'onRetry', 'onAnswer', 'RouteDecision', 'routeShown', 'setRouteShown']) assert.ok(!source.includes(gone), name + ' has no ' + gone);
  }
  // Rendered: whichever decision the Chat can show, the markup has no such button.
  const { routeOutcome } = await import('./generation-proposal-chat.js');
  const failures = [{ route: 'answer', via: 'fallback', recoverable: true, code: 'timeout' }, { route: 'answer', via: 'fallback', recoverable: false, code: 'malformed', message: 'No access to this canvas.' }];
  assert.equal(routeOutcome(failures[0], { plain: true }).show, undefined, 'a recoverable failure on an ordinary message shows nothing');
  assert.equal(routeOutcome(failures[1], { plain: true }).show.kind, 'error');
});

test('a bare greeting makes zero route requests in Auto and Ask; a greeting followed by a request still routes; a failed router continues an ordinary turn once with no banner', async () => {
  const { routeChat, routeOutcome } = await import('./generation-proposal-chat.js');
  const sent = [];
  const fetcher = async (url, init) => { sent.push(JSON.parse(init.body)); return new Response(JSON.stringify({ route: 'answer', via: 'jev', capability: null, flow: null, token: null }), { status: 200, headers: { 'Content-Type': 'application/json' } }); };
  for (const mode of ['auto', 'ask']) {
    for (const message of ['hi', ' Hello! ', 'thanks']) {
      const decision = await routeChat(fetcher, { scope: { app: 'canvas-0a1b2c3d' }, message, mode });
      assert.deepEqual(routeOutcome(decision, { plain: true }), { send: true, token: null, answerOnly: true, failure: null }, mode + ' ' + message);
    }
  }
  assert.equal(sent.length, 0, 'zero route requests for a greeting');
  await routeChat(fetcher, { scope: { app: 'canvas-0a1b2c3d' }, message: 'hi, make me a video', mode: 'auto' });
  await routeChat(fetcher, { scope: { app: 'canvas-0a1b2c3d' }, message: 'hi', mode: 'auto' }, { capability: 'answer' });
  assert.deepEqual(sent.map(body => body.text), ['hi, make me a video', 'hi'], 'a mixed request routes; a named capability is decided by the server');
  // Timeout (server fallback), malformed body and a network failure each continue the ordinary turn once, with nothing to show.
  const timeout = async () => new Response(JSON.stringify({ route: 'answer', via: 'fallback', code: 'timeout', retryable: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  const malformed = async () => new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
  const offline = async () => { throw new Error('offline'); };
  for (const failing of [timeout, malformed, offline]) {
    const outcome = routeOutcome(await routeChat(failing, { scope: { app: 'canvas-0a1b2c3d' }, message: 'why is the sky blue', mode: 'auto' }), { plain: true });
    assert.deepEqual([outcome.send, outcome.answerOnly, outcome.show], [true, true, undefined]);
  }
});

test('a waiting plan cannot consume a bare greeting; an explicit Editing pill still revises; a canceled send does nothing after the route', async () => {
  const { readFileSync } = await import('node:fs');
  const ask = readFileSync(new URL('./ask.jsx', import.meta.url), 'utf8');
  assert.ok(ask.includes(": chat && !tocView && !regenerate && !prompted && !commandName && !file && !isSmallTalk(raw) && workspace?.canvasOps?.refineExplain ? currentProposal("), 'the implicit refinement leaves a greeting alone');
  assert.ok(ask.includes("const brief = edit ? ((edit.command === 'explain' || edit.command === 'animation') && workspace?.canvasOps?.refineExplain ? edit.proposal : null)"), 'an explicit Editing pill still sends its revision');
  const route = ask.indexOf('const outcome = routeOutcome(await routeChat('), after = ask.indexOf('if (late()) return;', route);
  assert.ok(route > 0 && after > route && after - route < 600, 'a send canceled or moved to another thread while the route was out returns before anything is sent');
});

// CHAT.01 (checklist 4.5): an abort is not a router failure, a legacy 404 is not a scoped one, and each refusal keeps its specific words.
test('an aborted route request propagates and is never recovered into a send; a scoped 404 is shown while a legacy 404 sends as today', async () => {
  const { routeChat, routeOutcome } = await import('./generation-proposal-chat.js');
  const payload = { scope: { app: 'canvas-0a1b2c3d' }, message: 'why is the sky blue', mode: 'auto' };
  const abort = Object.assign(new Error('The operation was aborted'), { name: 'AbortError' });
  await assert.rejects(routeChat(async () => { throw abort; }, payload), error => error.name === 'AbortError');
  const reply = (status, body, type = 'application/json') => async () => new Response(body === null ? 'Not found' : JSON.stringify(body), { status, headers: { 'Content-Type': type } });
  // Legacy: the route is not deployed (no JSON error body): the turn is sent as today.
  assert.equal(await routeChat(reply(404, null, 'text/plain'), payload), null);
  assert.equal(await routeChat(reply(404, {}), payload), null);
  assert.deepEqual(routeOutcome(null, { plain: true }), { send: true, token: null });
  // Scoped: a canvas that is gone answers 404 with its own words, which are shown and the turn is not sent around them.
  const scoped = routeOutcome(await routeChat(reply(404, { error: 'This canvas no longer exists.' }), payload), { plain: true });
  assert.deepEqual([scoped.send, scoped.show], [undefined, { kind: 'error', message: 'This canvas no longer exists.' }]);
  // Validation and access errors keep their words; a proposal route with no token is a tool-specific error, never a send.
  for (const [status, error] of [[400, 'Invalid chat route request'], [401, 'Sign in again.'], [403, 'No access to this canvas.'], [413, 'Request too large']]) {
    const shown = routeOutcome(await routeChat(reply(status, { error }), payload), { plain: true });
    assert.deepEqual([shown.send, shown.show.kind, shown.show.message], [undefined, 'error', error], String(status));
  }
  const noToken = routeOutcome({ route: 'capability:graph', flow: 'proposal', token: null }, { plain: true });
  assert.deepEqual([noToken.send, noToken.show.kind], [undefined, 'error']);
  // The failed request carries what the Worker log needs to find it again: the id, the status and the code (no words of the message).
  const down = await routeChat(reply(503, { error: 'x' }), payload, { requestId: 'req-0000cccc' });
  assert.deepEqual(routeOutcome(down, { plain: true }).failure, { request_id: 'req-0000cccc', status: 503, code: 'malformed' });
  const offline = await routeChat(async () => { throw new Error('offline'); }, payload, { requestId: 'req-0000dddd' });
  assert.deepEqual(routeOutcome(offline, { plain: true }).failure, { request_id: 'req-0000dddd', status: null, code: 'unavailable' });
});

test('the Worker checks the board and session before it hands the ask to apiAsk, so answer_only never runs for a denied canvas', async () => {
  const { readFileSync } = await import('node:fs');
  const worker = readFileSync(new URL('../dev-worker.js', import.meta.url), 'utf8');
  const start = worker.indexOf("['/api/learn/selection', '/api/learn/ask'].includes(path) && req.method === 'POST'");
  const authorized = worker.indexOf('await authorizedBoardApp(req, env, body.scope?.app', start), handed = worker.indexOf('return apiAsk(req, env, ctx', start);
  assert.ok(start > 0 && authorized > start && handed > authorized, 'authorizedBoardApp answers (and returns a denial) before apiAsk is called');
});

test('CHAT.02: a model-routed ordinary message is sent as is, and an answer that asks for a tool runs the existing command handler once', async () => {
  const { readFileSync } = await import('node:fs');
  const { routeOutcome } = await import('./generation-proposal-chat.js');
  assert.deepEqual(routeOutcome({ route: 'answer', via: 'model', token: null }, { plain: true }), { send: true, token: null }, 'no banner, no extra request');
  const ask = readFileSync(new URL('./ask.jsx', import.meta.url), 'utf8');
  assert.ok(ask.includes('if (d.toolRequest?.command) {'), 'answer_meta carries the validated tool request');
  assert.ok(ask.includes("slashRef.current?.intercept(('/' + typedOf(command) + ' ' + args).trim())"), 'a direct tool runs through the same command intercept as a router decision');
  assert.ok(ask.includes("command === 'generate-image' && chatThread && imageGenerationOn()) imagePlan(args)"), 'image generation keeps its plan route');
});

