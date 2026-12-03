// CK-6 (owner 2026-11-14): Ctrl+K /explain makes its card on the canvas and opens no Chat pane. The line used to go through Chat's
// handoff (LearnPage inlineAi.handoff), which calls panels.openChat() and needs Chat's send loop; /explain with words goes to the page's
// config.explain instead. Owner 2026-12-03 ("/explain means the written card everywhere"): config.explain runs the WRITTEN card
// (learnSlash.run, POST /api/learn/artifact command=explanation), never the interactive job (startExplain); a run that ends without a
// card shows its own notice in Chat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deliverLine } from './inline-ai-command.js';
import { runLearnCommand } from './learn-slash.js';
import { heldPassageTarget } from './source-refs.js';
import { withSlotSink } from './chat-output-refs.js';
import { typedOf } from './agent/slash.js';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
// LearnPage's inlineAi.explain, as written (it is plain JavaScript inside the component).
const explainSource = () => { const page = read('./LearnPage.jsx'), at = page.indexOf('    explain: (words, about = {}) =>'); return at > 0 ? page.slice(at + 13, page.indexOf('\n    }),', at) + 7) : ''; };

// Ctrl+K on a page: the page's own inlineAi.explain (its source), with learnSlash.run as LearnPage builds it (its target and slot are pinned
// below) over the real runLearnCommand, a canvas and Chat that record what they are asked, and a server answer the test gives with done().
const passageRef = { current: null };
const ctrlK = () => {
  const did = [], posts = [], runs = [];
  let answer;
  const reply = new Promise(resolve => { answer = resolve; });
  const canvas = {
    startExplain: () => { did.push(['startExplain']); return { blockId: 'job-card' }; },
    reserve: slot => { did.push(['reserve', slot]); return 'slot:1'; },
    release: id => did.push(['release', id]),
    insertBlock: (block, options) => { did.push(['block', block.type, options]); return 'card-1'; },
    linkPassage: () => {},
  };
  const post = (path, body) => { posts.push([path, body]); return reply.then(out => { if (out instanceof Error) throw out; return out; }); };
  const learnSlash = { run: (text, _target, turn = null, handoff = null) => {
    const ran = runLearnCommand(text, { app: 'demo', target: heldPassageTarget(handoff.target, text, passageRef), canvas: withSlotSink(canvas, turn?.onSlot), post, openSearch: () => {} });
    runs.push(ran);
    return ran;
  } };
  const chatWorkspace = { current: { panels: { openChat: () => did.push(['openChat']) }, ask: turn => { did.push(['ask', turn]); return Promise.resolve(true); } } };
  const explain = new Function('learnSlash', 'chatWorkspace', `return (${explainSource()});`)(learnSlash, chatWorkspace);
  // The server answers; then every run and what follows it settles.
  const done = out => { answer(out); return Promise.all(runs.map(run => run.catch(() => {}))).then(() => new Promise(resolve => setImmediate(resolve))); };
  return { did, posts, done, config: { explain, handoff: async () => { did.push(['handoff']); return true; } } };
};
const card = block => ({ result: 'artifact', primitive: 'explanation', block });

test('CK-6 deliverLine: /explain with words goes to config.explain and never touches Chat (no pane opens)', async () => {
  const calls = [];
  const config = { explain: async (words, about) => { calls.push(['explain', words, about]); return true; }, handoff: async () => { calls.push(['handoff']); return true; } };
  assert.equal(await deliverLine(config, '/explain what is gini impurity', { selection: { id: 'c' } }), true);
  assert.deepEqual(calls, [['explain', 'what is gini impurity', { selection: { id: 'c' } }]]);
});

test('CK-6 deliverLine: other commands, a bare /explain and a config.explain that answers falsy use Chat as before', async () => {
  const calls = [];
  const config = { explain: async () => null, handoff: async line => { calls.push(line); return true; } };
  assert.equal(await deliverLine(config, '/explain words', {}), true);
  assert.equal(await deliverLine({ ...config, explain: async () => { throw Error('not called'); } }, '/motion words', {}), true);
  assert.equal(await deliverLine({ ...config, explain: async () => { throw Error('not called'); } }, '/explain', {}), true);
  assert.deepEqual(calls, ['/explain words', '/motion words', '/explain']);
  assert.equal(await deliverLine({}, '/explain words', {}), false, 'no Chat and no explain: not taken');
});

