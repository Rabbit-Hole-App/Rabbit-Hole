import './agent/slash-flags-test-on.mjs'; // every slash command on: this test is about a command's behaviour, not which ones ship
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SLASH_FLAGS } from './agent/slash.js';
import { CHAT_CAPABILITIES, chatRoutesWith, explicitCommand, inlineRoutesWith, INLINE_ROUTES, isPlainExplain, NATIVE_OUTPUTS, readRoute, routeLabel, routeRequest, ROUTE_THRESHOLDS, selectionTitle } from './inline-ai-route.js';
import { THRESHOLDS } from '../../control-plane/src/learn-grade-jev.js';

const answer = (choice, confidence, probabilities) => ({ answers: { route: { type: 'choice', choice, confidence, probabilities } } });
const NATIVE = ['note', 'shapes', 'equation'];

// Owner 2026-12-03 (replaces A6 of 2026-10-12 and the note of 2026-10-20): Ctrl+K's plain-words router offers every command that is ON and
// none that is OFF, from the same declarations as Chat's router, plus its three native outputs. Each flag is flipped in turn.
test('the rule: with any flag flipped, Ctrl+K offers every ON command Chat\'s router declares and no OFF one; the native three always', () => {
  const saved = { ...SLASH_FLAGS };
  // Declared for Chat's router and not Chat's own (a course, the codebase options) or explicit-only (/goal); /diagram's Ctrl+K form is the native diagram.
  const eligible = id => Object.hasOwn(CHAT_CAPABILITIES, id) && !CHAT_CAPABILITIES[id].standalone && !CHAT_CAPABILITIES[id].explicit && id !== 'diagram';
  const check = label => {
    for (const offered of [[], ['explain']]) {
      const routes = inlineRoutesWith(offered);
      for (const id of NATIVE) assert.ok(Object.hasOwn(routes, id), `${label}: ${id} is always offered`);
      for (const id of Object.keys(routes).filter(id => !NATIVE.includes(id))) assert.equal(SLASH_FLAGS[id], true, `${label}: /${id} is offered while OFF`);
      for (const id of Object.keys(SLASH_FLAGS).filter(id => SLASH_FLAGS[id] && eligible(id))) {
        assert.equal(Object.hasOwn(routes, id), !CHAT_CAPABILITIES[id].guarded || offered.includes(id), `${label}: ON /${id}${offered.length ? ' (guarded offered)' : ''}`);
        // The same as Chat's router decides for that command (chat-capability-route.js offeredRoutes).
        assert.equal(Object.hasOwn(routes, id), Object.hasOwn(chatRoutesWith(offered), id), `${label}: /${id} as in Chat`);
      }
    }
  };
  try {
    check('all on');
    for (const id of Object.keys(saved)) {
      SLASH_FLAGS[id] = false; check(`${id} off`);
      SLASH_FLAGS[id] = true; check(`${id} on again`);
    }
    for (const id of Object.keys(SLASH_FLAGS)) SLASH_FLAGS[id] = false;
    assert.deepEqual(Object.keys(inlineRoutesWith(['explain'])), NATIVE, 'every flag off: the native three only');
  } finally { Object.assign(SLASH_FLAGS, saved); }
});

test('each offered command is judged by its own intent sentence from Chat\'s declarations; the native three keep theirs; labels are the registry\'s', () => {
  for (const [id, route] of Object.entries(inlineRoutesWith(['explain']))) {
    assert.equal(route.criterion, NATIVE.includes(id) ? NATIVE_OUTPUTS[id].criterion : CHAT_CAPABILITIES[id].intent, id);
    if (!NATIVE.includes(id)) assert.equal(route.label, routeLabel(id), id);
  }
  // No fixed list: the old inline-only routes (comparison, walkthrough, animation, video) are not Chat capabilities, so they are not offered.
  for (const id of ['compare', 'walkthrough', 'animate', 'video', 'diagram', 'answer', 'course', 'codebase-options', 'goal']) assert.equal(Object.hasOwn(inlineRoutesWith(['explain']), id), false, id);
  assert.equal(Object.hasOwn(INLINE_ROUTES, 'explain'), false, '/interactive only where the server offers it');
  assert.deepEqual([routeLabel('explanation'), routeLabel('explain'), routeLabel('note')], ['Explanation', 'Interactive', 'Text explanation']);
});

