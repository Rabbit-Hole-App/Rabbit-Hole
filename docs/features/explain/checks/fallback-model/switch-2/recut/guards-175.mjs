// Release 175 request guard (no provider call; r175 copy of guards-174.mjs, the 173 arm is now the re-cut fallback tip a8dae8894 on main f5d497ee5). M3a is released for planned requests only (owner 2026-12-02).
// Population and settings are those of guards-173.mjs and same-json task-2a guards.mjs: every prompt of every reference of the diagram library, balanced depth,
// the production profile's steps (google-low: Gemini, then Fireworks) built exactly as stepCall builds them (stepRequest, the profile's effort, stream true).
// For each prompt and form, four requests: the Gemini and the Fireworks author request, and each one's repair (the body with the author's answer and the
// validator's tool_result appended, as learn-artifact.js builds the one repair).
// - planned (plan of the reference's own kind, request seed bench-1-1): the branch against M3a (ed2c195b6). Gemini byte-identical; Fireworks identical once
//   `model` is deleted from both parsed bodies, the model exactly gpt-oss-120b on M3a and inkling-2-mini on the branch.
// - no plan (no seed): the branch against the re-cut fallback tip (a8dae8894, release 174). Every request byte-identical.
// Also counted, as information: how many requests differ from the OTHER base (no plan vs M3a, planned vs 173), so the guard is seen to compare real text.
// usage: node guards-175.mjs <m3aRoot> <fallbackRoot> <branchRoot> [out.json]
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const [m3aRoot, r173Root, branchRoot, out = 'guards.json'] = process.argv.slice(2);
const FW = 'accounts/fireworks/models/';
const EXPECTED = { m3a: `${FW}gpt-oss-120b`, r173: `${FW}inkling-2-mini`, branch: `${FW}inkling-2-mini` };
const log = console.log;
const load = async root => {
  const imp = p => import('file:///' + root + '/packages/' + p);
  const [lib, art, pl, fc, models] = await Promise.all([imp('web/src/tutor-diagrams/reference-library.js'), imp('control-plane/src/learn-artifact.js'), imp('control-plane/src/explanation-planner.js'), imp('control-plane/src/explanation-fast-chain.js'), imp('control-plane/src/explanation-models.js')]);
  return { refs: lib.diagramReferences, art, pl, fc, models };
};
const T = { m3a: await load(m3aRoot), r173: await load(r173Root), branch: await load(branchRoot) };
const env = { SMALL_ENV: 'test', EXPLANATION_MODEL_PROFILE: 'google-low', EXPLANATION_PLANNER: 'jev', GEMINI_API_KEY: 'x', FIREWORKS_API_KEY: 'x', TYPESAFE_API_KEY: 'x', EXPLANATION_INTERACTIONS: 'true' };
const answers = kind => ({ visualType: { choice: 'diagram', confidence: 0.95 }, kind: { choice: kind, confidence: 0.9, probabilities: { [kind]: 0.9, flow: 0.05 } }, depthTreatment: { choice: 'mechanism' }, isPhysical: { noul: 0.05 } });
const libraryOf = arm => JSON.stringify(T[arm].refs.map(r => [r.id, r.prompts]));
assert.equal(libraryOf('m3a'), libraryOf('branch'), 'the same library on M3a and the branch');
assert.equal(libraryOf('r173'), libraryOf('branch'), 'the same library on 173 and the branch');
// the one repair, as learn-artifact.js builds it: the author's answer (anthropicReply's tool_use) and the validator's problem as an error tool_result
const withRepair = body => ({ ...body, messages: [...body.messages, { role: 'assistant', content: [{ type: 'tool_use', id: 'google_1', name: 'make_explanation', input: {} }] }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'google_1', is_error: true, content: 'Validation failed: explanation_missing_visual: x. Return the complete corrected input with one of the same tools. This is the only correction attempt.' }] }] });

// { plain|planned: { steps, gemini, fireworks, 'gemini repair', 'fireworks repair' } } wire strings (or { refused }) for one prompt on one tree
const requestsOf = (arm, ref, prompt, forms) => {
  const { art, pl, fc, models } = T[arm], res = {};
  console.log = () => {};
  try {
    const kind = ref.spec.diagram.kind === 'panels' ? 'comparison' : ref.spec.diagram.kind;
    const inputs = {
      plain: { command: 'explanation', args: prompt, depth: 'balanced' },
      planned: art.planWithReferenceKind({ command: 'explanation', args: prompt, selection: null, context: null, depth: 'balanced', requestSeed: 'bench-1-1', plan: pl.planFromAnswers(answers(kind), 'balanced') }),
    };
    for (const form of forms) {
      const prepared = art.prepareArtifactAuthorRequest(env, inputs[form]);
      if (!prepared.body) { res[form] = { prepareRefused: prepared.result ?? 'no body' }; continue; }
      const author = prepared.profile.roles.author, steps = models.chainSteps(author);
      res[form] = { steps: steps.map(s => s.provider).join('>') };
      for (const step of steps) for (const [suffix, body] of [['', prepared.body], [' repair', withRepair(prepared.body)]]) {
        const name = (step.provider === 'google' ? 'gemini' : step.provider) + suffix;
        try { res[form][name] = JSON.stringify(fc.stepRequest(step, author.settings.reasoning_effort, body, true)); } catch (error) { res[form][name] = { refused: error.code ?? String(error.message).slice(0, 60) }; }
      }
    }
  } finally { console.log = log; }
  return res;
};
const withoutModel = wire => { const o = JSON.parse(wire); delete o.model; return JSON.stringify(o); };
const NAMES = ['gemini', 'fireworks', 'gemini repair', 'fireworks repair'];