test('CK-6 the editor sends every explain line through deliverLine, and the page supplies config.explain without startExplain', () => {
  const editor = read('./InlineAiEditor.jsx');
  assert.equal((editor.match(/config\.handoff\(/g) || []).length, 0, 'no direct hand-off call: deliverLine is the one door');
  assert.equal((editor.match(/await deliver\(/g) || []).length, 2, 'Explain selection, typed command');
  const block = explainSource();
  assert.ok(block, 'inlineAi.explain exists');
  assert.ok(block.includes('learnSlash.run(line, null, { onSlot: slot => slot && taken(true) }, { about, target: about.selection ?? null })') && block.includes('const line = `/explain ${words}`'), 'it runs the written /explain line, as Chat does');
  assert.ok(!block.includes('startExplain'), 'never the interactive job (owner 2026-12-03)');
  // learnSlash.run, which ctrlK() stands in for: a handoff's target goes through heldPassageTarget, and its slot through withSlotSink.
  const page = read('./LearnPage.jsx');
  assert.ok(page.includes('target: section ? null : handoff ? heldPassageTarget(handoff.target, text, passageRef) : askTarget,'));
  assert.ok(page.includes('}, turn?.onSlot), sink),'));
});

test('CK-6 the line Explain selection sends is the written /explain (registry name explanation), not /interactive, and deliverLine takes it', async () => {
  assert.equal(typedOf('explanation'), 'explain');
  assert.equal(typedOf('explain'), 'interactive', 'the registry name "explain" is /interactive: the editor must use "explanation"');
  assert.ok(!/deliver\(`\/\$\{typedOf\('explain'\)\}/.test(read('./InlineAiEditor.jsx')));
  let taken = null;
  await deliverLine({ explain: async words => (taken = words) }, `/${typedOf('explanation')} the loss`, {});
  assert.equal(taken, 'the loss');
});

// Owner 2026-12-03: Ctrl+K's typed "/explain <words>", Explain selection over highlighted words, and the bulb's passage all end at
// POST /api/learn/artifact with command=explanation and never call startExplain.
test('Ctrl+K /explain <words> and the highlighted-words line make the written card: POST /api/learn/artifact command=explanation, never startExplain; Ctrl+K closes on the skeleton, before the card', async () => {
  // Explain selection over highlighted words of a card (InlineAiEditor highlightSelection): beside that card, level with the line.
  const highlighted = ctrlK();
  const selection = { id: 'notes', kind: 'card', title: 'Notes', text: 'Notes\nThe loss is the mean squared error.', beside: true, alignY: 40 };
  assert.equal(await deliverLine(highlighted.config, `/${typedOf('explanation')} the loss`, { selection }), true, 'taken');
  assert.deepEqual(highlighted.did, [['reserve', { label: 'Creating /explain', card: 'explanation', beside: 'notes', besideDy: 40 }]], 'Ctrl+K answered with the skeleton beside the card, the card not yet made');
  assert.deepEqual(highlighted.posts.map(([path, body]) => [path, body.command, body.args, body.selection]), [['/api/learn/artifact', 'explanation', 'the loss', { kind: 'card', id: 'notes', title: 'Notes' }]]);
  await highlighted.done(card({ type: 'explanation', title: 'Loss', body: 'b' }));
  assert.deepEqual(highlighted.did.slice(1), [['block', 'explanation', { into: 'slot:1', fit: true, parent: { id: 'notes', dy: 40 }, link: false }]], 'the card fills the slot, joined to its source; Chat is not opened');

  // Ctrl+K's typed "/explain <words>" about a selected card: the same written command, following that card.
  const typed = ctrlK();
  assert.equal(await deliverLine(typed.config, '/explain why gini impurity', { selection: { id: 'c1', kind: 'text', title: 'T', text: 'words' }, concept: 'T' }), true);
  assert.deepEqual(typed.did, [['reserve', { label: 'Creating /explain', card: 'explanation', follow: true }]]);
  assert.deepEqual(typed.posts.map(([path, body]) => [path, body.command, body.args]), [['/api/learn/artifact', 'explanation', 'why gini impurity']]);
  await typed.done(card({ type: 'explanation', title: 'Gini', body: 'b' }));

  // The bulb's passage (no selection): the minted ref and its words ride the one line that follows (heldPassageTarget).
  passageRef.current = { sourceRef: 'sref_1', text: 'The loss is the mean squared error.', at: Date.now() };
  const bulb = ctrlK();
  assert.equal(await deliverLine(bulb.config, '/explain The loss is the mean squared error.', { selection: null }), true);
  assert.deepEqual(bulb.posts.map(([path, body]) => [path, body.command, body.sourceRefId, body.context]), [['/api/learn/artifact', 'explanation', 'sref_1', 'The loss is the mean squared error.']]);
  assert.equal(passageRef.current, null, 'the held passage is used once');
  await bulb.done(card({ type: 'explanation', title: 'Loss', body: 'b' }));

  for (const run of [highlighted, typed, bulb]) {
    assert.ok(!run.did.some(([name]) => ['startExplain', 'handoff', 'release', 'openChat', 'ask'].includes(name)), 'never the interactive job; a card never opens Chat');
  }
});

// A Ctrl+K /explain that ends in anything but a card opens Chat and hands it the run's own ending (handoff.outcome); Chat shows that notice
// as for a line run there (LearnSlash exec), recording no turn. ask.jsx and LearnSlash.jsx cannot run under node: their wiring is pinned by source.
test('a Ctrl+K /explain that ends without a card opens Chat with that same ending, and no second run', async () => {
  const asked = ctrlK();
  const selection = { id: 'notes', kind: 'card', title: 'Notes', text: 'Notes', beside: true, alignY: 40 };
  assert.equal(await deliverLine(asked.config, '/explain the loss', { selection }), true, 'Ctrl+K closed on the skeleton');
  await asked.done({ result: 'clarification', question: 'Which loss do you mean?' });
  const chat = asked.did.filter(([name]) => name === 'openChat' || name === 'ask');
  assert.deepEqual(chat.map(([name]) => name), ['openChat', 'ask']);
  const turn = chat[1][1];
  assert.deepEqual([turn.line, turn.about], ['/explain the loss', { selection }]);
  assert.deepEqual(await turn.outcome, { notice: { tone: 'question', text: 'Which loss do you mean?' }, keep: '/explain ' }, 'the notice the run made');
  assert.ok(asked.did.some(([name, id]) => name === 'release' && id === 'slot:1'), 'the skeleton is given up');
  assert.equal(asked.posts.length, 1, 'one request');

  const failed = ctrlK();
  assert.equal(await deliverLine(failed.config, '/explain the loss', { selection: null }), true);
  await failed.done(Error('Network down'));
  await assert.rejects(failed.did.find(([name]) => name === 'ask')[1].outcome, /Network down/, 'a run that threw reaches Chat as thrown');

  const ask = read('./ask.jsx'), picker = read('./LearnSlash.jsx');
  assert.ok(ask.includes('line, onAdmitted, outcome } = {}) => {') && ask.includes('return slashRef.current.handoff(line, { about: about ?? null, target: about?.selection ?? null, onAdmitted, outcome });'));
  assert.ok(picker.includes(': handoff?.outcome ? null : onRun?.(raw, handoff) || null;'), 'no Chat turn is recorded for it');
  assert.ok(picker.includes('try { out = await (handoff?.outcome || run(raw, target, turn, handoff, section)); }') && picker.includes("catch (error) { out = { notice: { tone: 'error', text: error.message } }; }"), 'its ending is shown, worded as for a typed line; the line never runs again');
});
