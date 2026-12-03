// Release 173 request guard (no provider call): for every prompt of every reference of the diagram library (the population of same-json task-2a guards.mjs),
// in two forms (no plan, balanced; planned with the reference's own kind and request seed bench-1-1, balanced), build the production profile's step requests
// (google-low: Gemini, then Fireworks) with the base tree's code and the branch tree's code, exactly as stepCall builds them (stepRequest, the profile's effort,
// stream true: production sets no EXPLANATION_STREAM). Required: every Gemini request byte-identical; every Fireworks request identical once `model` is deleted
// from both parsed bodies; the Fireworks model exactly the expected id on each side.
// r175 copy of guards-173.mjs: only the expected Fireworks model ids are arguments (r175 re-cut on main f5d497ee5). When both ids are the same, every Fireworks request
// must also be byte-identical (counted as "Fireworks byte-identical").
// usage: node guards-pair.mjs <baseRoot> <branchRoot> <baseFireworksModel> <branchFireworksModel> [out.json]
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const [baseRoot, branchRoot, baseModel, branchModel, out = 'guards.json'] = process.argv.slice(2);
const FW = 'accounts/fireworks/models/';
const EXPECTED = { base: FW + baseModel, branch: FW + branchModel };
const SAME_MODEL = EXPECTED.base === EXPECTED.branch;
const log = console.log;
const load = async root => {
  const imp = p => import('file:///' + root + '/packages/' + p);
  const [lib, art, pl, fc, models] = await Promise.all([imp('web/src/tutor-diagrams/reference-library.js'), imp('control-plane/src/learn-artifact.js'), imp('control-plane/src/explanation-planner.js'), imp('control-plane/src/explanation-fast-chain.js'), imp('control-plane/src/explanation-models.js')]);
  return { refs: lib.diagramReferences, art, pl, fc, models };
};
const T = { base: await load(baseRoot), branch: await load(branchRoot) };
// the same env and planner answers as guards.mjs
const env = { SMALL_ENV: 'test', EXPLANATION_MODEL_PROFILE: 'google-low', EXPLANATION_PLANNER: 'jev', GEMINI_API_KEY: 'x', FIREWORKS_API_KEY: 'x', TYPESAFE_API_KEY: 'x', EXPLANATION_INTERACTIONS: 'true' };
const answers = kind => ({ visualType: { choice: 'diagram', confidence: 0.95 }, kind: { choice: kind, confidence: 0.9, probabilities: { [kind]: 0.9, flow: 0.05 } }, depthTreatment: { choice: 'mechanism' }, isPhysical: { noul: 0.05 } });
assert.equal(JSON.stringify(T.base.refs.map(r => [r.id, r.prompts])), JSON.stringify(T.branch.refs.map(r => [r.id, r.prompts])), 'the same library on both sides');

// { form: { gemini: wire string | { refused }, fireworks: ... , steps } } for one prompt on one side
const requestsOf = (arm, ref, prompt) => {
  const { art, pl, fc, models } = T[arm], res = {};
  console.log = () => {};
  try {
    const kind = ref.spec.diagram.kind === 'panels' ? 'comparison' : ref.spec.diagram.kind;
    const plain = { command: 'explanation', args: prompt, depth: 'balanced' };
    const planned = art.planWithReferenceKind({ command: 'explanation', args: prompt, selection: null, context: null, depth: 'balanced', requestSeed: 'bench-1-1', plan: pl.planFromAnswers(answers(kind), 'balanced') });
    for (const [form, input] of [['plain', plain], ['planned', planned]]) {
      const prepared = art.prepareArtifactAuthorRequest(env, input);
      if (!prepared.body) { res[form] = { prepareRefused: prepared.result ?? 'no body' }; continue; }
      const author = prepared.profile.roles.author, steps = models.chainSteps(author);
      res[form] = { steps: steps.map(s => s.provider).join('>') };
      for (const step of steps) {
        const name = step.provider === 'google' ? 'gemini' : step.provider;
        try { res[form][name] = JSON.stringify(fc.stepRequest(step, author.settings.reasoning_effort, prepared.body, true)); } catch (error) { res[form][name] = { refused: error.code ?? String(error.message).slice(0, 60) }; }
      }
    }
  } finally { console.log = log; }
  return res;
};
const withoutModel = wire => { const o = JSON.parse(wire); delete o.model; return JSON.stringify(o); };

