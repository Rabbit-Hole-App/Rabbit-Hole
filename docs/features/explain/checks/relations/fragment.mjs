// usage: RELATIONS_FORM=... RELATIONS_SCOPE=narrowed node fragment.mjs <treeRoot> : the `relations` property as the Gemini schema of a planned bar-chart card carries it, and the property count of the branch with and without it
const [root] = process.argv.slice(2);
const imp = p => import('file:///' + root + '/packages/' + p);
const { prepareArtifactAuthorRequest } = await imp('control-plane/src/learn-artifact.js');
const { stepRequest, schemaProperties } = await imp('control-plane/src/explanation-fast-chain.js');
const env = { SMALL_ENV: 'test', EXPLANATION_MODEL_PROFILE: 'google-low', GEMINI_API_KEY: 'x', FIREWORKS_API_KEY: 'x', EXPLANATION_INTERACTIONS: 'true' };
const plan = kinds => ({ planner: 'jev', visuals: [{ type: 'diagram', kind: kinds[0] }], kind: kinds[0], fixed: true, depthTreatment: 'mechanism', flags: {}, confidence: { kind: 0.9 }, probabilities: { kind: null } });
const log = console.log; console.log = () => {};
const s = stepRequest({ provider: 'google', model: 'g' }, 'low', prepareArtifactAuthorRequest(env, { command: 'explanation', args: 'zzz', depth: 'standard', planned: true, plan: plan(['bar-chart']) }).body).response_format.json_schema.schema;
console.log = log;
const v = s.properties.visuals.items, sp = (v.oneOf ?? v.anyOf).find(x => x.properties.spec).properties.spec, u = sp.properties.diagram, b = (u.oneOf ?? u.anyOf)[0];
const rel = b.properties.relations;
console.log('total', schemaProperties(s), 'branch', b.properties.kind.const, schemaProperties(b), 'relations key + its inner properties =', rel ? 1 + schemaProperties(rel) : 0);
console.log(JSON.stringify(rel));