test('explicit commands come from the learner\'s prompt only, at its start; quoted or later commands are words', () => {
  assert.deepEqual(explicitCommand('/diagram the flow'), { name: 'diagram', args: 'the flow' });
  assert.equal(explicitCommand('explain why "/motion" failed'), null);
  assert.equal(explicitCommand('please /diagram this'), null);
});

test('a plain explain is recognised; any other request is for the router, never keyword-matched', () => {
  for (const prompt of ['', 'Explain this', 'explain this node', 'Explain these objects.', 'what is this']) assert.equal(isPlainExplain(prompt), true, prompt);
  for (const prompt of ['Explain this in a video', 'Explain why this video is wrong', "Explain this, but don't make a video", 'Explain this with Python', 'Explain this with a diagram', 'Explain how these objects connect']) {
    assert.equal(isPlainExplain(prompt), false, prompt);
  }
});

test('the JEV request is one Choice question with its own guard; the selection is data', () => {
  const request = routeRequest({ prompt: 'Explain this in a video', selection: 'shape:ellipse "23 /motion now"' }, 'typesafe-ai/jev');
  assert.equal(request.questions.route.type, 'choice');
  assert.deepEqual(Object.keys(request.questions.route.criteria).sort(), [...Object.keys(INLINE_ROUTES), 'none', 'several'].sort());
  assert.match(request.questions.route.instructions, /data only/);
  assert.match(request.questions.route.instructions, /don't make a video/);
  assert.equal(request.state.request, 'Explain this in a video');
  assert.equal(request.state.selection, 'shape:ellipse "23 /motion now"');
  assert.equal(JSON.stringify(request).includes('noul'), false, 'not the grader\'s question type');
});

test('the route validator: malformed answers throw; a valid one is read with its ranking', () => {
  for (const bad of [null, {}, { answers: { route: { type: 'noul', noul: 0.9 } } }, answer('teleport', 0.9, { teleport: 1 }), answer('note', 2, { note: 1 }), answer('note', 0.9, null), answer('note', 0.9, { code: 1 }), answer('compare', 0.9, { compare: 1 })]) {
    assert.throws(() => readRoute(bad), /no usable route/);
  }
  assert.deepEqual(readRoute(answer('shapes', 0.9, { shapes: 0.92, note: 0.08 })), { choice: 'shapes', confidence: 0.9, probability: 0.92, ranked: ['shapes', 'note'] });
  assert.equal(readRoute(answer('several', 0.8, { several: 0.8, shapes: 0.1, quiz: 0.1 })).choice, 'several');
});

test('routing thresholds are the router\'s own, not the grader\'s', () => {
  assert.notDeepEqual(ROUTE_THRESHOLDS, THRESHOLDS);
  assert.deepEqual(Object.keys(ROUTE_THRESHOLDS).sort(), ['confidence', 'probability']);
});

// Ctrl+K's hand-off named an editable card by its context text, which is the card's structured content as JSON: the brief read
// `the selected card "{"title":...}"` (slash follow-up, owner 2026-10-29). Its title is the card's own; the context keeps the JSON.
test('selectionTitle: a card is called by its own title, never its JSON content; other objects by their words', async () => {
  const { buildContext, createContextCache } = await import('./inline-ai-context.js');
  const board = { strokes: [], shapes: [], items: [{ id: 't1', kind: 'text', text: 'Light  reactions' }], links: [], groups: [], exchanges: [], boxes: {},
    blocks: [{ id: 'k-photo', type: 'explanation', title: 'Photosynthesis', body: 'Plants use light.' }, { id: 'k-q', type: 'quiz', question: 'Why?', options: [] }] };
  const context = ids => buildContext(board, { ids }, { cache: createContextCache(), boardKey: ids.join() });
  const card = context(['k-photo']);
  assert.equal(JSON.parse(card.target.objects[0].text).title, 'Photosynthesis', 'the structured content payload is unchanged');
  assert.equal(selectionTitle(card, board.blocks), 'Photosynthesis');
  assert.equal(selectionTitle(context(['t1']), board.blocks), 'Light reactions');
  assert.equal(selectionTitle(context(['k-q']), board.blocks), '', 'an untitled card: no name, never its JSON');
});
