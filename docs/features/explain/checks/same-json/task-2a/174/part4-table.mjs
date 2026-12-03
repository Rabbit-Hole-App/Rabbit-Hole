// Release 174: part 4 characters of a planned request, each schema kind alone, on main (release 173's tip) and on this branch, plus the whole Gemini system
// message on both. The question matches no stored reference (a matched reference would override the plan's kind; the M3a verifier's question). No provider call.
// Also checked: the branch's planned Gemini system message is byte-identical to M3a's (ed2c195b6), and its part 4 is explanationKindsText of the kinds allowed.
// usage: node part4-table.mjs <r173Root> <branchRoot> <m3aRoot> <out.md>
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const [r173Root, branchRoot, m3aRoot, out] = process.argv.slice(2);
const load = async root => {
  const imp = p => import('file:///' + root + '/packages/control-plane/src/' + p);
  const [art, pl, fc, models, refs] = await Promise.all([imp('learn-artifact.js'), imp('explanation-planner.js'), imp('explanation-fast-chain.js'), imp('explanation-models.js'), imp('explanation-references.js')]);
  return { art, pl, fc, models, refs };
};
const T = { main: await load(r173Root), branch: await load(branchRoot), m3a: await load(m3aRoot) };
const { SCHEMA_KINDS, explanationKindsText, UNPLANNED_KINDS_TEXT } = await import('file:///' + branchRoot + '/packages/control-plane/src/explanation-kinds.js');
const env = { SMALL_ENV: 'test', EXPLANATION_MODEL_PROFILE: 'google-low', EXPLANATION_PLANNER: 'jev', GEMINI_API_KEY: 'x', FIREWORKS_API_KEY: 'x', TYPESAFE_API_KEY: 'x', EXPLANATION_INTERACTIONS: 'true' };
const answers = kind => ({ visualType: { choice: 'diagram', confidence: 0.95 }, kind: { choice: kind, confidence: 0.9, probabilities: { [kind]: 0.9, flow: 0.05 } }, depthTreatment: { choice: 'mechanism' }, isPhysical: { noul: 0.05 } });
const QUESTION = 'Explain how a zorbleflux regulator keeps its pressure steady';
const HEAD = '# Diagram kinds and their fields', END = '\n\nBased on the rules above, this card:';
const part4 = system => system.slice(system.indexOf(HEAD), system.indexOf(END));
const log = console.log;
// the Gemini author request of one tree, built as stepCall builds it
const gemini = (arm, kind) => {
  const { art, pl, fc, models } = T[arm];
  console.log = () => {};
  try {
    const plan = kind ? pl.planFromAnswers(answers(kind), 'balanced') : null;
    const prepared = art.prepareArtifactAuthorRequest(env, art.planWithReferenceKind({ command: 'explanation', args: QUESTION, selection: null, context: null, depth: 'balanced', ...(plan ? { plan, planned: true } : {}) }));
    const author = prepared.profile.roles.author, step = models.chainSteps(author)[0];
    assert.equal(step.provider, 'google');
    const request = fc.stepRequest(step, author.settings.reasoning_effort, prepared.body, true);
    return { system: request.messages[0].content, wire: JSON.stringify(request), schema: prepared.body.tools[0].input_schema, references: prepared.body.system };
  } finally { console.log = log; }
};
const fmt = x => x.toLocaleString('en-US');
const rows = [];
for (const kind of [null, ...SCHEMA_KINDS]) {
  const main = gemini('main', kind), branch = gemini('branch', kind), m3a = gemini('m3a', kind);
  const allowed = T.branch.refs.allowedKinds(branch.schema);
  if (kind) {
    assert.ok(allowed?.has(kind), `${kind}: the plan's kind is in the narrowed schema`);
    assert.equal(T.branch.refs.narrowedKinds(branch.schema).join(), kind, `${kind}: the plan's kind alone (no reference overrode it)`);
    assert.equal(branch.wire, m3a.wire, `${kind}: the branch's Gemini request is M3a's`);
    assert.equal(part4(branch.system), explanationKindsText(allowed), kind);
  } else {
    assert.equal(allowed, null);
    assert.equal(branch.wire, main.wire, 'no plan: the branch is main');
    assert.equal(part4(branch.system), UNPLANNED_KINDS_TEXT);
  }
  assert.equal(part4(main.system), UNPLANNED_KINDS_TEXT, `${kind}: main's part 4 is the live file's text`);
  rows.push({ kind: kind ?? 'no plan', allowed: allowed ? [...allowed].join(', ') : 'every (not narrowed)', p4main: part4(main.system).length, p4branch: part4(branch.system).length, sysMain: main.system.length, sysBranch: branch.system.length });
}
const md = [
  '# Release 174: part 4 of a planned request, each schema kind alone',
  '',
  `Question (matches no stored reference): "${QUESTION}"; balanced depth, no request seed; profile google-low; the Gemini author request as stepCall builds it. Main = release 173's tip 8cb5b165b; branch = feat/same-json-m3a-planned-174. Characters are JavaScript string lengths. Every planned row's branch request is byte-identical to M3a's (ed2c195b6); the no-plan row's is byte-identical to main's (asserted by part4-table.mjs).`,
  '',
  '| plan of kind | kinds its schema allows | part 4 main | part 4 branch | Gemini system message main | Gemini system message branch |',
  '|---|---|---|---|---|---|',
  ...rows.map(r => `| ${r.kind} | ${r.allowed} | ${fmt(r.p4main)} | ${fmt(r.p4branch)} | ${fmt(r.sysMain)} | ${fmt(r.sysBranch)} |`),
  '',
].join('\n');
writeFileSync(out, md);
log(md);
