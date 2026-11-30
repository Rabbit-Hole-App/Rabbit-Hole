// Same-JSON task 2 (M3a) request guard: for every prompt of every reference of the library, the Gemini request and the fallback (Fireworks) request of the branch against the base tree (M2's tip), in two forms:
// no plan and no seed (balanced depth), and with a plan of the reference's own kind and a request seed (balanced depth). No provider call.
// Each request is cut into its eight parts by the section headings; required: parts 1-3 and 5-8 and every other field of the request (schema, sampling, user message) byte-identical, only part 4 differs.
// Part 4 of a planned request must be the shared lines plus exactly the entries of the kinds the schema of that request allows; part 4 of a request with no plan the same units as the base's, as a multiset.
// usage: node guards.mjs <baseRoot> <branchRoot> [out.json]
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
const [baseRoot, branchRoot, out = 'guards.json'] = process.argv.slice(2);
const log = console.log;
const load = async root => {
  const w = await import('file:///' + root + '/packages/web/src/tutor-diagrams/reference-library.js');
  const imp = p => import('file:///' + root + '/packages/control-plane/' + p);
  const [art, pl, fc] = await Promise.all([imp('src/learn-artifact.js'), imp('src/explanation-planner.js'), imp('src/explanation-fast-chain.js')]);
  return { refs: w.diagramReferences, art, pl, fc };
};
const T = { base: await load(baseRoot), branch: await load(branchRoot) };
const kindsMod = await import('file:///' + branchRoot + '/packages/control-plane/src/explanation-kinds.js');
const { SCHEMA_KINDS, explanationKindsText, entryFile } = kindsMod;
const promptMod = await import('file:///' + branchRoot + '/packages/control-plane/src/explanation-prompt.js');
const { EXPLANATION_PROMPT_FILES } = await import('file:///' + branchRoot + '/packages/control-plane/src/explanation-prompts.generated.js');
const env = { SMALL_ENV: 'test', EXPLANATION_MODEL_PROFILE: 'google-low', EXPLANATION_PLANNER: 'jev', GEMINI_API_KEY: 'x', FIREWORKS_API_KEY: 'x', TYPESAFE_API_KEY: 'x', EXPLANATION_INTERACTIONS: 'true' };
const answers = kind => ({ visualType: { choice: 'diagram', confidence: 0.95 }, kind: { choice: kind, confidence: 0.9, probabilities: { [kind]: 0.9, flow: 0.05 } }, depthTreatment: { choice: 'mechanism' }, isPhysical: { noul: 0.05 } });
const sha = x => createHash('sha1').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex').slice(0, 12);

// the eight parts of a system message, by their headings (first occurrence of each, in order of position)
const MARKS = ['# Card layout', '# Numbers and maths', '# Diagram kinds and their fields', 'Based on the rules above, this card:', '# Visuals for this card', '# Examples', '# Output format'];
function parts(system) {
  const at = MARKS.map(mark => system.indexOf(`\n${mark}\n`) >= 0 ? system.indexOf(`\n${mark}\n`) + 1 : system.startsWith(`${mark}\n`) ? 0 : -1);
  const present = MARKS.map((mark, i) => ({ mark, i, at: at[i] })).filter(m => m.at >= 0).sort((a, b) => a.at - b.at);
  const cuts = [{ i: -1, at: 0 }, ...present];
  const result = {};
  cuts.forEach((cut, k) => { result[cut.i + 1] = system.slice(cut.at, cuts[k + 1]?.at ?? system.length); }); // 0 = the opening, 1 card layout, 2 numbers, 3 diagram kinds, 4 depth, 5 visuals, 6 examples, 7 output format
  return result;
}
const PART_NAME = ['opening', 'card layout', 'numbers', 'diagram kinds', 'depth', 'visuals', 'examples', 'output format'];
// the test's own walker: the kinds the schema of a request allows (the narrowed union, and the leaf kinds a comparison or a transformation allows inside)
function schemaKinds(schema) {
  const visuals = schema.properties.visuals.items, spec = (visuals.oneOf ?? visuals.anyOf).find(v => v.properties.spec).properties.spec;
  const union = spec.properties.diagram, branches = union.oneOf ?? union.anyOf, kinds = new Set(branches.map(branch => branch.properties.kind.const));
  const inside = (node, depth = 0) => { if (!node || typeof node !== 'object') return; const kind = node.properties?.kind?.const; if (typeof kind === 'string' && depth > 0) { kinds.add(kind); if (kind === 'block-stack') return; } for (const value of Object.values(node)) inside(value, depth + 1); };
  for (const branch of branches) if (['comparison', 'transformation'].includes(branch.properties.kind.const)) for (const value of Object.values(branch)) inside(value, 1);
  return kinds;
}
// the units of a part 4 (the test's splitter)
const LEADS = { 'Kinds:': ', ', 'Additional teaching layouts:': '; ' };
function units(text) {
  const [heading, ...rest] = text.split('\n'), out = [{ role: 'heading', text: heading }];
  for (const sentence of rest.join('\n').split(/(?<=\.) (?=[A-Z])/)) {
    const lead = Object.keys(LEADS).find(l => sentence.startsWith(`${l} `));
    if (!lead) { out.push({ role: 'sentence', text: sentence }); continue; }
    out.push({ role: 'lead', text: lead });
    for (const clause of sentence.slice(lead.length + 1, -1).split(new RegExp(`${LEADS[lead]}(?=(?:${SCHEMA_KINDS.join('|')}) for )`))) out.push({ role: lead === 'Kinds:' ? 'clause-one' : 'clause-two', text: clause });
  }
  return out;
}
const key = u => `${u.role} ${u.text}`;
const subsequence = (a, b) => { let i = 0; for (const c of b) if (i < a.length && a[i] === c) i++; return i === a.length; };
const probes = SCHEMA_KINDS.filter(kind => Object.hasOwn(EXPLANATION_PROMPT_FILES, entryFile(kind))).map(kind => {
  const file = entryFile(kind), raw = promptMod.hasPromptBlock(file, 'clause') ? promptMod.promptBlock(file, 'clause') : promptMod.promptBlock(file, 'sentences').split('\n')[0];
  return [kind, promptMod.keepWhen(raw).slice(0, 48)];
});

