// Plan ranks controls against a learning goal and code keeps the best supported set. Design writes a Blueprint with
// those quantities and checks it before Build. Each stage gets one correction. The run record keeps the raw answers,
// the selected controls, the checker outputs and call accounting.
import { z } from 'zod';
import { FORM_LIMITS_OFF, LIMITS, providerSchema, quantitiesSchema as quantitiesForm } from '../../web/src/interact-blueprint.js';
import { issuesToProblems } from '../../web/src/interact-blueprint-form.js';
import { blueprintLimitsOff } from '../../web/src/interact-blueprint-limits.js';
import { checkBlueprint } from '../../web/src/interact-blueprint-check.js';
import { withoutBounds } from './explanation-fast-chain.js';
import { InteractModelError } from './interact-model-adapters.js';
import { blueprintEffort } from './interact-models.js';
import { priceUsage } from './pricing-registry.js';
import { blueprintPrompt, correctionMessage, quantitiesMessage, rankedDesignMessage, rankedQuantitiesCorrectionMessage, rankedQuantitiesPrompt } from './agents/interactive-blueprint/index.js';

export const BLUEPRINT_RECORD_VERSION = 2;
const MODEL = 'gemini-4-hydrogen', EFFORT = 'high'; // the Plan call's; the Design calls' is blueprintEffort (INTERACT_BLUEPRINT_DESIGN_EFFORT, owner 2026-12-02), and every call row says its own

// Spec 7.9, the one re-expression MVP 1 used (bench-blueprint.mjs pairsAsLists): Google refuses a tuple (`items: [a, b]`), so a pair is written as a two-item list whose items may be either; the checker tests each position.
export function pairsAsLists(node) {
  if (Array.isArray(node)) return node.map(pairsAsLists);
  if (!node || typeof node !== 'object') return node;
  const out = Object.fromEntries(Object.entries(node).map(([k, v]) => [k, pairsAsLists(v)]));
  if (Array.isArray(out.items)) { out.items = { anyOf: out.items }; delete out.additionalItems; }
  return out;
}
const blueprintSchema = limits => {
  const schema = providerSchema(limits), lesson = schema.properties.lesson;
  lesson.required = [...lesson.required, 'evidence'];
  return withoutBounds(pairsAsLists(schema));
};
const planText = z.string().min(1).max(LIMITS.goal);
const planForm = quantitiesForm.extend({
  learningGoal: planText,
  playbackReason: planText.nullable(),
  controlCandidates: z.array(z.strictObject({
    id: z.string().min(1).max(LIMITS.id),
    priority: z.enum(['required', 'useful', 'optional']),
    reason: planText,
  })).max(LIMITS.quantities[1]),
});
const planSchema = () => {
  const { $schema, ...schema } = z.toJSONSchema(planForm, { target: 'draft-7', io: 'input' });
  return withoutBounds(schema);
};

// Preserve the Plan's teaching order within each priority group. The historical benchmark uses its own dice arm.
function selectControls(candidates) {
  const required = candidates.filter(candidate => candidate.priority === 'required');
  const useful = candidates.filter(candidate => candidate.priority === 'useful');
  return [...required, ...useful].slice(0, LIMITS.inputs[1]);
}
function settle(given, selected) {
  const ids = new Set(selected.map(control => control.id));
  return {
    relationship: given.relationship,
    quantities: given.quantities.map(entry => (entry.role === 'control' && !ids.has(entry.id) ? { ...entry, role: 'fixed' } : entry)),
  };
}

// Hydrogen bills thinking as output and reports it beside completion_tokens, so output is the larger of completion_tokens and total - prompt (as /explain's chain and MVP 1 count it).
export function tokensOf(raw) {
  if (!raw || !Number.isSafeInteger(raw.prompt_tokens)) return null;
  const input = raw.prompt_tokens, completion = raw.completion_tokens ?? 0, billed = Math.max(completion, (raw.total_tokens ?? 0) - input), thinking = raw.completion_tokens_details?.reasoning_tokens ?? Math.max(0, billed - completion);
  return { input, thinking, output: billed - thinking, billed };
}
const costOf = tokens => { const priced = tokens && priceUsage({ provider: 'google', model: MODEL, tier: 'standard', quantities: { input: tokens.input, output: tokens.billed, cache_read: 0 } }); return priced ? priced.micros / 1e6 : null; };

