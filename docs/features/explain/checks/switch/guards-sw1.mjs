// Switch stage 1 request guard, adapted from docs/features/explain/checks/same-json/four/guards.mjs (fe-push): for every prompt of every reference of the library, the Gemini request and the
// fallback (Fireworks) request of the branch against main's, in two forms: no plan and no seed (standard depth), and with a plan of the reference's own kind and a request seed (balanced depth).
// The change from the original: a request is classified by what it SHOWS, not by whose prompt it is. A form whose request differs must show (in the branch's prepared diagramReferences) a
// reference that is declared on the branch and not on main (a newly declared one); every other request must be byte-identical. No provider call.
// usage: node guards-sw1.mjs <mainRoot> <branchRoot> [out.json]
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
const [mainRoot, branchRoot, out = 'guards-sw1.json'] = process.argv.slice(2);
const log = console.log;
const load = async root => {
  const w = await import('file:///' + root + '/packages/web/src/tutor-diagrams/reference-library.js');
  const imp = p => import('file:///' + root + '/packages/control-plane/' + p);
  const [art, pl, fc] = await Promise.all([imp('src/learn-artifact.js'), imp('src/explanation-planner.js'), imp('src/explanation-fast-chain.js')]);
  return { refs: w.diagramReferences, art, pl, fc };
};
const T = { main: await load(mainRoot), branch: await load(branchRoot) };
const env = { SMALL_ENV: 'test', EXPLANATION_MODEL_PROFILE: 'google-low', EXPLANATION_PLANNER: 'jev', GEMINI_API_KEY: 'x', FIREWORKS_API_KEY: 'x', TYPESAFE_API_KEY: 'x', EXPLANATION_INTERACTIONS: 'true' };
const h = x => createHash('sha1').update(JSON.stringify(x)).digest('hex').slice(0, 12);
const safe = f => { try { return h(f()); } catch (error) { return 'refused:' + (error.code ?? String(error.message).slice(0, 60)); } }; // a request the chain refuses counts as the same when both trees refuse it the same way
const answers = kind => ({ visualType: { choice: 'diagram', confidence: 0.95 }, kind: { choice: kind, confidence: 0.9, probabilities: { [kind]: 0.9, flow: 0.05 } }, depthTreatment: { choice: 'mechanism' }, isPhysical: { noul: 0.05 } });
const declaredOn = arm => new Set(T[arm].refs.filter(r => r.calculation).map(r => r.id));
const before = declaredOn('main'), after = declaredOn('branch'), fresh = new Set([...after].filter(id => !before.has(id)));
// One form's two requests (Gemini, fallback) and the newly declared references the prepared request shows AS DECLARED (a panel reference sent as its single variant is not).
const form = (arm, prepared) => ({
  gemini: safe(() => T[arm].fc.stepRequest({ provider: 'google', model: 'g' }, 'low', prepared().body)),
  fallback: safe(() => T[arm].fc.stepRequest({ provider: 'fireworks', model: 'f' }, 'low', prepared().body)),
  shows: (() => { try { return prepared().diagramReferences.filter(r => r.calculation && fresh.has(r.id)).map(r => r.id); } catch { return []; } })(),
});
const requests = (arm, ref, prompt) => {
  const { art, pl } = T[arm]; const res = {};
  console.log = () => {};
  try {
    let plain, planned;
    res.plain = form(arm, () => (plain ??= art.prepareArtifactAuthorRequest(env, { command: 'explanation', args: prompt, depth: 'standard' })));
    const kind = ref.spec.diagram.kind;
    res.planned = form(arm, () => (planned ??= art.prepareArtifactAuthorRequest(env, art.planWithReferenceKind({ command: 'explanation', args: prompt, selection: null, context: null, depth: 'balanced', requestSeed: 'bench-1-1', plan: pl.planFromAnswers(answers(kind), 'balanced') }))));
  } finally { console.log = log; }
  return res;
};
let prompts = 0, requestsSame = 0, requestsDifferShowing = 0, sameShowing = 0;
const violations = [], showsById = new Map();
for (const ref of T.branch.refs) for (const prompt of ref.prompts) {
  prompts++;
  const a = requests('main', ref, prompt), b = requests('branch', ref, prompt);
  for (const f of ['plain', 'planned']) {
    if (a[f].shows.length) violations.push({ id: ref.id, form: f, why: 'main shows a reference this script counts as newly declared', prompt: prompt.slice(0, 80) });
    for (const id of b[f].shows) showsById.set(id, (showsById.get(id) ?? 0) + 1);
    for (const provider of ['gemini', 'fallback']) {
      const same = a[f][provider] === b[f][provider];
      if (same && !b[f].shows.length) requestsSame++;
      else if (!same && b[f].shows.length) requestsDifferShowing++;
      else if (same) sameShowing++; // shows a newly declared reference yet byte-identical: reported, not a failure of the rule
      else violations.push({ id: ref.id, form: f, provider, prompt: prompt.slice(0, 80) });
    }
  }
}
const total = prompts * 4;
const notShown = [...fresh].filter(id => !showsById.has(id));
writeFileSync(out, JSON.stringify({ references: T.branch.refs.length, prompts, requests: total, newlyDeclared: [...fresh].sort(), identicalNotShowing: requestsSame, differShowingNewlyDeclared: requestsDifferShowing,
  identicalButShowing: sameShowing, violations, showsById: Object.fromEntries([...showsById].sort()), newlyDeclaredNeverShown: notShown }, null, 1));
console.log(`${T.branch.refs.length} references, ${prompts} prompts x 4 requests = ${total}: identical and showing no newly declared reference ${requestsSame}, differing and showing one ${requestsDifferShowing}, identical but showing one ${sameShowing}, VIOLATIONS (differ, show none) ${violations.length}`);
console.log(`newly declared ${fresh.size}; shown by at least one request ${fresh.size - notShown.length}; never shown: ${notShown.join(', ') || 'none'}`);
process.exit(violations.length ? 1 : 0);
