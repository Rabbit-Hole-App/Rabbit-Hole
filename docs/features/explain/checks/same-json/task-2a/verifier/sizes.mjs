const root = 'file:///C:/s/sj-verify3/';
const load = async arm => ({ art: await import(root + arm + '/packages/control-plane/src/learn-artifact.js'), pl: await import(root + arm + '/packages/control-plane/src/explanation-planner.js'), fc: await import(root + arm + '/packages/control-plane/src/explanation-fast-chain.js') });
const A = { tip: await load('tip'), m2: await load('m2') };
const kinds = await import(root + 'tip/packages/control-plane/src/explanation-kinds.js');
const constOf = n => n?.properties?.kind?.const;
function walk(schema, deep) { const items = schema.properties.visuals.items; const alt = (items.oneOf ?? items.anyOf).find(v => v?.properties?.spec); const union = alt.properties.spec.properties.diagram; const br = union.anyOf ?? union.oneOf; const top = br.map(constOf); const ks = new Set(top); const inside = n => { if (!n || typeof n !== 'object') return; const k = constOf(n); if (k) { ks.add(k); if (k === 'block-stack' && !deep) return; } for (const v of Object.values(n)) inside(v); }; for (const b of br) if (['comparison', 'transformation'].includes(constOf(b))) for (const v of Object.values(b)) inside(v); return { top, all: [...ks] }; }
const ans = (kind, o = {}) => ({ visualType: { choice: 'diagram', confidence: 0.95 }, kind: { choice: kind, confidence: 0.9, probabilities: { [kind]: 0.9, flow: 0.05 } }, depthTreatment: { choice: 'mechanism' }, isPhysical: { noul: 0.05 }, ...o });
const env = { SMALL_ENV: 'test', EXPLANATION_MODEL_PROFILE: 'google-low', GEMINI_API_KEY: 'x', FIREWORKS_API_KEY: 'x', EXPLANATION_INTERACTIONS: 'true' };
const TOPK = 'Explain how a zorbleflux regulator keeps its pressure steady';
const log = console.log; console.log = () => {};
const sys = (arm, plan, provider = 'google') => { const m = A[arm]; const body = m.art.prepareArtifactAuthorRequest(env, m.art.planWithReferenceKind({ command: 'explanation', args: TOPK, selection: null, context: null, depth: 'balanced', ...(plan ? { plan, planned: true } : {}) })).body; return { body, system: m.fc.stepRequest({ provider, model: 'm' }, 'low', body).messages[0].content }; };
const out = [];
const p4len = s => { const a = s.indexOf('# Diagram kinds and their fields\n'), e = s.indexOf('no invented kind, SVG, CSS, colour or position fields.', a) + 'no invented kind, SVG, CSS, colour or position fields.'.length; return e - a; };
for (const k of ['bar-chart', 'coordinate-plot', 'flow', 'tensor', 'comparison', 'transformation']) {
  const m = A.tip, plan = m.pl.planFromAnswers(ans(k), 'balanced'); const t = sys('tip', plan), b = sys('m2', plan);
  const w = walk(t.body.tools[0].input_schema, false), d = walk(t.body.tools[0].input_schema, true);
  out.push(`${k}: part4 m2 ${p4len(b.system)} tip ${p4len(t.system)} | system m2 ${b.system.length} tip ${t.system.length} | schema top ${JSON.stringify(w.top)} | with inner (stops at block-stack) ${JSON.stringify(w.all.filter(x => !w.top.includes(x)))} | with inner through block-stack ${JSON.stringify(d.all.filter(x => !w.all.includes(x)))}`);
}
const np = { t: sys('tip', null), b: sys('m2', null) }; out.push(`no plan: part4 m2 ${p4len(np.b.system)} tip ${p4len(np.t.system)} | system m2 ${np.b.system.length} tip ${np.t.system.length}`);
console.log = log; for (const l of out) console.log(l);
console.log('explanationKindsText lengths: coordinate-plot', kinds.explanationKindsText(new Set(['coordinate-plot'])).length, 'flow', kinds.explanationKindsText(new Set(['flow'])).length, 'tensor', kinds.explanationKindsText(new Set(['tensor'])).length, 'bar-chart', kinds.explanationKindsText(new Set(['bar-chart'])).length, 'empty', kinds.explanationKindsText(new Set()).length);