// One model call through the job's admitted adapter (ctx.interact). -> { output, raw (the message text exactly as returned, when the provider answered), error, call (the row of the record) }.
export async function callOnce(ctx, role, kind, args) {
  const began = Date.now(); let done = null, error = null;
  try { done = await ctx.interact(role, args); } catch (e) { if (!(e instanceof InteractModelError) || e.code === 'spend_refused') throw e; error = e; }
  const answer = done ?? error, tokens = tokensOf(answer?.usage?.raw ?? null);
  // The adapter also checks the answer against the sent schema, including string lengths, which MVP 1 left to the checker (a sentence the correction can act on). An answer it refuses on its schema alone, that parses as one JSON object, goes to the checker as it was
  // returned; truncation, refusal, fenced or malformed text stay failed calls. The refusal is kept in the call's row.
  let output = done?.output ?? null, refusal = null;
  if (error?.code === 'schema_mismatch' && typeof answer.raw === 'string') {
    try { const parsed = JSON.parse(answer.raw); if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) { output = parsed; refusal = `${error.code}: ${String(error.message).slice(0, 400)}`; error = null; } } catch { /* not JSON: the call stays failed */ }
  }
  return { output, raw: answer?.raw ?? null, error,
    call: { kind, role, effort: blueprintEffort(role, ctx.env), ok: !error, ...(refusal ? { adapterRefusal: refusal } : {}), seconds: (Date.now() - began) / 1000, finish: answer?.stopReason ?? answer?.stopRaw ?? null, served: answer?.served?.model ?? null, tokens, costUsd: error?.code === 'unknown_outcome' ? null : costOf(tokens),
      ...(error ? { error: `${error.code}: ${String(error.message).slice(0, 400)}`, ...(error.problems ? { adapterProblems: error.problems.slice(0, 12) } : {}) } : {}) } };
}
const refused = (error, what) => ({ ok: false, failed: 1, problems: [{ check: 1, path: '', message: `${what} was not usable: ${error?.message ?? 'no answer'}` }], measured: null });
async function checked(answer, settled, limitsOff = false) {
  try { return await checkBlueprint(answer, { seeded: settled, limitsOff, requireLearningEvidence: true }); } catch (e) { return { ok: false, failed: 0, problems: [{ check: 0, path: '', message: `the checker could not run: ${String(e?.message ?? e).slice(0, 300)}` }], measured: null, checkerError: true }; }
}

// The first call's answer is the part of the blueprint the Design call must copy exactly (check 2), so a limit it breaks can never be fixed later: check 1 would want it shorter and check 2 unchanged (job ej_89e4480162a445d4b52446f4c55e2eea: a 41 character formula,
// limit 40; 137 s and $0.26 of Design for nothing). It is tested here against the same form and in the same sentences as check 1 (the adapter's own refusal is not relied on). -> { ok, problems }
// No rule on what a formula draws (owner, 2026-11-24: a formula is not limited by the card's boxes, the card makes room for it): its limit is the form's, 200 characters, the engine's own.
export function planCheck(output) {
  const parsed = planForm.safeParse(output);
  if (!parsed.success) return { ok: false, problems: issuesToProblems(output, parsed.error.issues).map(problem => problem.message) };

  const { quantities, controlCandidates, playbackReason } = parsed.data;
  const problems = [];
  const quantityIds = new Set(), controls = new Set();
  for (const { id, role } of quantities) {
    if (quantityIds.has(id)) problems.push(`Quantity "${id}" is repeated. Use a unique id for each quantity.`);
    quantityIds.add(id);
    if (role === 'control') controls.add(id);
  }
  const ranked = new Set();
  for (const { id } of controlCandidates) {
    if (ranked.has(id)) problems.push(`Control "${id}" is ranked twice. Give it one priority and reason.`);
    if (!controls.has(id)) problems.push(`Ranked control "${id}" must name a quantity with role "control".`);
    ranked.add(id);
  }
  for (const id of controls) {
    if (!ranked.has(id)) problems.push(`Rank control "${id}" and explain what visible comparison it lets the learner make.`);
  }
  if (controlCandidates.filter(candidate => candidate.priority === 'required').length > LIMITS.inputs[1])
    problems.push(`The card supports at most ${LIMITS.inputs[1]} required controls. Narrow the learning goal to a comparison that fits those controls.`);
  if (!controlCandidates.some(candidate => candidate.priority !== 'optional') && playbackReason === null)
    problems.push('Give the learner a useful control or state what meaningful sequence playback will show.');
  return { ok: problems.length === 0, problems };
}
// Every given string is trimmed before the check and before settle, so Design is given (and copies) the trimmed text. A formula with a trailing space is measured as plain text by textWidth (T = 2\pi\sqrt{L/g} is 99 px, with a trailing space 183 px), so Build would be told a wrong width.
// The record keeps the answer exactly as returned (quantities.raw); the settled relationship and quantities are the trimmed ones.
export const trimGiven = value => (typeof value === 'string' ? value.trim() : Array.isArray(value) ? value.map(trimGiven) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, trimGiven(entry)])) : value);

