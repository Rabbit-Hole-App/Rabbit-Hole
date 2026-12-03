// usage: node hashes.mjs <treeRoot> <out.json> : sha1/10 of the Gemini schema and Fireworks request schema per library reference (prompt 0, standard, no plan) and per planned kind / pair
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
const [root, out] = process.argv.slice(2);
const imp = p => import('file:///' + root + '/packages/' + p);
const w = await imp('web/src/tutor-diagrams/reference-library.js');
const { prepareArtifactAuthorRequest } = await imp('control-plane/src/learn-artifact.js');
const { stepRequest } = await imp('control-plane/src/explanation-fast-chain.js');
const env = { SMALL_ENV: 'test', EXPLANATION_MODEL_PROFILE: 'google-low', GEMINI_API_KEY: 'x', FIREWORKS_API_KEY: 'x', EXPLANATION_INTERACTIONS: 'true' };
const h = x => createHash('sha1').update(JSON.stringify(x)).digest('hex').slice(0, 10);
const log = console.log; console.log = () => {}; console.warn = () => {};
const res = {};
for (const r of w.diagramReferences) {
  const body = prepareArtifactAuthorRequest(env, { command: 'explanation', args: r.prompts[0], depth: 'standard' }).body;
  res[r.id] = { gemini: h(stepRequest({ provider: 'google', model: 'g' }, 'low', body).response_format.json_schema.schema), fireworks: h(stepRequest({ provider: 'fireworks', model: 'f' }, 'low', body).response_format.json_schema.schema) };
}
console.log = log;
writeFileSync(out, JSON.stringify(res));