const requestsOf = (arm, ref, prompt) => {
  const { art, pl, fc } = T[arm]; const res = {};
  console.log = () => {};
  try {
    const kind = ref.spec.diagram.kind === 'panels' ? 'comparison' : ref.spec.diagram.kind;
    const plainBody = art.prepareArtifactAuthorRequest(env, { command: 'explanation', args: prompt, depth: 'balanced' }).body;
    const planned = art.planWithReferenceKind({ command: 'explanation', args: prompt, selection: null, context: null, depth: 'balanced', requestSeed: 'bench-1-1', plan: pl.planFromAnswers(answers(kind), 'balanced') });
    const plannedBody = art.prepareArtifactAuthorRequest(env, planned).body;
    for (const [form, body] of [['plain', plainBody], ['planned', plannedBody]]) {
      res[form] = { schema: body.tools[0].input_schema };
      for (const [name, provider] of [['gemini', 'google'], ['fallback', 'fireworks']]) {
        try { res[form][name] = fc.stepRequest({ provider, model: 'm' }, 'low', body); } catch (error) { res[form][name] = { refused: error.code ?? String(error.message).slice(0, 60) }; }
      }
    }
  } finally { console.log = log; }
  return res;
};

const stat = { references: T.branch.refs.length, prompts: 0, panelsPrompts: 0, requests: 0, identical: 0, onlyPart4Differs: 0, otherPartDiffers: [], refusedBoth: 0, refusedOneSide: [],
  partsThatDiffer: {}, plainPart4: { sameMultiset: 0, notSame: [], sameText: 0, sameLength: 0 }, plannedPart4: { entriesEqualSchemaKinds: 0, mismatch: [], textEqualsKindsText: 0, noNewWords: 0, newWords: [], baseChars: 0, branchChars: 0 }, systemChars: { base: 0, branch: 0 },
  plannedPart4Chars: [], plain: { baseChars: 0, branchChars: 0 } };
