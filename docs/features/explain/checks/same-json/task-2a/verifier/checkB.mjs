// Check B: requests through the app's own path (generateArtifact -> the fast chain -> stepRequest, a stubbed global fetch records every provider request; no network, no provider call)
// for >= 40 plan shapes x 3 depths. Compares part 4 of each request with the kinds in that request's own response_format schema (my own walker), the repair and the fallback with the first request,
// and the tip with M2's tip (only part 4 may differ). usage: node checkB.mjs
import { writeFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const git = (...a) => execFileSync('git', ['-C', 'C:/s/sj-text-3a', ...a], { encoding: 'utf8', maxBuffer: 1e8 });
const KINDS = ['flow', 'comparison', 'timeline', 'sequence', 'matrix', 'layers', 'cycle', 'figure', 'tree', 'relationship', 'transformation', 'argument', 'number-line', 'coordinate-plot', 'bar-chart', 't-account', 'waterfall', 'heatmap', 'sample-set', 'histogram', 'box-plot', 'block-stack', 'token-links', 'tensor'];
const SCHEMA_SENTENCE = 'Follow the tool schema and the selected reference JSON for exact fields; no invented kind, SVG, CSS, colour or position fields.';
const HEAD = '# Diagram kinds and their fields\n';
const out = console.log;
const roots = { tip: 'file:///C:/s/sj-verify3/tip/packages/control-plane/src/', m2: 'file:///C:/s/sj-verify3/m2/packages/control-plane/src/' };
const mods = {};
for (const [name, root] of Object.entries(roots)) mods[name] = { art: await import(root + 'learn-artifact.js'), pl: await import(root + 'explanation-planner.js'), fc: await import(root + 'explanation-fast-chain.js') };

// probes per kind from the stored files (own parse of the git blobs): first 32 characters of the clause and of each sentence line, marks stripped
const DIR = 'packages/control-plane/src/prompts/explanation/explanation-diagram-kinds/';
const unmark = s => s.replace(/\{% when [a-z0-9 -]+ %\}/g, '').replace(/\{% endwhen %\}/g, '');
const probes = {};
for (const kind of KINDS) {
  let text; try { text = git('show', `HEAD:${DIR}explanation-kind-${kind}.md`); } catch { continue; }
  const b = {}; for (const m of text.matchAll(/\{% block ([a-z0-9-]+) %\}\n([\s\S]*?)\n\{% endblock %\}/g)) b[m[1]] = m[2];
  const units = [...(b.clause ? [b.clause] : []), ...(b.sentences ? b.sentences.split('\n') : [])];
  probes[kind] = units.map(u => { if (u.startsWith('{%')) throw new Error('a unit starts with a mark: ' + kind); return unmark(u).slice(0, 32); });
}
const oracle = readFileSync('C:/s/sj-verify3/oracle.txt', 'utf8');
for (const [kind, ps] of Object.entries(probes)) for (const p of ps) if (oracle.split(p).length !== 2) throw new Error(`probe not unique in today's text: ${kind} ${p}`);
out('probes: kinds with an entry', Object.keys(probes).length, 'probe strings', Object.values(probes).flat().length, '(each occurs exactly once in today\'s text)');

const part4Of = system => { const at = system.indexOf(HEAD); if (at < 0 || system.indexOf(HEAD, at + 1) >= 0) return null; const e = system.indexOf(SCHEMA_SENTENCE, at); return e < 0 ? null : system.slice(at, e + SCHEMA_SENTENCE.length); };
const entriesIn = p4 => { const present = new Set(), partial = []; for (const [kind, ps] of Object.entries(probes)) { const n = ps.filter(p => p4.includes(p)).length; if (n === ps.length) present.add(kind); else if (n) partial.push(kind); } return { present, partial }; };

// my walker over the schema actually in the request: the diagram union under visuals -> spec; kinds inside a comparison / transformation branch counted (variant `deep` also descends into a block-stack)
const constOf = node => (node?.properties?.kind?.const ?? node?.properties?.kind?.enum?.[0]);
function walkKinds(schema, deep) {
  const items = schema?.properties?.visuals?.items; if (!items) return null;
  const alt = (items.oneOf ?? items.anyOf ?? [items]).find(v => v?.properties?.spec); const union = alt?.properties?.spec?.properties?.diagram; if (!union) return null;
  const branches = union.anyOf ?? union.oneOf; if (!branches) return null;
  const top = branches.map(constOf); if (top.some(k => !k)) return null;
  const kinds = new Set(top);
  const inside = node => { if (!node || typeof node !== 'object') return; const k = constOf(node); if (k) { kinds.add(k); if (k === 'block-stack' && !deep) return; } for (const v of Object.values(node)) inside(v); };
  for (const branch of branches) if (['comparison', 'transformation'].includes(constOf(branch))) for (const v of Object.values(branch)) inside(v);
  return kinds;
}

// ---- plan shapes
const ans = (kind, { conf = 0.9, second = null, visualType = 'diagram', phys = 0.05, secondVisual = 0, probs } = {}) => ({ visualType: { choice: visualType, confidence: 0.95 }, kind: { choice: kind, confidence: conf, probabilities: probs ?? (second ? { [kind]: conf, [second]: 0.9 - conf > 0 ? 0.35 : 0.3 } : { [kind]: conf, [kind === 'flow' ? 'cycle' : 'flow']: 0.04 }) }, depthTreatment: { choice: 'mechanism' }, isPhysical: { noul: phys }, secondVisual: { noul: secondVisual } });
const shapes = [];
for (const kind of KINDS) shapes.push({ name: `one:${kind}`, plan: (a, d) => a.pl.planFromAnswers(ans(kind), d) });
for (const [a, b] of [['flow', 'tree'], ['bar-chart', 'coordinate-plot'], ['comparison', 'flow'], ['transformation', 'matrix'], ['tensor', 'block-stack'], ['token-links', 'heatmap'], ['timeline', 'cycle'], ['heatmap', 'box-plot'], ['figure', 'relationship'], ['sample-set', 'histogram'], ['layers', 'sequence'], ['argument', 'number-line'], ['waterfall', 't-account'], ['tree', 'flow'], ['cycle', 'relationship'], ['comparison', 'transformation']]) shapes.push({ name: `pair:${a}+${b}`, plan: (m, d) => m.pl.planFromAnswers(ans(a, { conf: 0.4, second: b, probs: { [a]: 0.4, [b]: 0.35 } }), d) });
shapes.push({ name: 'picture-only', plan: (a, d) => a.pl.planFromAnswers(ans('flow', { visualType: 'picture' }), d) });
shapes.push({ name: 'picture-only-physical-figure', plan: (a, d) => a.pl.planFromAnswers(ans('figure', { phys: 0.9 }), d) });
shapes.push({ name: 'picture+diagram:flow', plan: (a, d) => a.pl.planFromAnswers(ans('flow', { visualType: 'both' }), d) });
shapes.push({ name: 'picture+diagram:bar-chart', plan: (a, d) => a.pl.planFromAnswers(ans('bar-chart', { visualType: 'both' }), d) });
shapes.push({ name: 'picture+diagram:physical-tree', plan: (a, d) => a.pl.planFromAnswers(ans('tree', { phys: 0.9 }), d) });
shapes.push({ name: 'two-diagrams:tree', plan: (a, d) => a.pl.planFromAnswers(ans('tree', { secondVisual: 0.9, probs: { tree: 0.9, flow: 0.05, cycle: 0.03 } }), d) });
shapes.push({ name: 'two-pictures', plan: (a, d) => a.pl.planFromAnswers(ans('flow', { visualType: 'picture', secondVisual: 0.9 }), d) });
shapes.push({ name: 'no-plan', plan: null });
shapes.push({ name: 'planner-failed', plan: null, plannerFails: true });
const DEPTHS = ['brief', 'balanced', 'detailed'];
const PROMPTS = ['Explain how a zorbleflux regulator keeps its pressure steady', 'How does a hash table work?'];

const sent = []; const realFetch = globalThis.fetch; let unknown = 0;
globalThis.fetch = async (url, init) => {
  const provider = { 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions': 'google', 'https://api.fireworks.ai/inference/v1/chat/completions': 'fireworks', 'https://api.cerebras.ai/v1/chat/completions': 'cerebras' }[url];
  if (!provider) { unknown++; return Response.json({ message: 'no network in this check' }, { status: 503 }); }
  const body = JSON.parse(init.body); sent.push({ provider, body });
  return Response.json({ model: body.model, choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: '{}' } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
};
const quiet = async fn => { const { log, warn } = console; console.log = () => {}; console.warn = () => {}; try { return await fn(); } finally { console.log = log; console.warn = warn; } };

const agg = {}; const bump = (shape, key) => { (agg[shape] ??= {})[key] = (agg[shape][key] ?? 0) + 1; };
const record = { requests: 0, chains: 0, chainShort: [], noPart4: 0, fwMismatch: [], fwMismatchDeep: [], gmNotSuperset: [], gmStrictSuperset: 0, gmEqual: 0, walkerFailed: [], partialEntries: [], repairFallbackDiffer: [], prefixes: new Set(), notAllEntriesWhenFull: [], onlyPart4Differs: 0, otherDiffers: [], sizes: {} };
const profileEnv = { 'google-low': 'google-low', 'fireworks-low': 'fireworks-low' };
const allKinds23 = Object.keys(probes);
for (const profile of Object.keys(profileEnv)) for (const shape of shapes) for (const depth of DEPTHS) for (const [pi, prompt] of PROMPTS.entries()) {
  if (pi === 1 && !(profile === 'google-low' && ['one:flow', 'one:bar-chart', 'pair:flow+tree', 'no-plan', 'picture-only'].includes(shape.name))) continue; // the reference-matched prompt on a few shapes only
  const arms = {};
  for (const arm of ['tip', 'm2']) {
    const m = mods[arm]; sent.length = 0; unknown = 0;
    const env = { SMALL_ENV: 'test', EXPLANATION_MODEL_PROFILE: profileEnv[profile], GEMINI_API_KEY: 'gm', FIREWORKS_API_KEY: 'fw', ANTHROPIC_API_KEY: 'sk-ant-unused', ...(shape.plannerFails ? { EXPLANATION_PLANNER: 'jev', TYPESAFE_API_KEY: 'ts' } : {}) };
    const plan = shape.plan ? shape.plan(m, depth) : null;
    const input = { command: 'explanation', args: prompt, depth, requestSeed: 'verify-3', ...(plan ? { plan, planned: true } : shape.plannerFails ? {} : { planned: true }) };
    await quiet(() => m.art.generateArtifact(env, input, { repairs: 1 }).catch(() => null));
    arms[arm] = sent.map(s => ({ provider: s.provider, repair: s.body.temperature === 0.3, body: s.body }));
    arms[arm].unknown = unknown; if (shape.plannerFails && arm === 'tip') (record.plannerStubCalls ??= []).push(unknown);
  }
  const tip = arms.tip, m2 = arms.m2;
  record.chains++;
  if (tip.length !== 4 || m2.length !== 4) record.chainShort.push({ profile, shape: shape.name, depth, tip: tip.map(r => r.provider + (r.repair ? ':repair' : '')), m2: m2.length });
  const first = tip[0]; if (!first) continue;
  const p4first = part4Of(first.body.messages[0].content);
  for (const [i, r] of tip.entries()) {
    record.requests++;
    const sys = r.body.messages[0].content, p4 = part4Of(sys);
    if (!p4) { record.noPart4++; continue; }
    record.prefixes.add(sys.slice(0, sys.indexOf(HEAD)));
    if (p4 !== p4first) record.repairFallbackDiffer.push({ profile, shape: shape.name, depth, call: `${i}:${r.provider}${r.repair ? ':repair' : ''}` });
    const { present, partial } = entriesIn(p4); if (partial.length) record.partialEntries.push({ shape: shape.name, partial });
    const schema = r.body.response_format.json_schema.schema, shallow = walkKinds(schema, false), deep = walkKinds(schema, true);
    if (!shallow) { record.walkerFailed.push({ shape: shape.name, call: r.provider }); continue; }
    const expected = new Set([...shallow].filter(k => allKinds23.includes(k))), expectedDeep = new Set([...deep].filter(k => allKinds23.includes(k)));
    const same = (a, b) => a.size === b.size && [...a].every(x => b.has(x));
    if (shape.plan === null) { if (!same(present, new Set(allKinds23))) record.notAllEntriesWhenFull.push({ shape: shape.name, depth, missing: allKinds23.filter(k => !present.has(k)) }); }
    if (r.provider === 'fireworks') { bump(shape.name, same(present, expected) ? 'fwEqual' : 'fwDiffers'); bump(shape.name, same(present, expectedDeep) ? 'fwEqualDeep' : 'fwDiffersDeep'); if (!same(present, expected)) record.fwMismatch.push({ profile, shape: shape.name, depth, got: [...present].sort(), expected: [...expected].sort() }); if (!same(present, expectedDeep)) record.fwMismatchDeep.push({ shape: shape.name, depth, got: [...present].sort(), expectedDeep: [...expectedDeep].sort() }); }
    else if (r.provider === 'google') { bump(shape.name, 'gm' + (same(present, expected) ? 'Equal' : [...expected].every(k => present.has(k)) ? 'Superset' : 'NotSuperset')); const sup = [...expected].every(k => present.has(k)); if (!sup) record.gmNotSuperset.push({ shape: shape.name, depth, got: [...present].sort(), expected: [...expected].sort() }); else if (present.size > expected.size) record.gmStrictSuperset++; else record.gmEqual++; }
    if (i === 0) record.sizes[shape.name] = Math.min(record.sizes[shape.name] ?? 1e9, p4.length);
  }
  // M2 against the tip: the same call index, every field of the request equal once part 4 is cut out of the system message
  for (const [i, r] of tip.entries()) {
    const o = m2[i]; if (!o) continue;
    const norm = (req, p4) => JSON.stringify({ ...req.body, messages: req.body.messages.map((mm, k) => (k === 0 ? { ...mm, content: mm.content.replace(p4 ?? '\u0000', '<<PART4>>') } : mm)) });
    const a = norm(r, part4Of(r.body.messages[0].content)), b = norm(o, part4Of(o.body.messages[0].content));
    if (a === b) record.onlyPart4Differs++; else record.otherDiffers.push({ profile, shape: shape.name, depth, call: i });
  }
}
globalThis.fetch = realFetch; record.byShape = agg;
// the tool route (no fast-chain profile): the schema is the whole schema, the tool description carries every entry
{ const full = (await import(roots.tip + 'explanation-kinds.js')).explanationKindsText(); record.toolRoute = { checked: 0, everyEntry: 0, schemaKinds: new Set(), notFull: [] };
  for (const shape of shapes) for (const depth of DEPTHS) { const m = mods.tip; const plan = shape.plan ? shape.plan(m, depth) : null; const env = { SMALL_ENV: 'test', ANTHROPIC_API_KEY: 'sk-ant-unused' };
    const body = await quiet(async () => m.art.prepareArtifactAuthorRequest(env, { command: 'explanation', args: PROMPTS[0], depth, requestSeed: 'verify-3', ...(plan ? { plan, planned: true } : { planned: true }) }).body);
    const desc = body.tools[0].description, p4 = part4Of(desc); record.toolRoute.checked++; if (p4 === full) record.toolRoute.everyEntry++; else record.toolRoute.notFull.push({ shape: shape.name, depth, len: p4?.length }); record.toolRoute.schemaKinds.add(walkKinds(body.tools[0].input_schema, false)?.size ?? -1); }
  record.toolRoute.schemaKinds = [...record.toolRoute.schemaKinds]; record.toolRoute.notFull = record.toolRoute.notFull.slice(0, 5); }
record.prefixCount = record.prefixes.size; delete record.prefixes;
const cut = (k, n = 6) => { if (Array.isArray(record[k])) { record[k + 'Count'] = record[k].length; record[k] = record[k].slice(0, n); } };
['chainShort', 'fwMismatch', 'fwMismatchDeep', 'gmNotSuperset', 'walkerFailed', 'partialEntries', 'repairFallbackDiffer', 'notAllEntriesWhenFull', 'otherDiffers'].forEach(k => cut(k));
writeFileSync('C:/s/sj-verify3/checkB.json', JSON.stringify(record, null, 1));
const slim = { toolRoute: record.toolRoute, ...record, fwMismatch: record.fwMismatch.length, fwMismatchDeep: record.fwMismatchDeep.length, byShape: undefined }; out(JSON.stringify(slim)); for (const [k, v] of Object.entries(agg)) out(k.padEnd(34), JSON.stringify(v));