export async function blueprintDesign(job, ctx) {
  const depth = job.depth, began = Date.now(), calls = [], limitsOff = blueprintLimitsOff(ctx.env);
  const designEffort = blueprintEffort('blueprint_design', ctx.env);
  const record = {
    kind: 'blueprint', version: BLUEPRINT_RECORD_VERSION, jobId: job.id, prompt: job.prompt, depth, model: MODEL, effort: EFFORT,
    ...(designEffort !== EFFORT ? { designEffort } : {}),
    ...(limitsOff ? { limits: 'off' } : {}),
    quantities: null, learningGoal: null, playbackReason: null, controlSelection: null, settled: null, planChecks: null,
    blueprint: { first: null, corrected: null, final: null }, checks: { first: null, corrected: null },
    passed: false, problems: [], calls, seconds: 0, costUsd: 0,
  };
  const end = (problems, final = null) => { record.problems = problems; record.seconds = Math.round(Date.now() - began) / 1000; record.costUsd = calls.reduce((t, c) => t + (c.costUsd ?? 0), 0); return { blueprint: record, final }; };
  const pass = (phase, answer) => {
    record.passed = true;
    record.blueprint.final = phase;
    record.learningEvidence = record.checks[phase].measured?.learningEvidence ?? null;
    return end([], answer.output);
  };

  // The first call, and its one correction when the answer breaks a limit of the form (only when the provider answered). quantities.raw is the answer that was used; first and corrected are kept as blueprint.first and blueprint.corrected are; planChecks as checks are.
  const firstPlan = quantitiesMessage(job.prompt, depth), askPlan = async input => { const answer = await callOnce(ctx, 'blueprint_quantities', 'quantities', { system: rankedQuantitiesPrompt(depth), schema: planSchema(), input }); if (answer.output) answer.output = trimGiven(answer.output); return answer; };
  const unusable = (answer, which) => [`the ${which}quantities answer was not usable: ${answer.error?.message ?? 'no structured answer'}`];
  let q = await askPlan(firstPlan);
  calls.push(q.call); record.quantities = { raw: q.raw, first: { raw: q.raw }, corrected: null, final: 'first' }; record.planChecks = { first: null, corrected: null };
  if (!q.output) return end(unusable(q, ''));
  record.planChecks.first = planCheck(q.output);
  if (!record.planChecks.first.ok) {
    if (q.raw === null) return end(record.planChecks.first.problems);
    const fixed = await askPlan(rankedQuantitiesCorrectionMessage(firstPlan, q.raw, record.planChecks.first.problems)); calls.push(fixed.call);
    record.quantities.corrected = { raw: fixed.raw }; record.quantities.raw = fixed.raw;
    if (!fixed.output) return end(unusable(fixed, 'corrected '));
    record.planChecks.corrected = planCheck(fixed.output);
    if (!record.planChecks.corrected.ok) return end(record.planChecks.corrected.problems); // no Design call on an answer it cannot copy
    q = fixed; record.quantities.final = 'corrected';
  }
  const { learningGoal, playbackReason, controlCandidates } = q.output;
  const selected = selectControls(controlCandidates);
  record.learningGoal = learningGoal;
  record.playbackReason = playbackReason;
  record.controlSelection = { candidates: controlCandidates, selected };
  record.settled = settle(q.output, selected);

  const first = rankedDesignMessage(job.prompt, depth, record.settled, learningGoal, playbackReason, selected), formLimits = limitsOff ? FORM_LIMITS_OFF : undefined;
  const ask = input => callOnce(ctx, 'blueprint_design', 'blueprint', { system: blueprintPrompt(depth, formLimits), schema: blueprintSchema(formLimits), input });
  const b1 = await ask(first); calls.push(b1.call); record.blueprint.first = { raw: b1.raw };
  record.checks.first = b1.output ? await checked(b1.output, record.settled, limitsOff) : refused(b1.error, 'The answer');
  if (record.checks.first.ok) return pass('first', b1);
  if (record.checks.first.checkerError) return end(record.checks.first.problems.map(problem => problem.message)); // the checker failing is not the model's fault: no correction

  // one correction, only when the provider answered (a call that failed without an answer says the same again)
  if (b1.raw === null) return end(record.checks.first.problems.map(problem => problem.message));
  const b2 = await ask(correctionMessage(first, b1.raw, record.checks.first.problems.map(problem => problem.message))); calls.push(b2.call); record.blueprint.corrected = { raw: b2.raw };
  record.checks.corrected = b2.output ? await checked(b2.output, record.settled, limitsOff) : refused(b2.error, 'The corrected answer');
  if (record.checks.corrected.ok) return pass('corrected', b2);
  return end(record.checks.corrected.problems.map(problem => problem.message));
}