const stat = { references: T.branch.refs.length, prompts: 0, forms: 0, gemini: { identical: 0, differ: [] }, fireworks: { identicalButModel: 0, byteIdentical: 0, differ: [], notByteIdentical: [], badModel: [] }, refusedBoth: 0, refusedOneSide: [], stepOrder: {}, prepareRefused: [] };
let selfChecked = false;
for (const ref of T.branch.refs) for (const prompt of ref.prompts) {
  stat.prompts++;
  const a = requestsOf('base', ref, prompt), b = requestsOf('branch', ref, prompt);
  for (const form of ['plain', 'planned']) {
    stat.forms++;
    if (a[form].prepareRefused || b[form].prepareRefused) { stat.prepareRefused.push({ id: ref.id, form, base: a[form].prepareRefused ?? null, branch: b[form].prepareRefused ?? null }); continue; }
    for (const s of [a[form].steps, b[form].steps]) stat.stepOrder[s] = (stat.stepOrder[s] ?? 0) + 1;
    for (const name of ['gemini', 'fireworks']) {
      const base = a[form][name], branch = b[form][name], where = { id: ref.id, prompt: prompt.slice(0, 60), form };
      if (typeof base !== 'string' || typeof branch !== 'string') {
        if (base?.refused && base.refused === branch?.refused) stat.refusedBoth++; else stat.refusedOneSide.push({ ...where, name, base: base?.refused ?? base ?? null, branch: branch?.refused ?? branch ?? null });
        continue;
      }
      if (name === 'gemini') { if (base === branch) stat.gemini.identical++; else stat.gemini.differ.push(where); continue; }
      if (!selfChecked) { assert.notEqual(withoutModel(base), withoutModel(a[form].gemini), 'self-check: the comparison sees a real difference'); selfChecked = true; }
      if (withoutModel(base) === withoutModel(branch)) stat.fireworks.identicalButModel++; else stat.fireworks.differ.push(where);
      if (base === branch) stat.fireworks.byteIdentical++; else if (SAME_MODEL) stat.fireworks.notByteIdentical.push(where);
      const models = { base: JSON.parse(base).model, branch: JSON.parse(branch).model };
      if (models.base !== EXPECTED.base || models.branch !== EXPECTED.branch) stat.fireworks.badModel.push({ ...where, ...models });
    }
  }
}
const fails = stat.gemini.differ.length + stat.fireworks.differ.length + stat.fireworks.notByteIdentical.length + stat.fireworks.badModel.length + stat.refusedOneSide.length + stat.prepareRefused.length + (Object.keys(stat.stepOrder).join() === 'google>fireworks' ? 0 : 1) + (selfChecked ? 0 : 1);
const pairs = stat.forms;
stat.summary = `SUMMARY ${fails ? 'FAIL' : 'PASS'}: ${stat.references} references, ${stat.prompts} prompts x 2 forms = ${pairs} request pairs per step; Gemini byte-identical ${stat.gemini.identical}/${pairs}; Fireworks identical except model ${stat.fireworks.identicalButModel}/${pairs}, byte-identical ${stat.fireworks.byteIdentical}/${pairs} (model ${EXPECTED.base} -> ${EXPECTED.branch} on all, ${stat.fireworks.badModel.length} wrong); refused on both sides ${stat.refusedBoth}, on one side ${stat.refusedOneSide.length}; step order ${JSON.stringify(stat.stepOrder)}`;
for (const k of ['differ', 'notByteIdentical', 'badModel']) stat.fireworks[k] = stat.fireworks[k].slice(0, 20);
stat.gemini.differ = stat.gemini.differ.slice(0, 20); stat.refusedOneSide = stat.refusedOneSide.slice(0, 20);
writeFileSync(out, JSON.stringify(stat, null, 1));
log(stat.summary);
process.exit(fails ? 1 : 0);