const report = (req, base, branch) => {
  const bs = base.messages[0].content, rs = branch.messages[0].content;
  const bp = parts(bs), rp = parts(rs);
  const differ = [];
  for (let i = 0; i <= 7; i++) if ((bp[i] ?? '') !== (rp[i] ?? '')) differ.push(i);
  const restBase = JSON.stringify({ ...base, messages: base.messages.slice(1) }), restBranch = JSON.stringify({ ...branch, messages: branch.messages.slice(1) });
  const otherFields = JSON.stringify(base.response_format) !== JSON.stringify(branch.response_format) || restBase !== restBranch;
  return { differ, otherFields, bp, rp, bs, rs };
};
for (const ref of T.branch.refs) for (const prompt of ref.prompts) {
  stat.prompts++; if (ref.spec.diagram.kind === 'panels') stat.panelsPrompts++;
  const a = requestsOf('base', ref, prompt), b = requestsOf('branch', ref, prompt);
  for (const form of ['plain', 'planned']) for (const name of ['gemini', 'fallback']) {
    stat.requests++;
    const base = a[form][name], branch = b[form][name];
    if (base.refused || branch.refused) { if (base.refused && branch.refused && base.refused === branch.refused) stat.refusedBoth++; else stat.refusedOneSide.push({ id: ref.id, form, name, base: base.refused ?? null, branch: branch.refused ?? null }); continue; }
    const r = report(`${ref.id} ${form} ${name}`, base, branch);
    const onlyPart4 = r.differ.every(i => i === 3) && !r.otherFields;
    if (!r.differ.length && !r.otherFields) stat.identical++;
    else if (onlyPart4) stat.onlyPart4Differs++;
    else stat.otherPartDiffers.push({ id: ref.id, prompt: prompt.slice(0, 60), form, name, parts: r.differ.map(i => PART_NAME[i]), otherFields: r.otherFields });
    for (const i of r.differ) stat.partsThatDiffer[PART_NAME[i]] = (stat.partsThatDiffer[PART_NAME[i]] ?? 0) + 1;
    stat.systemChars.base += r.bs.length; stat.systemChars.branch += r.rs.length;
    // r.bp[3] runs from the heading to the Based-on line (part 5 starts there), so it is part 4 plus a trailing blank line
    const b4 = r.bp[3].replace(/\n+$/, ''), n4 = r.rp[3].replace(/\n+$/, '');
    if (name !== 'gemini') continue; // the part 4 checks are the same for the fallback (same body); counted once per body
    if (form === 'plain') {
      const sameUnits = JSON.stringify(units(b4).map(key).sort()) === JSON.stringify(units(n4).map(key).sort());
      if (sameUnits) stat.plainPart4.sameMultiset++; else stat.plainPart4.notSame.push({ id: ref.id, prompt: prompt.slice(0, 60) });
      if (n4 === explanationKindsText()) stat.plainPart4.sameText++;
      if (n4.length === b4.length) stat.plainPart4.sameLength++;
      stat.plain.baseChars += b4.length; stat.plain.branchChars += n4.length;
    } else {
      const allowed = schemaKinds(b.planned.schema);
      const entriesOk = probes.every(([kind, probe]) => n4.includes(probe) === allowed.has(kind));
      if (entriesOk) stat.plannedPart4.entriesEqualSchemaKinds++; else stat.plannedPart4.mismatch.push({ id: ref.id, prompt: prompt.slice(0, 60), allowed: [...allowed] });
      if (n4 === explanationKindsText(allowed)) stat.plannedPart4.textEqualsKindsText++;
      // no new words: every unit of the branch part 4 is a unit of the base part 4, or a base unit with spans cut out of it
      const baseUnits = units(b4), baseKeys = new Map(); for (const u of baseUnits) baseKeys.set(key(u), (baseKeys.get(key(u)) ?? 0) + 1);
      let ok = true;
      for (const u of units(n4)) { if (baseKeys.get(key(u))) continue; if (!baseUnits.some(v => v.role === u.role && subsequence(u.text, v.text))) { ok = false; stat.plannedPart4.newWords.push({ id: ref.id, unit: u.text.slice(0, 80) }); } }
      if (ok) stat.plannedPart4.noNewWords++;
      stat.plannedPart4.baseChars += b4.length; stat.plannedPart4.branchChars += n4.length;
      stat.plannedPart4Chars.push(n4.length);
    }
  }
}
const chars = stat.plannedPart4Chars.sort((x, y) => x - y);
stat.plannedPart4CharsSummary = { n: chars.length, min: chars[0], p50: chars[Math.floor(chars.length / 2)], p90: chars[Math.floor(chars.length * 0.9)], max: chars.at(-1), mean: Math.round(chars.reduce((s, x) => s + x, 0) / chars.length) };
delete stat.plannedPart4Chars;
stat.plannedPart4.mismatch = stat.plannedPart4.mismatch.slice(0, 10); stat.plannedPart4.newWords = stat.plannedPart4.newWords.slice(0, 10); stat.plainPart4.notSame = stat.plainPart4.notSame.slice(0, 10);
stat.otherPartDifferCount = stat.otherPartDiffers.length; stat.otherPartDiffers = stat.otherPartDiffers.slice(0, 20); stat.refusedOneSideCount = stat.refusedOneSide.length; stat.refusedOneSide = stat.refusedOneSide.slice(0, 10);
writeFileSync(out, JSON.stringify(stat, null, 1));
console.log(JSON.stringify(stat, null, 1));
process.exit(stat.otherPartDifferCount || stat.refusedOneSideCount ? 1 : 0);