const blank = () => Object.fromEntries(NAMES.map(n => [n, { same: 0, differ: [] }]));
const stat = { references: T.branch.refs.length, prompts: 0, planned: { against: 'm3a ed2c195b6', ...blank(), badModel: [] }, plain: { against: 'fallback a8dae8894', ...blank() },
  info: { plainDiffersFromM3a: 0, plannedDiffersFrom173: 0, plannedRepairCarriesSamePart4: 0 }, refusedBoth: 0, refusedOneSide: [], prepareRefused: [], stepOrder: {} };
let selfChecked = false;
const compare = (form, name, base, branch, where, baseArm) => {
  if (typeof base !== 'string' || typeof branch !== 'string') {
    if (base?.refused && base.refused === branch?.refused) stat.refusedBoth++; else stat.refusedOneSide.push({ ...where, name, base: base?.refused ?? base ?? null, branch: branch?.refused ?? branch ?? null });
    return;
  }
  const s = stat[form][name];
  if (form === 'planned' && name.startsWith('fireworks')) {
    if (withoutModel(base) === withoutModel(branch)) s.same++; else s.differ.push(where);
    const models = { [baseArm]: JSON.parse(base).model, branch: JSON.parse(branch).model };
    if (models[baseArm] !== EXPECTED[baseArm] || models.branch !== EXPECTED.branch) stat.planned.badModel.push({ ...where, name, ...models });
    return;
  }
  if (base === branch) s.same++; else s.differ.push(where);
};
const systemOf = wire => JSON.parse(wire).messages[0].content;
for (const ref of T.branch.refs) for (const prompt of ref.prompts) {
  stat.prompts++;
  const m = requestsOf('m3a', ref, prompt, ['plain', 'planned']), r = requestsOf('r173', ref, prompt, ['plain', 'planned']), b = requestsOf('branch', ref, prompt, ['plain', 'planned']);
  const where = { id: ref.id, prompt: prompt.slice(0, 60) };
  if (!selfChecked && typeof m.planned.fireworks === 'string') { assert.notEqual(withoutModel(m.planned.fireworks), withoutModel(m.planned.gemini), 'self-check: the comparison without model sees a real difference'); selfChecked = true; }
  for (const [form, base, baseArm] of [['planned', m, 'm3a'], ['plain', r, 'r173']]) {
    if (base[form].prepareRefused || b[form].prepareRefused) { stat.prepareRefused.push({ ...where, form, base: base[form].prepareRefused ?? null, branch: b[form].prepareRefused ?? null }); continue; }
    for (const s of [base[form].steps, b[form].steps]) stat.stepOrder[s] = (stat.stepOrder[s] ?? 0) + 1;
    for (const name of NAMES) compare(form, name, base[form][name], b[form][name], { ...where, form }, baseArm);
  }
  if (typeof b.plain.gemini === 'string' && b.plain.gemini !== m.plain.gemini) stat.info.plainDiffersFromM3a++;
  if (typeof b.planned.gemini === 'string' && b.planned.gemini !== r.planned.gemini) stat.info.plannedDiffersFrom173++;
  // the planned repair's system message is the planned author request's (the narrowed part 4 rides along)
  if (typeof b.planned.gemini === 'string' && systemOf(b.planned['gemini repair']) === systemOf(b.planned.gemini) && systemOf(b.planned['fireworks repair']) === systemOf(b.planned.fireworks)) stat.info.plannedRepairCarriesSamePart4++;
}
const n = stat.prompts, count = (form, name) => `${stat[form][name].same}/${n}`;
const fails = NAMES.reduce((sum, name) => sum + stat.planned[name].differ.length + stat.plain[name].differ.length, 0) + stat.planned.badModel.length + stat.refusedOneSide.length + stat.prepareRefused.length
  + (Object.keys(stat.stepOrder).join() === 'google>fireworks' ? 0 : 1) + (selfChecked ? 0 : 1) + NAMES.reduce((sum, name) => sum + (stat.planned[name].same === n && stat.plain[name].same === n ? 0 : 1), 0);
stat.summary = `SUMMARY ${fails ? 'FAIL' : 'PASS'}: ${stat.references} references, ${n} prompts. Planned vs M3a ed2c195b6: Gemini byte-identical ${count('planned', 'gemini')}, Gemini repair ${count('planned', 'gemini repair')}; Fireworks identical except model ${count('planned', 'fireworks')}, Fireworks repair ${count('planned', 'fireworks repair')} (model ${EXPECTED.m3a} -> ${EXPECTED.branch}, ${stat.planned.badModel.length} wrong). No plan vs fallback a8dae8894: Gemini ${count('plain', 'gemini')}, Fireworks ${count('plain', 'fireworks')}, Gemini repair ${count('plain', 'gemini repair')}, Fireworks repair ${count('plain', 'fireworks repair')} byte-identical. Refused on both sides ${stat.refusedBoth}, on one side ${stat.refusedOneSide.length}; step order ${JSON.stringify(stat.stepOrder)}`;
stat.infoLine = `INFO: no-plan Gemini request differs from M3a's ${stat.info.plainDiffersFromM3a}/${n}; planned Gemini request differs from the fallback tip's ${stat.info.plannedDiffersFrom173}/${n}; planned repair system = planned author system (Gemini and Fireworks) ${stat.info.plannedRepairCarriesSamePart4}/${n}`;
for (const form of ['planned', 'plain']) for (const name of NAMES) stat[form][name].differ = stat[form][name].differ.slice(0, 20);
stat.planned.badModel = stat.planned.badModel.slice(0, 20); stat.refusedOneSide = stat.refusedOneSide.slice(0, 20);
writeFileSync(out, JSON.stringify(stat, null, 1));
log(stat.summary); log(stat.infoLine);
process.exit(fails ? 1 : 0);
