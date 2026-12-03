// Build proposes a placement, then code writes and checks the program and its scene plan.
// Deterministic failures and teaching advice about the layout share one repair opportunity.
import { buildInputs } from './agents/interactive-blueprint/build/index.js';
import { checkBuilt } from '../../web/src/interact-build-frames.js';
import { blueprintLimitsOff, blueprintSourceBytes } from '../../web/src/interact-blueprint-limits.js';
import { planFromBlueprint } from '../../web/src/interact-blueprint-plan.js';
import { callOnce, pairsAsLists } from './interact-blueprint-design.js';
import { InteractModelError, schemaProblems } from './interact-model-adapters.js';
import { withoutBounds } from './explanation-fast-chain.js';
import BUILD_SCHEMA from './agents/interactive-blueprint/build/interactive-build-schema.schema.json' with { type: 'json' };
import { parseScenePlan } from '../../web/src/interact-plan.js';

// the schema sent: the reference schema with the one re-expression of Design (a no-op here) and the bounds the provider need not hold dropped; the answer is tested against the full schema below
export const buildResponseSchema = review => review
  ? { ...BUILD_SCHEMA, required: [...BUILD_SCHEMA.required, 'teachingReview'] }
  : BUILD_SCHEMA;
const sentSchema = review => withoutBounds(pairsAsLists(buildResponseSchema(review)));
function repairMessage(user, previous, problems, layoutAdvice) {
  const checks = problems.length
    ? `\n\nThe program found these problems while checking the placement:\n${problems.slice(0, 8).map((problem, k) => `${k + 1}. ${problem}`).join('\n')}`
    : '';
  const advice = layoutAdvice ? `\n\nTeaching review requests a layout revision. ${layoutAdvice}` : '';
  return `${user}\n\nYour previous build-schema:\n${previous}${checks}${advice}\n\nReturn the whole corrected build-schema. Address the checks and any layout advice.`;
}
const compact = checked => (checked ? { written: checked.written, bytes: checked.bytes ?? null, validate: checked.validate, frames: { ok: checked.frames.ok, firstSentence: checked.frames.firstSentence, passed: checked.frames.list.filter(entry => entry.ok).length, total: checked.frames.list.length }, dropped: checked.dropped, error: checked.error ?? null } : null);
const receipt = ({ raw, problems, checked, teachingReview }) => ({
  raw, problems, checks: compact(checked), ...(teachingReview ? { teachingReview } : {}),
});

async function attempt(ctx, blueprint, depth, { system, input, kind, calls, review }) {
  const answer = await callOnce(ctx, 'blueprint_build', kind, { system, schema: sentSchema(review), input });
  calls.push(answer.call);
  if (!answer.output) return { raw: answer.raw, problems: [`the build-schema was not usable: ${answer.error?.message ?? 'no answer'}`] };
  const bounds = schemaProblems(buildResponseSchema(review), answer.output);
  if (bounds.length) return { raw: answer.raw, output: answer.output, problems: [`the build-schema does not match its schema: ${bounds.slice(0, 5).join('; ')}`] };

  const { teachingReview, ...layout } = answer.output;
  const limitsOff = blueprintLimitsOff(ctx.env);
  const checked = await checkBuilt({ blueprint, buildSchema: layout, sourceBytes: blueprintSourceBytes(limitsOff) });
  const result = { raw: answer.raw, output: answer.output, checked, teachingReview };
  const sentences = [...new Set(checked.error ? [checked.error] : [...checked.validate.problems, ...checked.frames.list.filter(entry => !entry.ok && entry.sentence).map(entry => entry.sentence)])];
  if (!checked.written || !checked.validate.ok || !checked.frames.ok) return { ...result, problems: sentences };

  const plan = planFromBlueprint(blueprint, layout, depth, { limitsOff });
  plan.scene.runtime.catalogueHash = ctx.capabilities.catalogueHash;
  if (checked.yRange) plan.scene.data.yRange = checked.yRange;
  const parsed = parseScenePlan(plan, ctx.capabilities);
  if (!parsed.ok) {
    return { ...result, problems: parsed.problems.slice(0, 3).map(problem => `${problem.path ?? 'plan'}: ${problem.message}`), planRefused: true };
  }
  return { ...result, plan: parsed.value, problems: [] };
}

export async function buildCard(job, ctx, blueprint, designRecord) {
  const began = Date.now(), calls = [], build = { calls, repair: 'none', first: null, repairAttempt: null, final: null, seconds: 0, costUsd: 0, problems: [] };
  const done = () => { build.seconds = Math.round(Date.now() - began) / 1000; build.costUsd = calls.reduce((total, call) => total + (call.costUsd ?? 0), 0); designRecord.build = build; };
  const review = Boolean(blueprint.lesson.evidence);
  const teaching = review ? { question: job.prompt, learningGoal: designRecord.learningGoal ?? blueprint.lesson.goal, comparisons: designRecord.learningEvidence } : null;
  let inputs;
  try { inputs = await buildInputs(blueprint, teaching); } catch (error) { build.problems = [`the Build inputs could not be made: ${String(error.message).slice(0, 300)}`]; done(); return { stop: build.problems[0], record: build }; }
  build.measurements = inputs.measurements;
  const run = (input, kind) => attempt(ctx, blueprint, job.depth, { system: inputs.system, input, kind, calls, review });
  const first = await run(inputs.user, 'build');
  build.first = receipt(first);
  let final = first;
  const layoutAdvice = review && first.teachingReview?.verdict === 'revise_layout' ? first.teachingReview.reason : null;
  const hasPlacementProblems = first.problems.length > 0 && !first.planRefused;
  if ((hasPlacementProblems || layoutAdvice) && first.raw !== null) {
    let again;
    try {
      again = await run(repairMessage(inputs.user, first.raw, first.problems, layoutAdvice), 'repair');
    } catch (error) {
      // An optional repair can run out of calls, spend or time after the first placement passed.
      const refused = (error instanceof InteractModelError && error.code === 'spend_refused') || ['budget', 'deadline'].includes(error?.stopReason);
      if (!first.plan || !refused) throw error;
      again = { raw: null, problems: [error.message] };
    }
    build.repairAttempt = receipt(again);
    build.repair = again.plan ? 'fixed' : 'failed';
    if (again.plan || !first.plan) final = again;
  }
  build.problems = final.problems;
  if (!final.plan) {
    done();
    const problem = final.planRefused ? "the card's plan was refused" : 'the card could not be placed';
    return { stop: `${problem}: ${final.problems[0]}`, record: build };
  }
  build.final = final.output; build.checks = compact(final.checked);
  done();
  return { plan: final.plan, record: build };
}
