// usage: node population.mjs <treeRoot> <out.json>
// The Gemini answer-schema property counts (the repository's own schemaProperties over stepRequest's Gemini schema) for:
//   library   every library reference, prompt 0, standard depth, no plan, no seed (the BOX-1 / release-169 hashes.mjs population; "library max 350")
//   planned   every library reference with a plan of its own kind (as explanation-calculation-context.test.js prepares it)
//   kinds     every kind alone, planned (explanation-gemini-plan-bundles.test.js), and every pair of kinds, planned
//   steered   the ten STEERED requests of explanation-gemini-illustration-bundles.test.js
import { writeFileSync } from 'node:fs';
const [root, out] = process.argv.slice(2);
const imp = p => import('file:///' + root + '/packages/' + p);
const w = await imp('web/src/tutor-diagrams/reference-library.js');
const { prepareArtifactAuthorRequest } = await imp('control-plane/src/learn-artifact.js');
const { stepRequest, schemaProperties, GEMINI_PROPERTY_LIMIT } = await imp('control-plane/src/explanation-fast-chain.js');
const { CORE_KINDS, QUANT_KINDS, NEW_KINDS } = await imp('control-plane/src/explanation-references.js');
const { planFromAnswers } = await imp('control-plane/src/explanation-planner.js');
const env = { SMALL_ENV: 'test', EXPLANATION_MODEL_PROFILE: 'google-low', GEMINI_API_KEY: 'x', FIREWORKS_API_KEY: 'x', EXPLANATION_INTERACTIONS: 'true' };
const ALL = [...CORE_KINDS, ...QUANT_KINDS, ...NEW_KINDS, 'tensor', 'token-links', 'block-stack'];
const planKinds = kinds => ({ planner: 'jev', visuals: [{ type: 'diagram', ...(kinds.length === 1 ? { kind: kinds[0] } : { choose: kinds }) }], kind: kinds[0], fixed: kinds.length === 1, depthTreatment: 'mechanism', flags: {}, confidence: { kind: 0.9 }, probabilities: { kind: null } });
const planOne = kind => ({ ...planFromAnswers({ visualType: { choice: 'diagram', confidence: 0.95, probabilities: { diagram: 0.95 } }, kind: { choice: kind, confidence: 0.9, probabilities: { [kind]: 0.9 } },
  depthTreatment: { choice: 'mechanism', confidence: 0.8, probabilities: {} }, needsPlot: { noul: 0.05 }, isPhysical: { noul: 0.02 }, needsWorkedExample: { noul: 0.1 } }), ms: 100 });
const gemini = body => stepRequest({ provider: 'google', model: 'g' }, 'low', body).response_format.json_schema.schema;
const count = (args, extra = {}) => schemaProperties(gemini(prepareArtifactAuthorRequest(env, { command: 'explanation', args, depth: 'standard', ...extra }).body));
const log = console.log; console.log = () => {}; console.warn = () => {};
const res = { limit: GEMINI_PROPERTY_LIMIT, library: {}, planned: {}, kinds: {}, pairs: {}, steered: {} };
for (const r of w.diagramReferences) {
  res.library[r.id] = count(r.prompts[0]);
  try { res.planned[r.id] = count(r.prompts[0], { planned: true, plan: planOne(r.spec.diagram.kind) }); } catch (e) { res.planned[r.id] = `error ${e.message.slice(0, 80)}`; }
}
for (const k of ALL) res.kinds[k] = count('zzz', { planned: true, plan: planKinds([k]) });
for (let i = 0; i < ALL.length; i++) for (let j = i + 1; j < ALL.length; j++) res.pairs[`${ALL[i]}+${ALL[j]}`] = count('zzz', { planned: true, plan: planKinds([ALL[i], ALL[j]]) });
const STEERED = [['what is a vector embedding?', 'tensor'], ['which words does a model focus on?', 'token-links'], ['how is a neural network layer arranged?', 'block-stack'],
  ['How does a transformer get query, key and value vectors from one token?'], ['When the word sat attends to the sentence the cat sat on the mat, which words matter most?'],
  ['What is inside one transformer encoder layer and why is it repeated?'], ['What happens inside one Llama-style decoder block?'], ['How does a dense decoder block differ from one with mixture-of-experts feed-forward layers?'],
  ['How does a mixture-of-experts router choose the top two experts for one token?'], ['How is the Gemma 3 27B decoder arranged and what is inside its feed-forward block?']];
for (const [args, kind] of STEERED) res.steered[args] = count(args, kind ? { planned: true, plan: planOne(kind) } : {});
console.log = log;
const top = (o, n = 6) => Object.entries(o).filter(([, v]) => typeof v === 'number').sort((a, b) => b[1] - a[1]).slice(0, n);
const hist = o => Object.values(o).filter(v => typeof v === 'number').reduce((h, v) => ((h[v] = (h[v] ?? 0) + 1), h), {});
writeFileSync(out, JSON.stringify(res));
for (const key of ['library', 'planned', 'kinds', 'pairs', 'steered']) {
  const vals = Object.values(res[key]).filter(v => typeof v === 'number');
  console.log(key, 'n', Object.keys(res[key]).length, 'max', Math.max(...vals), 'over', vals.filter(v => v > GEMINI_PROPERTY_LIMIT).length, 'top', JSON.stringify(top(res[key], 6)));
}
console.log('library distinct counts', JSON.stringify(hist(res.library)));
