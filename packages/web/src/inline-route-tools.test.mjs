import test from 'node:test';
import assert from 'node:assert/strict';
import { CAPABILITIES, MADE_HERE, inlineRouteTool } from './inline-ai-decide.js';
import { INLINE_TOOLS } from './inline-tool-capabilities.js';
import { inlineProvenance } from './inline-ai-apply.js';

// Owner 2026-12-03: what Ctrl+K adds to the canvas itself (its native three and the cards its own handler makes) names the learning-artifact
// tool in its provenance, as before; a media card names none; comparison left Ctrl+K's router, so no new result names compare_selection.
test('Explain routes resolve registered tools without changing route choice', () => {
  for (const route of [...Object.keys(CAPABILITIES), ...MADE_HERE]) {
    const tool = inlineRouteTool(route);
    if (tool) assert.ok(INLINE_TOOLS[tool], route);
  }
  assert.deepEqual(['note', 'shapes', 'equation', 'explanation', 'code', 'graph', 'flashcards'].map(inlineRouteTool), Array(7).fill('create_learning_artifact'));
  assert.deepEqual(['image', '3d', 'quiz', 'youtube', 'explain', 'compare'].map(inlineRouteTool), Array(6).fill(null));
  assert.equal(inlineRouteTool('edit'), null);
  assert.equal(inlineRouteTool('run_code'), null);
  assert.equal(inlineRouteTool('unknown'), null);
  assert.equal(inlineRouteTool('cad'), null, 'CAD scope is not expanded');
});

test('saved provenance derives its tool from the route and preserves range', () => {
  const frozen = { ids: ['code'], range: { id: 'code', from: 1, to: 5 } };
  const record = inlineProvenance({ requestId: 'r', route: 'code', frozen });
  assert.deepEqual(JSON.parse(JSON.stringify(record)), { requestId: 'r', mode: 'explain', route: 'code', sources: ['code'], tool: 'create_learning_artifact', range: frozen.range });
  assert.equal(inlineProvenance({ requestId: 'r', mode: 'edit', route: 'code', frozen }).tool, undefined);
});
