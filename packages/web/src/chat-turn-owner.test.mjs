// One submitted / line is exactly one user turn (bug lane 3aba249a, owner 2026-10-26: one /motion showed two identical user
// bubbles). Two paths can record a line's user message: the Chat itself (ask.jsx recordCommand, for a line runLearnCommand runs) and
// the chat route (send -> begin, for a line runLearnCommand answers with { prompt }). answersInChat says which one owns the line.
// This holds it to runLearnCommand for EVERY Learn command in the builds that offer them (Motion on, image generation offered), which
// the older agreement test in chat-output-refs.test.mjs does not (it runs the default build, where /motion and /image are not listed).
import './agent/slash-flags-test-on.mjs'; // every slash command on: this test is about a command's behaviour, not which ones ship
import test from 'node:test';
import assert from 'node:assert/strict';
import { answersInChat, EXAMPLES, runLearnCommand } from './learn-slash.js';
import { commandsFor, setImageGeneration, setWhiteboardVideo } from './agent/slash.js';
import { reviewRequired } from './proposal-capabilities.js';

// briefs: a Chat canvas (simple material commands prepare a brief, material-brief.js).
const canvas = { briefs: true, startCad: async () => ({}), insertNotebook: () => 'n', insertBlock: () => 'b', insertPaper: () => 'p', reserve: () => 'slot:1', release: () => {}, dive: () => ({ notice: null }), openSources: () => ({}) };
const post = async () => ({ result: 'artifact', primitive: 'explanation', block: { type: 'explanation', title: 't', body: 'b' } });
const run = line => runLearnCommand(line, { app: 'demo', canvas, post, openSearch: () => ({ added: false }), motionDev: true }).catch(() => ({}));
// User messages one submission makes: the Chat records the line unless the chat route owns it; the chat route records a { prompt }.
const turns = async line => (answersInChat(line, { motionDev: true }) ? 0 : 1) + ((await run(line)).prompt ? 1 : 0);

test('every Learn command line makes exactly one user turn, with Motion on and image generation and /whiteboard offered', async () => {
  setImageGeneration(true);
  setWhiteboardVideo(true);
  try {
    for (const command of commandsFor('learn', { motionDev: true, imageGeneration: true, whiteboard: true })) {
      for (const line of [EXAMPLES[command.name] || `/${command.name} something`, `/${command.name} 15s explain photosynthesis, 16:9`, `/${command.name}`]) {
        assert.equal(await turns(line), 1, `${line} must be one user turn`);
      }
    }
  } finally { setImageGeneration(false); setWhiteboardVideo(false); }
});

// Owner 2026-12-03: /motion makes its explainer video card directly (no approval card), so the Chat records the line itself.
test('the owner line /motion 15s explain photosynthesis, 16:9 is one turn, recorded by the Chat; no chat route turn', async () => {
  const line = '/motion 15s explain photosynthesis, 16:9';
  assert.equal((await run(line)).prompt, undefined);
  assert.equal(answersInChat(line, { motionDev: true }), false, 'the Chat records it');
  assert.equal(await turns(line), 1);
});

test('a proposal capability with no words is still one turn: the Chat records it and the command asks for the words', async () => {
  const out = await run('/motion');
  assert.equal(out.prompt, undefined);
  assert.equal(out.keep, '/motion ');
  assert.equal(answersInChat('/motion', { motionDev: true }), false);
});

test('the classification reads the capability declaration, not a list of its own', () => {
  assert.equal(reviewRequired('motion'), true);
  // /motion keeps its declaration (saved proposal cards still generate) but makes new cards directly (owner 2026-12-03): the Chat records it.
  assert.equal(answersInChat('/motion words', { motionDev: true }), false);
  for (const command of commandsFor('learn', { motionDev: true }).filter(entry => reviewRequired(entry.name) && entry.name !== 'motion')) {
    assert.equal(answersInChat(`/${command.name} words`, { motionDev: true }), true, command.name);
  }
});

test('where image generation is off /image is not a command and is recorded as the line the Chat saw', async () => {
  setImageGeneration(false);
  assert.equal(answersInChat('/image a watercolor mountain landscape', { motionDev: true }), false);
  assert.equal((await run('/image a watercolor mountain landscape')).prompt, undefined);
});
