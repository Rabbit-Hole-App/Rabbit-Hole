import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildInputs, trimBlueprint } from '../src/agents/interactive-blueprint/build/index.js';
import { schemaProblems } from '../src/interact-model-adapters.js';
import BUILD_SCHEMA from '../src/agents/interactive-blueprint/build/interactive-build-schema.schema.json' with { type: 'json' };

// The Build call's inputs (brief 48) from a saved card. The response schema lives beside the Build prompt (moved from docs/ on 2026-12-02 so the
// bundle reaches no docs file, scripts/ci/check-map.test.mjs); the saved build-schema of that card still matches it.
const run = new URL('../../../docs/features/interact/benchmarks/build-mvp3/run-1/', import.meta.url);
const blueprint = JSON.parse(readFileSync(new URL('blueprint.json', run), 'utf8')), saved = JSON.parse(readFileSync(new URL('build-schema.json', run), 'utf8'));

test('the Build inputs of a saved card: the system text names the build-schema, the user message carries the trimmed blueprint and the measurements', async () => {
  const inputs = await buildInputs(blueprint);
  assert.match(inputs.system, /interactive-build-schema/);
  assert.ok(inputs.system.length > 1000);
  const [lesson, measured] = inputs.user.replace('The lesson:\n', '').split('\n\nThe measurements:\n');
  assert.deepEqual(JSON.parse(lesson), JSON.parse(JSON.stringify(trimBlueprint(blueprint))));
  assert.deepEqual(JSON.parse(measured), JSON.parse(JSON.stringify(inputs.measurements)));
  assert.equal('code' in JSON.parse(lesson).math, false, 'the function is not sent to Build');
});

test("the saved card's build-schema matches the response schema at its new place", () => {
  assert.deepEqual(schemaProblems(BUILD_SCHEMA, saved), []);
});
