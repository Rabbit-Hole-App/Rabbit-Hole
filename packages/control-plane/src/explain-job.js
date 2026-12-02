// /explain v2 durable job (EXP-T12 slice 2; plan v2.1 sections 3.4 and 4). One Durable Object per canvas (ExplainJobs,
// idFromName(boardId)), following CadJobs (request fence, short locked mutations, alarm-driven stages, call ledger, Stop)
// and LearnVideos (durable Stop, unknown acceptance never resent, platform-paid renders recorded apart).
//
// Stages: queued -> [preparing -> awaiting_approval] -> authoring -> validating -> rendering -> reviewing -> ready (the bracket is
// every new request's since 2026-10-29; only an in-threshold Edit and a direct job stored before then skip it), with
// repairing -> validating for at most EXPLAIN_LIMITS.correctionRounds rounds across all gates; failed and cancelled are terminal.
// The stage work (brief, author, compile, render, review, repair) is a pipeline injected at construction (explainPipeline by
// default, T16-T19's stages); the whole route is off unless EXPLAIN_V2_ENABLED is 'true'.
//
// /interact scene-plan flow (docs/features/interact.md, INT-02/INT-03): a job created while INTERACT_SCENE_PLAN_ENABLED is 'true' (and not an
// Edit of a delivered card) records its flow, model profile id/hash and prompt versions at creation and keeps them for life. It replaces
// preparing with queued -> design_authoring -> design_reviewing -> design_revising -> design_verifying (a follow-up review loops back to
// design_reviewing only when interact-design.js says so) -> awaiting_approval, publishes the validated plan as the signed proposal, and
// approves only the exact current final plan. After Generate the same durable stages carry the new build (interact-job.js): authoring = the build_author call and
// the trusted validation, validating = the stored candidate is still the composition's, rendering = every planned state captured through the existing render
// service and checked against the plan, reviewing = the independent rendered review, repairing = one build_repair call; the correction rounds (three) are shared.
// The accepted result keeps the main and supporting artifacts and the compiled CardComposition (kind 'interact'). Legacy jobs never enter any of this.
//
// Money: every model call is admitted on its own by spendTransport (the existing ledger), under one stable usage action per
// job phase (preparation, generation) so the learner sees one action; review calls are kind evaluation. Before generation
// starts (and before each Retry), the full generation worst case (explain-policy.js) must fit the learner's available
// allowance, else nothing starts. shortcut: that is a check, not a hold (a hold plus per-call admission would count twice in
// HELD_SUM), so concurrent spending elsewhere can still refuse a later call; the job then stops with an allowance reason and
// keeps its spec. Upgrade when the ledger can admit calls against a parent hold.
import { repositoryIdentity } from './repositories.js';
import { authorizedBoardApp } from './learn-board.js';
import { tutorImageContext } from './learn-image-context.js';
import { EXPLAIN_REFS, boundEvidence, learnerSources, mergeRefs, resolveEditRefs } from './explain-context-refs.js';
import { anthropic } from './ask.js';
import { costUsd, MESSAGE_LIMIT } from './learn-models.js';
import { spendTransport, spendEnforced, platformCaps } from './learn-spend.js';
import { withSpendUsage } from './interact-model-adapters.js';
import { refusalBody } from './learn-spend-ledger.js';
import { withUsage, withSystemUsage, noteUsageIdentity, usagePayer, usageTotals, recordMedia, finishAction, toMicros } from './learn-usage.js';
import { allowanceFor } from './learn-entitlement.js';
import { sha256Hex } from './learn-grade-jev.js';
import { consumeProposal, envelopeFor, proposalRecord, proposalState, publishRevision, signProposal, verifyProposal } from './generation-proposal.js';
import { blockedBody, referencesKey, resolveReferences } from './generation-review-refs.js';
import { isReviewProposal } from '../../web/src/generation-review.js';
import { needsPreparation, prepareStage } from './explain-brief.js';
import { BLUEPRINT_ROLES, INTERACT_DESIGN_KIND_SETTING, INTERACT_LIMITS, INTERACT_POLICY_VERSION, callInteractRole, interactAdapters, interactCallKind, interactFlowEnabled, interactJobProfile, interactPhase, interactProfileFor, interactProfileHash, interactReservation, roleBoundMicros } from './interact-models.js';
import { designPinOf, pinnedDesignCall, pinnedFixtureId } from './interact-design-pin.js';
import { SCRIPTED_PROFILE, scriptedBuildAdapter, scriptedBuildAllowed } from './interact-scripted.js';
import { BLUEPRINT_FAILED_MESSAGE, DESIGN_BOUNDS, DESIGN_PUBLIC_STATE, DESIGN_ROLE_KEY, DESIGN_STAGES, approvalHashOf, designCapabilities, designPipeline, designPromptContracts, freshDesign, isBlocking, modeToPresentation, runtimeProblems } from './interact-design.js';
import { descriptionFitProblems, parseScenePlan, planHash as scenePlanHash } from '../../web/src/interact-plan.js';
import { descriptionFit as estimateDescriptionFit } from '../../web/src/interact-description-fit.js';
import { verifyComposition } from '../../web/src/interact-composition.js';
import { captureCardFor, interactBuildPipeline, reviewMode } from './interact-job.js';
import { templateGate } from './interact-template.js';
import { clockMs, round1 } from './interact-checks.js';
import { benchJudge } from './interact-bench.js';
import { ledgerRow } from './interact-ledger.js';
import { canonicalJson } from '../../web/src/explain-contract.js';
import { capabilityGap } from './explain-author.js';
import { authorStage, selectExamples, specFacts, validateProgramStage, validateStage } from './explain-author.js';
import { PROGRAM_LIMITS, artifactIntact, draftOf, programEnabled, programExecution, programFacts, programReference } from './explain-program.js';
import { REVIEW_LIMITS, reviewCaptures, traceBytes } from './explain-review.js';
import * as explainRender from './explain-render.js';
import { learnMedia } from './learn-storage.js';
import { recordRound, programHashOf, resolveVersion } from './explain-history.js';
import { allowedRepairs, defectKeys, programRepairable, presentationFix, programRepairStage, repairStage } from './explain-repair.js';
import { DEFAULT_DEPTH, validDepth } from './chat-depth.js';
import { readDepth } from './learn-user-settings.js';
import { EXPLAIN_LIMITS, EXPLAIN_POLICY_VERSION, REQUEST_CLASSES, ExplainPolicyError, callExplainRole, checkExplainRequest, explainReservation,
  explainRequest, newTiming, markTiming, beginStage, countStage, endStage, timingSummary } from './explain-policy.js';
import { logJobFailure } from './job-failure-log.js';
import { archiveExplanation } from './learn-storage.js';

const PREFIX = '/api/learn/explain/jobs';
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const fail = (message, status = 400, code = null) => Object.assign(new Error(message), { status, ...(code ? { code } : {}) });
const KEY = /^[A-Za-z0-9_-]{8,128}$/;
const TERMINAL = new Set(['ready', 'failed', 'cancelled']);
const CHAIN_MAX_HOPS = 16, CHAIN_BUDGET_MS = 20000; // INTERACT_CHAIN: at most this many stages, and this much wall time, per alarm
// INTERACT_CHAIN=on: the recovery alarm armed before each stage (a terminated isolate resumes there) is short, because a stage that makes no model call finishes in well under a second; a stage that awaits a model call keeps 30 s
// (the Opus design runs for minutes). The alarm handler is not reentrant (advance() is called only from alarm() and chain()), so a short recovery alarm never starts a stage that is still running in a live isolate.
const CHAIN_RECOVERY_MS = 5000, MODEL_STAGES = new Set(['preparing', 'design_authoring', 'design_reviewing', 'design_revising', 'reviewing', 'repairing']);
export function chainRecoveryMs(env, job) {
  const n = Number(env.INTERACT_CHAIN_RECOVERY_MS), ms = Number.isFinite(n) && n >= 1000 && n <= 30000 ? n : CHAIN_RECOVERY_MS;
  const model = job.inFlight || MODEL_STAGES.has(job.stage) || (job.stage === 'authoring' && !templateGate(env, job.design?.plan)?.ok); // a model build calls build_author
  return model ? 30000 : ms;
}
// Card archive for v2 jobs (AR-2; AR-1 is learn-storage.js archiveExplanation, the same path and the same record keys as the /api/learn/artifact cards). One record per
// terminal transition of an attempt: the whole job (capture bytes and the owner's email left out) and its result:<resultId> object. The v2 flow selects no library references and
// runs no planner: references [], shapeId null and plannerKind null say so; the scene plan exists only on an /interact job (design.plan). Never the email: only the user id.
export const archiveRecord = (env, job, result) => {
  const { owner, captures, ...rest } = job;
  const email = owner?.email;
  const models = {};
  for (const c of job.calls || []) if (c.requested || c.served) models[c.role] = { requested: c.requested ?? null, served: c.served ?? null };
  const record = {
    id: job.attempt > 1 ? `${job.id}.a${job.attempt}` : job.id, at: new Date(job.createdAt).toISOString(), ms: Math.max(0, (job.updatedAt || Date.now()) - job.createdAt),
    release: env.RELEASE_SHA ?? null, userId: owner?.userId ?? null, app: job.app ?? null, board: job.board ?? null, flow: 'v2', attempt: job.attempt,
    request: { class: job.requestClass, prompt: job.prompt, hasContext: Boolean(job.context), depth: job.depth ?? null, source: job.source ?? null, cardId: job.cardId, baseRevision: job.baseRevision ?? null, interact: Boolean(job.flow) },
    plan: job.design?.plan ?? null, plannerKind: null, references: [], shapeId: null, profile: job.flow?.profile ?? null, models, counts: job.counts, round: job.round,
    outcome: job.stage, stopReason: job.stopReason ?? null, failure: job.failure ?? null,
    job: { ...rest, owner: { org: owner?.org ?? null, userId: owner?.userId ?? null }, captures: (captures || []).map(({ data: _bytes, ...capture }) => capture) },
    result: result ? { ...result, ...(result.owner ? { owner: { org: result.owner.org ?? null } } : {}) } : null,
  };
  // Defence in depth: any other copy of the owner's address (a message, a source) is replaced, whatever field it sits in.
  return email ? JSON.parse(JSON.stringify(record).split(email).join('[email]')) : record;
};
// Where the request came from (CapabilityDecision.source): explicit /explain, the picker, a command-bearing Ctrl+K, a
// submitted suggestion, the shared router, or the Tutor's chosen tool.
const SOURCES = ['explicit', 'picker', 'command', 'suggestion', 'classified', 'tutor'];
const KIND = { brief: 'generation', author: 'generation', review: 'evaluation', repair: 'repair' };
const JOBS_KEPT = 50; // per canvas; older terminal jobs are pruned (their card already holds its saved result)
const jobKey = id => `job:${id}`;
const hex = () => crypto.randomUUID().replaceAll('-', '');
export const explainEnabled = env => env.EXPLAIN_V2_ENABLED === 'true';
export const EXPLAIN_DISABLED = 'Explanations are not available here yet.';
// Task 9.2: an accepted result's private provenance. The records it was made from, without their excerpts (the location, revision
// and hash name what was read), and the sources an Edit of it reads again under the learner's access then: at most one read's
// EXPLAIN_REFS, the ones this result has evidence from first, so lineage cannot grow edit by edit. A source left out here was
// not read for this result (evidence is at most 16 records) and was already reported to it as not read.
const provenanceOf = job => ({ evidence: (job.evidence || []).map(record => record.id).slice(0, 64), records: (job.evidence || []).map(({ excerpt: _text, ...record }) => record),
  sources: [...(job.context?.refs || [])].sort((a, b) => !!b.evidence - !!a.evidence).slice(0, EXPLAIN_REFS)
    .map(({ sourceId, kind, name, version, range, status, evidence }) => ({ sourceId, kind, name, version: version ?? '', range: range ?? null, ...(status ? { status } : {}), ...(evidence ? { evidence } : {}) })) });

// The capability's stages: author and validate (T17, explain-author.js), render and review (T18, Lane D's explain-render.js
// renderStates and explain-review.js reviewCaptures, through the adapters below), repair (T19, explain-repair.js).
// Preparation: the sourced brief (T16, explain-brief.js).

// Render: every part, admitted control state and named step, light and dark where the round's captures allow, as one manifest
// reserved before rendering. PNGs go to LEARN_MEDIA under the job (renderStates); the job keeps keys and hashes, not bytes.
// deps.render defaults to Lane D's explain-render.js: renderStates drives Browser Rendering (env.BROWSER, @cloudflare/puppeteer,
// keep_alive 10 s) on the render entry served from this Worker's own assets (env.ASSETS, render/scene.html in every build),
// with request interception that serves only that entry and its built /static/ files. Tests inject launch or browser.
// A deployment without BROWSER says rendering is unavailable and keeps the compiled result for Retry rendering.
export const renderStage = ({ render = explainRender, ...deps } = {}) => async (job, ctx) => {
  if (!ctx.env?.BROWSER && !deps.launch && !deps.browser) throw Object.assign(fail('Rendering explanations is not available here yet.', 503, 'render_unavailable'), { category: 'renderer' });
  const { captureManifest, programCaptureManifest, renderStates, reserveRound } = render;
  const program = job.artifact;
  const scene = job.compiled?.scene;
  // Every part, admitted control state and named step (EXP-T18 per-step review, r2-contract.md section 4), within the
  // round's reservation; a card with more distinct frames than one review covers is refused, never trimmed.
  let manifest;
  const reserved = reserveRound({ cap: EXPLAIN_LIMITS.render.capturesPerRound });
  try { manifest = program ? await programCaptureManifest(program, { reserved }) : await captureManifest(scene, { reserved }); }
  catch (error) {
    if (error.code !== 'over_budget') throw error;
    throw Object.assign(fail('This explanation has more steps or settings than one check can cover. Edit the request to use fewer.', 422, 'over_budget'), { category: 'budget', stopReason: 'unsupported_repair' });
  }
  // A stateful program's buttons and selections are checked too: one whose captures leave no room for a transition is never reviewed as if they were.
  const transitions = manifest.coverage?.transitions;
  if (transitions?.declared && !transitions.sampled) return { problems: [`the playback captures leave no room in one review to check the ${transitions.declared} buttons or selections: use a shorter playback or none`], category: 'spec', repairable: true };
  let out;
  try { out = await renderStates(ctx.env, program ? { program } : job.compiled, manifest, { jobId: job.id, ...deps, interact: true }); }
  catch (error) {
    // The program ran and failed: a repairable problem for the program (stable code, bounded diagnostic), not a render outage.
    // A capture that never finished: the program held the page (its own run is interrupted inside the engine, so a blocked page is the
    // program's doing, not an outage). The session was closed and a fresh one is used for the repaired program; no render is billed.
    // The host's own setup (or the interpreter itself) failed on the page: not the program's doing, so it is a render failure, never repair.
    // The job stops at rendering with Retry rendering offered (same candidate, no new round); platform compute is accounted as for any render failure.
    const platform = error.code === 'program_error' && ['setup', 'engine'].includes(error.program?.phase);
    // A program's captures over the round's pixel reservation are a deterministic fact of this candidate (its size), never a render outage:
    // Retry rendering would fail the same way, so it goes to bounded repair with the measured reason. The reservation is not raised.
    if (program && error.code === 'over_budget') return { problems: [`the review captures of this program are too large for one review (${String(error.message).slice(0, 160)}): use a smaller viewport, at most ${PROGRAM_LIMITS.viewportPixels} pixels (for example 1120 x 860)`], category: 'spec', repairable: true };
    if (program && error.code === 'capture_timeout') return { problems: ['running the program did not finish within the capture time limit (runtime_limit): the page stopped answering; write a lighter program'], runtime: { code: 'runtime_limit', phase: 'capture' }, category: 'spec', repairable: true };
    if (error.code === 'program_error' && !platform) return { problems: [`running the program failed (${String(error.program?.code || 'runtime_error').slice(0, 40)}${programWhere(error.program)}): ${String(error.program?.diagnostic || 'no detail').slice(0, 300)}`], runtime: { code: error.program?.code, phase: error.program?.phase, ms: error.program?.ms }, category: 'spec', repairable: true };
    throw Object.assign(fail(`The explanation could not be rendered (${platform ? `runtime_${error.program.phase}` : error.code || 'render_failed'}). Retry rendering.`, 503, platform ? `runtime_${error.program.phase}` : undefined), { category: 'renderer' });
  }
  // The review reads every trace whole and refuses traces over its limit; legal quantities across the captures can still exceed it, so the
  // program is told the measured size now, before any review is spent, and repairs it within the correction rounds like any runtime problem.
  if (program) {
    const size = traceBytes(reviewTraces(out.captures)), limit = REVIEW_LIMITS.traceBytes, n = out.captures.length;
    const most = Math.max(...out.captures.map(c => Object.keys(c.trace?.quantities || {}).length));
    if (size > limit) return { problems: [`the execution traces of the ${n} captures are ${size} bytes, over the review limit of ${limit} bytes: return fewer quantities or shorter quantity names (now up to ${most} per capture); keep each capture's trace under about ${Math.floor(limit / n)} bytes`], category: 'spec', repairable: true, renders: out.captures.map(() => ({ ok: true })) };
  }
  // A program's coverage (what was sampled and what was not) is bound to the artifact hash it was computed for.
  return { captures: out.captures.map(({ png, ...capture }) => ({ ...capture, compiledHash: out.compiledHash, mediaType: 'image/png' })), renders: out.captures.map(() => ({ ok: true })), ...(program ? { coverage: { compiledHash: out.compiledHash, ...manifest.coverage } } : {}) };
};
// The traces block the reviewer receives: one per capture, in capture order.
const reviewTraces = captures => captures.map(({ id, trace }) => ({ id, ...trace }));
// The runtime's phase and elapsed time when the page reported them (untrusted: only a known phase and a number are repeated).
const programWhere = program => {
  const parts = [['load', 'evaluate', 'initialize', 'reduce', 'serialize', 'engine'].includes(program?.phase) && `phase ${program.phase}`, Number.isFinite(program?.ms) && `${Math.round(program.ms)} ms`].filter(Boolean);
  return parts.length ? `; ${parts.join(', ')}` : '';
};
const base64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
// The spec's title is not drawn (the card's header shows the learner's request), so it is not a fact the pixels must show:
// live runs r2b/r3/r4 had the reviewer fail cards for a missing title.
// Review: every capture's actual pixels (read back from LEARN_MEDIA), the request, evidence and the spec's facts, through the
// job's admitted explain_review call. -> what apply and repair read: accepted, findings, whether the spec can fix them.
export async function reviewStage(job, ctx) {
  const captures = await Promise.all((job.captures || []).map(async capture => {
    if (typeof capture.data === 'string') return capture;
    const object = capture.key && await learnMedia(ctx.env)?.get(capture.key);
    return object ? { ...capture, data: base64(new Uint8Array(await object.arrayBuffer())) } : capture;
  }));
  let out;
  try { out = await reviewCaptures({ request: job.prompt, compiledHash: captures[0]?.compiledHash, facts: job.artifact ? programFacts(job.artifact.manifest) : specFacts({ ...job.spec, title: null }), evidence: job.evidence || [], captures,
    ...(job.artifact ? { program: { ...draftOf(job.artifact), traces: reviewTraces(captures),
      // Only the coverage computed for exactly the captures being reviewed; one from an earlier or replaced artifact is not shown.
      ...(job.coverage && job.coverage.compiledHash === captures[0]?.compiledHash ? { coverage: job.coverage } : {}) } } : {}) }, { callRole: ctx.call }); }
  catch (error) { if (error.cause) throw error.cause; throw Object.assign(fail(`The explanation could not be reviewed (${error.code || 'review_failed'}).`, 503), { category: error.code === 'missing_pixels' ? 'renderer' : 'spec' }); }
  const findings = out.captures.flatMap(capture => capture.findings), serious = findings.filter(f => f.severity !== 'minor');
  return { accepted: out.accepted, findings, repairable: job.artifact ? programRepairable({ findings }) : allowedRepairs({ findings }).length > 0, category: serious[0]?.category || 'spec', imagesReviewed: captures.length };
}
// The stages of a new-flow job after Generate run interact-job.js (ctx.build is set only for those); everything else is the legacy pipeline. deps.buildScene is a
// test seam that returns the legacy shape (a program or a spec) and keeps the legacy stages after it.
const legacyRender = renderStage();
export const explainPipeline = Object.freeze({ ...designPipeline, buildScene: (job, ctx) => (ctx.build ? interactBuildPipeline.buildScene(job, ctx) : ctx.buildScene(job, ctx)), prepare: prepareStage, author: authorStage,
  validate: (job, ctx) => (ctx.build ? interactBuildPipeline.validate(job, ctx) : job.program ? validateProgramStage(job, ctx) : validateStage(job, ctx)),
  render: (job, ctx) => (ctx.build ? interactBuildPipeline.render(job, ctx) : legacyRender(job, ctx)),
  review: (job, ctx) => (ctx.build ? interactBuildPipeline.review(job, ctx) : reviewStage(job, ctx)),
  repair: (job, ctx) => (ctx.build ? interactBuildPipeline.repair(job, ctx) : job.artifact || job.program ? programRepairStage(job, ctx) : repairStage(job, ctx)) });
const BUILD_STAGES = ['authoring', 'validating', 'rendering', 'reviewing', 'repairing'];

// Learner-facing view: credits, never dollars; no prompt, findings, spec or private diagnostics.
const credits = micros => Math.ceil((micros || 0) / 10000);
// The step a running blueprint job is on (owner, 2026-11-24: the pending card's bar), derived from what the job already stores: its stage and the calls of this attempt (each is saved with status running when it starts).
// The step key only, never a role id or a model name. Plan: no blueprint call yet or the quantities call; design: the design call (its checks and correction included); build: the build call while it runs;
// check: the build call has ended, or the stage is one that only follows it. correcting: the call in flight is the second of its role in this attempt (the design correction, the build repair).
const BLUEPRINT_STEP = { blueprint_quantities: 'plan', blueprint_design: 'design', blueprint_build: 'build' };
const CHECK_STAGES = new Set(['design_verifying', 'authoring', 'validating']);
export function designStepOf(job) {
  if (job.flow?.designKind !== 'blueprint') return null;
  const mine = job.calls.filter(c => c.attempt === job.attempt && BLUEPRINT_STEP[c.role]), last = mine.at(-1);
  const step = CHECK_STAGES.has(job.stage) || (last?.role === 'blueprint_build' && last.status !== 'running') ? 'check' : last ? BLUEPRINT_STEP[last.role] : 'plan';
  return { step, correcting: last?.status === 'running' && mine.filter(c => c.role === last.role).length > 1 };
}
export function publicExplainJob(job) {
  const settled = job.calls.reduce((t, c) => t + (c.costMicros || 0), 0);
  return {
    id: job.id, version: 1, boardId: job.boardId, cardId: job.cardId, requestClass: job.requestClass, stage: job.stage, attempt: job.attempt,
    terminal: TERMINAL.has(job.stage), round: job.round, stopReason: job.stopReason, failure: job.failure,
    recovery: recoveryOf(job), usage: { credits: credits(settled), unknown: job.calls.some(c => c.status === 'unknown') },
    // The brief without its verbatim request: the prompt stays private to the job (the Chat card shows it from the signed proposal).
    result: job.result, ...(job.sourceRef ? { sourceRef: job.sourceRef } : {}), ...(job.brief ? { brief: { ...job.brief, request: undefined }, briefHash: job.briefHash } : {}),
    // Stage timing (plan 3.6): durations and counts only, the measurements T22 and the targets use.
    timing: timingSummary(job.timing), createdAt: job.createdAt, updatedAt: job.updatedAt,
    // The new flow's public state in the learner's words (INT-03-C10); the real stage above stays in diagnostics.
    ...(job.flow ? { flow: { version: job.flow.version }, designState: DESIGN_PUBLIC_STATE[job.stage] ?? null, designRevision: job.design.rev } : {}),
    ...(job.flow?.designKind === 'blueprint' ? { designStep: designStepOf(job) } : {}),
  };
}
// The validated final plan and its provenance, on the authenticated job route only (never in a list or a public view): what Chat reviews and
// what Generate consumes. null until the design is closed.
export const scenePlanView = job => {
  const d = job.design, last = d.reviews.at(-1);
  return d.finalHash ? { version: 1, hash: d.finalHash, revision: d.rev, plan: d.plan, open: d.open, carried: d.carried, fit: d.fit ? { styleVersion: d.fit.styleVersion } : null,
    review: last ? { verdict: last.verdict, scores: last.scores, reviews: d.reviews.length, revisions: d.revisions.length } : null } : null;
};
// What the signed proposal shows and carries for a new-flow job, computed from the validated plan alone; approve compares the presented proposal with this.
const line = (value, max = 300) => String(value).replace(/\s+/g, ' ').trim().slice(0, max);
export const planProposalFields = job => {
  const d = job.design, plan = d.plan;
  return { command: 'explain', title: line(plan.title, 120), description: plan.cardDescription, settings: { presentation: modeToPresentation(plan.mode.kind) }, source_refs: [],
    // ponytail: assumptions and limitations are shown as lines of at most 300 characters; the full text stays in the plan.
    assumptions: plan.assumptions.map(a => line(a)).filter(Boolean).slice(0, 20),
    limitations: [...(job.context?.refs || []).filter(r => r.note).map(r => line(`${r.name}: ${r.note}.`)), ...plan.limitations.map(a => line(a)), ...d.open.map(text => line(`Open question: ${text}`))].filter(Boolean).slice(0, 20),
    // brief_hash is kept equal to the plan hash so a client that still reads it keeps working.
    input: { org: job.owner.org, app: job.app, job: job.id, brief_hash: d.finalHash, scene_plan_version: 1, scene_plan_hash: d.finalHash, profile_hash: job.flow.profile.hash, runtime_binding_hash: d.runtimeHash,
      approval_hash: d.approvalHash, plan_revision: d.rev, board: job.boardId, revision: job.revision, generation_reserve_micros: job.reservation.generationMicros, request: job.prompt.slice(0, 500) } };
};
// The private record of a run (spec, findings, candidates, calls, capture keys), for the owner's own verification runs only.
// designFixture: the resolved pinned plan (toss-standard), not the family, so the ledger's fixture column names the card.
const explainDiagnostics = (job, designFixture = null) => ({ spec: job.spec, request: { prompt: job.prompt, depth: job.depth }, ...(job.design?.fast ? { designFast: job.design.fast } : {}), ...(job.program ? { program: job.program, artifact: job.artifact && { ...job.artifact, source: undefined, sourceBytes: job.artifact.source.length } } : {}), ...(job.coverage ? { coverage: job.coverage } : {}), ...(job.history ? { history: job.history, historyDropped: job.historyDropped || 0 } : {}), findings: job.findings, candidates: job.candidates || [], settings: job.settings,
  calls: job.calls, captures: (job.captures || []).map(({ data: _bytes, ...capture }) => capture), counts: job.counts, timing: job.timing,
  ...(job.bench ? { bench: job.bench } : {}),
  ...(job.flow && job.approval ? { ledger: ledgerRow({ ...job, plan: job.design?.plan, planHash: job.design?.finalHash, designFixture }) } : {}) });

// Only the actions that can run now (plan section 1.4). retry_render: a retained valid spec, render again (no reauthoring).
// new_attempt: a paid retry within this job's remaining ceiling. edit_request: always, a new request.
const CANDIDATE_STOPS = new Set(['rounds', 'no_progress', 'unsupported_repair']);
export function recoveryOf(job) {
  if (job.stage !== 'failed') return [];
  if (job.inFlight) return ['reconcile'];
  const actions = [];
  // Not after a stop about the candidate itself (corrections spent, no progress, unrepairable): rendering it again fails the same way.
  if (job.failure?.stage === 'rendering' && (job.compiled || job.artifact || job.build?.envelopeHash) && !CANDIDATE_STOPS.has(job.stopReason)) actions.push('retry_render');
  // Paused for the provider: the refused call was never counted, so resuming is always within the ceiling.
  else if (job.failure?.category === 'provider_unavailable' || job.failure?.retryable && withinCeiling(job)) actions.push('new_attempt');
  return [...actions, 'edit_request'];
}
const withinCeiling = job => (job.flow && !job.approval) || job.counts.author < EXPLAIN_LIMITS.calls.author || ((job.spec || job.artifact) && job.round < EXPLAIN_LIMITS.correctionRounds);

function validateCreate(p) {
  if (!KEY.test(p.requestId || '')) throw fail('requestId is required.');
  if (typeof p.cardId !== 'string' || !KEY.test(p.cardId)) throw fail('cardId is required.');
  if (typeof p.prompt !== 'string' || !p.prompt.trim() || p.prompt.length > MESSAGE_LIMIT) throw fail('Describe what to explain.');
  if (!REQUEST_CLASSES.includes(p.requestClass)) throw fail('Unknown request class.');
  if (p.context != null && JSON.stringify(p.context).length > 60000) throw fail('The attached context is too large.', 413);
  if (p.baseRevision != null && !KEY.test(p.baseRevision)) throw fail('Invalid base revision.');
  if (p.threadId != null && (typeof p.threadId !== 'string' || !p.threadId || p.threadId.length > 64)) throw fail('Invalid chat thread.');
  if (p.source != null && !SOURCES.includes(p.source)) throw fail('Unknown request source.');
  if (p.depth != null && !validDepth(p.depth)) throw fail('Unknown depth.');
  if (p.requestClass === 'edit' && !p.baseRevision) throw fail('Choose the explanation to edit.');
  try { selectExamples(p.examples ?? []); } catch (error) { throw fail(error.message); }
}

// The route: owner-only, same origin, behind EXPLAIN_V2_ENABLED. Off, it answers 404 as if absent.
export async function explainRoute(path, req, env, deps = {}) {
  if (path !== PREFIX && !path.startsWith(`${PREFIX}/`)) return null;
  if (!explainEnabled(env)) return json({ error: EXPLAIN_DISABLED, code: 'explain_disabled' }, 404);
  if (!env.EXPLAIN_JOBS || !env.LEARN_DB) return json({ error: 'Explanations are not configured on this preview.' }, 503);
  const url = new URL(req.url);
  if (req.method !== 'GET' && req.headers.has('origin') && req.headers.get('origin') !== url.origin) return json({ error: 'Invalid origin' }, 403);
  if (!['GET', 'POST'].includes(req.method)) return json({ error: 'Method not allowed' }, 405);
  const user = await (deps.identity || repositoryIdentity)(req, env);
  if (user instanceof Response) return user;
  let body = {};
  if (req.method === 'POST') { try { body = await req.json(); } catch { return json({ error: 'Invalid JSON' }, 400); } }
  const boardId = req.method === 'GET' ? url.searchParams.get('board') : body.boardId;
  if (typeof boardId !== 'string' || !boardId) return json({ error: 'board is required' }, 400);
  const board = await env.LEARN_DB.prepare('SELECT id, app, board FROM learn_boards WHERE id = ? AND org = ? AND owner_email = ?').bind(boardId, user.org, user.email).first();
  if (!board) return json({ error: 'Not available' }, 404);
  const rest = path.slice(PREFIX.length).split('/').filter(Boolean).map(decodeURIComponent);
  // GET .../results/<resultId>: a saved program, read under this canvas's authorization (the player's only source of executable text).
  const results = req.method === 'GET' && rest[0] === 'results' && rest.length === 2;
  const action = results ? 'result' : req.method === 'GET' ? (rest[0] ? 'get' : 'list') : (rest[0] ? rest[1] : 'create');
  if (!['get', 'list', 'create', 'cancel', 'retry', 'approve', 'refine', 'result'].includes(action) || (rest.length > 2 && !results)) return json({ error: 'Not found' }, 404);
  // EXP-T15 on v2: an attached image is read here, under this canvas's authorization, by the existing reader (as
  // /api/learn/artifact does), stored for the job and offered to the author as a layout reference only. Never a browser key.
  delete body.reference;
  if (action === 'create' && (body.image_context !== undefined || body.image_role !== undefined)) {
    if ((body.image_role ?? 'layout_reference') !== 'layout_reference' || body.image_context === undefined) return json({ error: 'image_role must be layout_reference, with an image_context' }, 400);
    if (typeof body.requestId !== 'string' || !/^[A-Za-z0-9_-]{8,128}$/.test(body.requestId)) return json({ error: 'requestId is required.' }, 400);
    const access = await (deps.access || authorizedBoardApp)(req, env, board.app);
    if (access instanceof Response) return access;
    const got = await (deps.images || tutorImageContext)(env, access, { image_context: body.image_context, board: board.board }).catch(() => null);
    if (got?.error) return json({ error: got.error }, got.status || 400);
    const image = got?.blocks?.find(part => part.type === 'image');
    if (!image) return json({ error: got?.notice || 'The attached image is unavailable. Attach it again and resend.', code: 'image_unavailable' }, 409);
    const key = `explain-reference/${board.id}/${body.requestId}`;
    await learnMedia(env).put(key, JSON.stringify({ mediaType: image.source.media_type, data: image.source.data }), { httpMetadata: { contentType: 'application/json' } });
    body.reference = { key, role: 'layout_reference', mediaType: image.source.media_type };
  }
  const panel = url.searchParams.get('panel');
  if (panel !== null && !(results && /^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(panel))) return json({ error: 'Not found' }, 404);
  const stub = env.EXPLAIN_JOBS.get(env.EXPLAIN_JOBS.idFromName(board.id));
  const who = { org: user.org, email: user.email, userId: user.userId || user.user_id || null };
  // R2: Depth is the learner's selection when they pressed Generate (the client's snapshot), validated here; omitted, their saved Depth for
  // this canvas. It is stored on the job at create and never rebound to a later preference.
  if (action !== 'create') delete body.depth;
  else if (body.depth !== undefined && !validDepth(body.depth)) return json({ error: 'depth must be brief, balanced or detailed' }, 400);
  else body.depth = validDepth(body.depth) ?? await readDepth(env, { org: who.org, userId: who.userId, app: board.app, board: board.board });
  // Task 9.2: an Edit re-reads the sources its accepted base was made from (its private provenance), under this learner's access now.
  const lineage = action === 'create' && body.requestClass === 'edit' && typeof body.cardId === 'string' && typeof body.baseRevision === 'string'
    ? await stub.fetch('https://explain/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'lineage', payload: { cardId: body.cardId, baseRevision: body.baseRevision }, board, user: who }) })
      .then(r => (r.ok ? r.json() : null)).then(b => (Array.isArray(b?.refs) ? b.refs : [])).catch(() => [])
    : [];
  // EXP-T20 slice 3: the Chat's pinned and temporary refs, read here under this canvas's authorization, never the browser's text.
  // Only this read makes evidence, refs and their text (never a client field).
  delete body.evidence;
  if (body.context && typeof body.context === 'object' && !Array.isArray(body.context)) { const { refs: _refs, refText: _text, ...rest } = body.context; body.context = rest; }
  if (action === 'create' && (body.context_refs != null || lineage.length)) {
    let got;
    try { got = await resolveEditRefs(req, env, { user, board }, body.context_refs, lineage, deps.readers); } catch (error) { return json({ error: error.message }, error.status || 400); }
    body.context = { ...(body.context && typeof body.context === 'object' ? body.context : {}), refs: got.refs, ...(got.text ? { refText: got.text } : {}) };
    body.evidence = got.evidence;
  }
  delete body.context_refs;
  // UI-15.1: Generate on a reviewed brief. The proposal's references are read here, under this learner's access, and the job gets only what
  // this read says (never a client field): a deleted, changed, refused or unsupported one answers 409 with every state, before anything is consumed.
  // R3: a selected passage's sourceRef is an id the server minted for this learner (source-refs.js). It is read again here, under
  // this canvas's access, and the job gets only that read (sourceRef); a changed or unavailable source refuses before anything is spent.
  delete body.sourceRef;
  if (action === 'create' && body.sourceRefId != null) {
    const got = await (deps.sourceRef || (await import('./source-refs.js')).trustedSourceRef)(req, env, user, board.app, body.sourceRefId, deps.sourceRead);
    if (got.error) return json({ error: got.error, code: got.code }, got.status);
    body.sourceRef = got.ref;
  }
  delete body.sourceRefId;
  delete body.approved_refs;
  if (action === 'approve' && body.proposal?.references?.length && isReviewProposal(body.proposal)) {
    const found = await (deps.resolveReferences || resolveReferences)(env, { ...body.proposal, command: 'explain' }, { req, user, app: board.app }, { read: deps.read });
    if (found.blocked.length) return json(blockedBody(found.states), 409);
    body.approved_refs = { key: referencesKey(body.proposal.references), refs: found.refs, text: found.text, evidence: found.evidence || [] };
  }
  return stub.fetch('https://explain/action', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, id: results ? rest[1] : rest[0] || null, payload: body, board, user: who, origin: url.origin,
      // Owner-only diagnostics for live verification runs on a dev clone (EXPLAIN_DIAGNOSTICS, never set in a committed config).
      detail: req.method === 'GET' && url.searchParams.get('detail') === '1' && env.EXPLAIN_DIAGNOSTICS === 'true',
      // ?version=<programHash>: the complete stored source and manifest of one candidate (owner diagnostics only, with detail=1).
      version: /^[0-9a-f]{16}$/.test(url.searchParams.get('version') || '') ? url.searchParams.get('version') : null,
      // ?panel=<id>: one supporting panel's artifact of an /interact card (the card's own main program when absent).
      panel }) });
}

export class ExplainJobs {
  // deps (new flow only): descriptionFit(plan) -> the description-fit receipt (INT-06-C17; interact-design.js fixtureDescriptionFit stands in for tests; absent, the server
  // setting INTERACT_DESCRIPTION_FIT=estimate selects the pure estimate and anything else fails closed); buildScene(job, ctx) -> a legacy-shaped builder (a test seam;
  // absent, the real build of interact-job.js runs).
  // deps.render: renderStates' own deps for the new flow's captures (launch, browser, store); deps.captureCard replaces the capture seam (tests).
  constructor(state, env, pipeline = explainPipeline, deps = {}) { this.state = state; this.env = env; this.pipeline = pipeline; this.deps = deps; this.active = new Set(); this.building = new Map(); this.benching = new Set(); }
  async locked(fn) {
    // An exception escaping blockConcurrencyWhile resets the object; expected refusals leave the gate first.
    const out = await this.state.blockConcurrencyWhile(async () => { try { return { value: await fn() }; } catch (error) { return { error }; } });
    if (out.error) throw out.error;
    return out.value;
  }
  get(id) { return this.state.storage.get(jobKey(id)); }
  async save(job) { job.updatedAt = Date.now(); if (TERMINAL.has(job.stage) && job.archivedAttempt !== job.attempt) await this.archive(job); await this.state.storage.put(jobKey(job.id), job); }
  // Every terminal path saves, so this runs once per attempt at its terminal transition, before any prune (prune runs only when a job is created). A write that did not land
  // leaves the marker unset: the next save of the terminal job tries again. archiveExplanation never throws; a failed archive never fails the job.
  async archive(job) {
    try {
      const result = await this.state.storage.get(`result:${job.resultId}`) ?? null;
      if (await archiveExplanation(this.env, archiveRecord(this.env, job, result))) job.archivedAttempt = job.attempt;
    } catch (error) { console.log(JSON.stringify({ event: 'explain_archive_failed', id: job?.id ?? null, error: String(error?.message || error).slice(0, 200) })); }
  }
  async wake(delay = 50) { const at = Date.now() + delay, current = await this.state.storage.getAlarm?.(); if (!current || current > at) await this.state.storage.setAlarm(at); }

  async fetch(req) {
    try {
      const input = await req.json();
      return await this.locked(() => this.action(input));
    } catch (error) {
      if (error.refusal) return json(refusalBody(error.refusal), error.status || 429);
      return json({ error: error.status ? error.message : 'The explanation could not be updated.', ...(error.code ? { code: error.code } : {}) }, error.status || 503);
    }
  }

  async action({ action, id, payload = {}, board, user, origin, detail = false, version = null, panel = null }) {
    if (action === 'list') {
      const jobs = [...(await this.state.storage.list({ prefix: 'job:' })).values()].filter(j => j.owner.email === user.email);
      return json({ jobs: jobs.sort((a, b) => a.createdAt - b.createdAt).map(publicExplainJob) });
    }
    if (action === 'create') return this.create(payload, board, user, origin);
    if (action === 'lineage') return json({ refs: await this.lineage(payload, board, user) });
    if (action === 'result') return this.programResult(id, board, user, panel);
    const job = id && await this.get(id);
    if (!job || job.owner.email !== user.email || job.boardId !== board.id) throw fail('Not available', 404);
    if (action === 'get') {
      const view = publicExplainJob(job), block = job.stage === 'ready' ? await this.block(job) : null, scenePlan = job.flow ? scenePlanView(job) : null;
      // A program's artifact rides on this authorized answer only (never in the identity the card saves): the host-hashed artifact and the
      // server's execution decision, which the card obeys.
      if (block?.program) view.result = { ...view.result, program: (await this.state.storage.get(`result:${job.resultId}`)).artifact, execution: programExecution(this.env) };
      return json({ job: view, ...(block ? { block } : {}), ...(scenePlan ? { scenePlan } : {}), ...(detail ? { diagnostics: { ...explainDiagnostics(job, pinnedFixtureId(designPinOf(this.env), job.depth)), ...(job.design?.blueprint ? { blueprint: await this.state.storage.get(`design:${job.id}:${job.design.rev}:blueprint`), blueprintFinal: await this.state.storage.get(`design:${job.id}:${job.design.rev}:blueprint-final`) ?? null } : {}) }, ...(version ? { version: await resolveVersion(job, version, this.state.storage) } : {}) } : {}) });
    }
    if (action === 'cancel') return this.stop(job);
    if (action === 'retry') return this.retry(job, payload);
    if (action === 'approve') return this.approve(job, payload);
    if (action === 'refine') return this.refine(job, payload);
    throw fail('Not found', 404);
  }

  // The saved program for a card on this canvas, for its owner only; a program is never served by hash alone or by another canvas.
  async programResult(resultId, board, user, panel = null) {
    const saved = await this.state.storage.get(`result:${resultId}`);
    if (!['program', 'interact'].includes(saved?.kind) || saved.owner?.email !== user.email || saved.boardId !== board.id) throw fail('Not available', 404);
    const unavailable = () => fail('This explanation could not be opened. Your saved version is kept.', 409, 'version_unavailable');
    if (saved.kind === 'interact') {
      // The whole envelope is checked on every read: the composition names each artifact by hash, so no panel can be swapped on its own.
      const envelope = { main: { kind: 'program', program: saved.artifact }, supporting: saved.supporting.map(s => ({ id: s.id, artifact: { kind: 'program', program: s.artifact } })) };
      if ((await verifyComposition(saved.composition, envelope)).length) throw unavailable();
      const support = panel && panel !== 'main' ? saved.supporting.find(s => s.id === panel) : null;
      if (panel && panel !== 'main' && !support) throw fail('Not available', 404);
      return json({ artifact: support ? support.artifact : saved.artifact, panel: support ? support.id : 'main', identity: saved.identity, execution: programExecution(this.env), composition: saved.composition, sources: learnerSources(saved.provenance) });
    }
    if (panel && panel !== 'main') throw fail('Not available', 404);
    if (!await artifactIntact(saved.artifact)) throw unavailable();
    // Task 9.4: the sources it was made from, as the card's source list, on this owner-only answer only (a share link's read keeps none).
    return json({ artifact: saved.artifact, identity: saved.identity, execution: programExecution(this.env), sources: learnerSources(saved.provenance) });
  }

  async create(payload, board, user, origin) {
    validateCreate(payload);
    // The resolved Depth is part of the request: the same request id with another Depth conflicts (409) instead of replaying a job made
    // at a different one. Balanced (and no Depth, and a job made before Depth) adds nothing, so those fingerprints are unchanged.
    const depth = validDepth(payload.depth) || DEFAULT_DEPTH;
    const fingerprint = await sha256Hex(JSON.stringify([payload.cardId, payload.prompt, payload.context ?? null, payload.requestClass, payload.baseRevision ?? null, payload.examples ?? [], payload.image_context ?? null, payload.sourceRef?.id ?? null, ...(depth !== DEFAULT_DEPTH ? [depth] : [])]));
    const fence = await this.state.storage.get(`request:${payload.requestId}`);
    if (fence) {
      if (fence.fingerprint !== fingerprint) throw fail('This request id belongs to a different explanation.', 409);
      return json({ job: publicExplainJob(await this.get(fence.id)) });
    }
    const jobs = [...(await this.state.storage.list({ prefix: 'job:' })).values()];
    if (jobs.some(j => j.cardId === payload.cardId && !TERMINAL.has(j.stage))) throw fail('This card already has an explanation in progress.', 409);
    // Same-card Edit (T20 slice 2): the card's accepted revision as it is saved on the canvas, and this canvas's saved spec for it.
    const base = payload.requestClass === 'edit' ? await this.editBase(payload, board) : null;
    const now = Date.now(), reserve = explainReservation();
    const job = {
      id: `ej_${hex()}`, version: 1, policyVersion: EXPLAIN_POLICY_VERSION, boardId: board.id, app: board.app, board: board.board,
      owner: { org: user.org, email: user.email, userId: user.userId || null }, origin, cardId: payload.cardId, requestId: payload.requestId,
      // R2: the learner's Depth when the request was made (the route reads it); the brief and author stages read it from here.
      depth,
      prompt: payload.prompt.trim(), sourceRef: payload.sourceRef ?? null, context: payload.context ?? null, examples: payload.examples ?? [], evidence: payload.evidence ?? [], source: payload.source ?? 'explicit', base, reference: payload.reference ?? null, requestClass: payload.requestClass, baseRevision: payload.baseRevision ?? null,
      // Preparation (a brief) is the server's decision (explain-brief.js needsPreparation): every new explanation prepares one and
      // waits for Generate, whatever requestClass the client sent; a job stored before that rule keeps its own prepare flag.
      prepare: needsPreparation(this.env, payload.requestClass), threadId: payload.threadId ?? null, settings: null, decision: null, refinement: null, pendingProposal: null,
      stage: 'queued', attempt: 1, round: 0, stopped: false, stopReason: null, failure: null, inFlight: null,
      counts: { brief: 0, author: 0, review: 0, repair: 0 }, reservedMicros: 0, calls: [], renders: 0,
      prepKey: `xp${hex()}`, actionKey: `xg${hex()}`, resultId: `er_${hex()}`, revision: `xr_${hex()}`,
      brief: null, briefHash: null, approval: null, spec: null, compiled: null, program: null, artifact: null, findings: [], result: null,
      timing: newTiming(payload.requestClass, now), createdAt: now, updatedAt: now, deadline: now + EXPLAIN_LIMITS.deadlines.jobMs,
      reservation: reserve,
    };
    // The new flow is chosen per job, once, here: the switch, the model profile and the prompt versions are pinned on the job and never change.
    if (interactFlowEnabled(this.env) && payload.requestClass !== 'edit') {
      let profile; try { profile = interactProfileFor(this.env); } catch { throw fail('Scene design is not configured here yet.', 503, 'flow_misconfigured'); }
      if (profile.id === SCRIPTED_PROFILE && !scriptedBuildAllowed(this.env)) throw fail('Scene design is not configured here yet.', 503, 'flow_misconfigured'); // the scripted profile is dev-only
      // INTERACT_DESIGN_KIND: unset runs the Opus design; 'fast' the fill path (interact-design.js fastDesign) with the Opus design as its fallback. A misspelling is refused, never silently the other path.
      const designKind = this.env[INTERACT_DESIGN_KIND_SETTING] || null;
      if (designKind !== null && designKind !== 'fast' && designKind !== 'blueprint') throw fail('Scene design is not configured here yet.', 503, 'flow_misconfigured');
      // INTERACT_GAP (fast path only): 'message' (default) ends a job whose pick found no family with a plain sentence and no Opus call; 'opus' runs the full Opus design for it (measurement). Pinned on the job; a misspelling is refused.
      const gap = designKind === 'fast' ? this.env.INTERACT_GAP || 'message' : null;
      if (gap !== null && gap !== 'message' && gap !== 'opus') throw fail('Scene design is not configured here yet.', 503, 'flow_misconfigured');
      const priced = interactReservation(profile, designKind);
      if (priced.preparationMicros == null || priced.generationMicros == null) throw fail('Scene design is not priced for this model profile yet.', 503, 'flow_unpriced'); // an unknown price is never zero
      Object.assign(job, { flow: { version: 1, switch: 'INTERACT_SCENE_PLAN_ENABLED', ...(designKind ? { designKind } : {}), ...(designKind === 'blueprint' ? { seed: crypto.getRandomValues(new Uint32Array(1))[0] } : {}), ...(gap ? { gap } : {}), profile: { id: profile.id, version: profile.version, hash: await interactProfileHash(profile) }, prompts: await designPromptContracts() },
        design: freshDesign(), prepare: true, reservation: { version: INTERACT_POLICY_VERSION, preparationMicros: priced.preparationMicros, generationMicros: priced.generationMicros } });
    }
    // Generation is admitted up front on the direct path; a prepared request is admitted at approve. Refused: nothing is
    // stored, no fence, no call, so the learner's request and draft stay theirs to retry.
    // The chat thread a reviewed brief is posted on: the owner's own, on this canvas.
    if (job.threadId && !await this.env.LEARN_DB.prepare('SELECT id FROM threads WHERE id = ? AND org = ? AND user = ? AND scope_ref = ?').bind(job.threadId, user.org, user.email, board.app).first()) throw fail('Not available', 404);
    if (!job.prepare) await this.admitGeneration(job);
    await this.prune(jobs);
    await this.wake();
    await this.state.storage.put({ [jobKey(job.id)]: job, [`request:${payload.requestId}`]: { id: job.id, fingerprint } });
    return json({ job: publicExplainJob(job) }, 202);
  }
  // The base of an Edit: the card on the saved canvas must carry the revision the request was made from, and that revision's
  // spec must be this canvas's own saved result for the same card. A card made before explanations could be edited, or whose
  // saved spec is gone, gets an honest refusal, never a silent replacement; a newer card revision is a stale request.
  async editBase(payload, board) {
    const row = await this.env.LEARN_DB.prepare('SELECT state_json FROM learn_boards WHERE id = ?').bind(board.id).first();
    let blocks = [];
    try { blocks = JSON.parse(row?.state_json || '{}').blocks || []; } catch { /* an unreadable canvas has no card to edit */ }
    const block = blocks.find(b => b?.id === payload.cardId);
    if (!block) throw fail('Not available', 404);
    const unsupported = () => fail('This card cannot be edited this way yet. Ask for a new explanation instead.', 409, 'edit_unsupported');
    if (!block.explain?.revision || !block.explain.resultId) throw unsupported();
    if (block.explain.revision !== payload.baseRevision) throw fail('This explanation changed. Reload before editing.', 409, 'edit_stale');
    const saved = await this.state.storage.get(`result:${block.explain.resultId}`);
    if (!saved || saved.identity.cardId !== payload.cardId || saved.identity.revision !== payload.baseRevision) throw unsupported();
    // ponytail: Ctrl+K Edit of a composed /interact card is not wired (INT-07B-C05); it would rebuild the main program alone and drop the composition.
    if (saved.kind === 'interact') throw unsupported();
    // A program card's base is its stored artifact, read from this canvas's own result record and checked against its hashes.
    if (saved.kind === 'program') {
      if (!programEnabled(this.env) || saved.boardId !== board.id || !await artifactIntact(saved.artifact)) throw unsupported();
      return { revision: payload.baseRevision, resultId: block.explain.resultId, program: draftOf(saved.artifact) };
    }
    return { revision: payload.baseRevision, resultId: block.explain.resultId, spec: saved.spec };
  }
  // The sources an Edit's base was made from, for the route to read again (never their stored text): [] when the base cannot be
  // edited or was accepted before results kept their sources.
  async lineage(payload, board, user) {
    try {
      const base = await this.editBase(payload, board), saved = await this.state.storage.get(`result:${base.resultId}`);
      return saved.owner && saved.owner.email !== user.email ? [] : saved.provenance?.sources || [];
    } catch { return []; }
  }
  async prune(jobs) {
    const old = jobs.filter(j => TERMINAL.has(j.stage)).sort((a, b) => b.updatedAt - a.updatedAt).slice(JOBS_KEPT - 1);
    for (const j of old) { await this.state.storage.delete?.(jobKey(j.id)); await this.state.storage.delete?.(`request:${j.requestId}`); if (!j.artifact && !(j.flow && j.result)) await this.state.storage.delete?.(`result:${j.resultId}`); for (const h of j.history || []) if (h.version?.stored) await this.state.storage.delete?.(h.version.key); if (j.design) for (const [key] of await this.state.storage.list({ prefix: `design:${j.id}:` })) await this.state.storage.delete?.(key); if (j.build) for (const [key] of await this.state.storage.list({ prefix: `build:${j.id}:` })) await this.state.storage.delete?.(key); } // a program's source lives only here, so pruning a job keeps its result (an accepted /interact card's artifacts too: the flow test)
  }

  // The learner's available allowance must cover generation's full worst case before any of it starts.
  async admitGeneration(job) {
    if (!spendEnforced(this.env)) return;
    if (!platformCaps(this.env).usd) throw Object.assign(fail('AI is paused.', 429), { refusal: { reason: 'cap_unset' } });
    const payer = await usagePayer(this.usageEnv(job, job.actionKey));
    if (payer?.chargeClass !== 'would_charge') return; // platform-funded work: the per-call platform guard still applies
    const allowance = await allowanceFor(this.env.LEARN_DB, this.env, payer.userId, payer.period);
    // A template build (INTERACT_BUILD_KIND=template, a plan that names a template) makes no build_author or build_repair call, so it reserves none; the platform-paid judge was never in this reservation.
    const need = templateGate(this.env, job.design?.plan)?.ok ? 0 : job.reservation.generationMicros;
    let reason = null;
    try {
      const { used, reserved } = await usageTotals(this.env.LEARN_DB, payer.userId, payer.period);
      const left = (allowance ?? 0) - used;
      if (allowance == null) reason = 'allowance_unavailable';
      else if (left <= 0) reason = 'allowance_exhausted';
      else if (left - reserved < need) reason = reserved > 0 && left >= need ? 'allowance_reserved' : 'allowance_insufficient';
    } catch { reason = 'allowance_unavailable'; }
    if (reason) throw Object.assign(fail('Not enough AI credits.', reason === 'allowance_unavailable' ? 503 : 429), { refusal: { reason, period: payer.period } });
  }

  // Stop: durable at once. A call already sent finishes and settles (spendTransport); its result is dropped. No paid step
  // starts after this (paidCall rechecks under the lock).
  async stop(job) {
    if (TERMINAL.has(job.stage)) return json({ job: publicExplainJob(job) });
    endStage(job.timing, 'stopped');
    Object.assign(job, { stopped: true, stage: 'cancelled', stopReason: 'stopped', approval: null });
    await this.save(job);
    await this.finishUsage(job, 'cancelled');
    return json({ job: publicExplainJob(job) });
  }

  // Retry of the same job and card. Duplicate Retries (two clicks, a resent request) carry the attempt they saw; only the
  // first changes anything. Render failure with a retained compiled result re-renders without reauthoring. Otherwise a paid
  // retry continues within the job's remaining ceiling, never a reset one, after the allowance check.
  async retry(job, payload) {
    if (payload.expectedAttempt !== job.attempt) return json({ job: publicExplainJob(job) });
    const actions = recoveryOf(job);
    if (actions.includes('retry_render')) {
      Object.assign(job, { stage: 'rendering', failure: null, stopReason: null, attempt: job.attempt + 1, deadline: Date.now() + EXPLAIN_LIMITS.deadlines.jobMs });
    } else if (actions.includes('new_attempt')) {
      // A job paused for the provider resumes at the stage it paused in, keeping every completed stage (its spec, compiled
      // result and captures); preparation is admitted per call, so only generation is checked against the allowance.
      let paused = job.failure?.category === 'provider_unavailable' ? job.failure.stage : null;
      if (job.flow && !job.approval) {
        // Design work already saved is not thrown away (INT-02-R05): a call-level failure resumes at its stage with its counts; a design that stopped on its
        // own findings starts a fresh plan attempt (own counts), at most once per allowed refinement.
        const at = job.failure?.stage, call = ['provider_unavailable', 'transport', 'budget', 'internal'].includes(job.failure?.category);
        paused = DESIGN_STAGES.includes(at) && call && (at === 'design_authoring' || job.design.plan) ? at : null;
        if (!paused) {
          if (job.design.attempts >= 1 + INTERACT_LIMITS.refinements) throw fail('This scene design reached its attempt limit. Edit the request to start a new one.', 429);
          Object.assign(job.design, { attempts: job.design.attempts + 1, counts: { author: 0, review: 0, revise: 0 }, plan: job.refinement ? job.design.plan : null, planHash: job.refinement ? job.design.planHash : null, review: null, pending: null, changes: [], problems: [], reviews: [], revisions: [], finalHash: null, runtimeHash: null, approvalHash: null, fit: null, open: [], carried: [] });
          paused = 'design_authoring';
        }
      }
      // A brief that was never approved is prepared again: a Retry never skips the learner's review.
      const stage = paused || (this.buildFlow(job) ? (BUILD_STAGES.includes(job.failure?.stage) ? job.failure.stage : 'authoring') : job.prepare && !job.approval ? 'preparing' : job.spec || job.program ? 'validating' : 'authoring');
      if (stage !== 'preparing' && !DESIGN_STAGES.includes(stage)) await this.admitGeneration(job);
      Object.assign(job, { stage, failure: null, stopReason: null, attempt: job.attempt + 1, deadline: Date.now() + EXPLAIN_LIMITS.deadlines.jobMs });
    } else throw fail(job.stage === 'failed' ? 'This explanation reached its limit. Edit the request to start a new one.' : 'Only a failed explanation can be retried.', 409);
    beginStage(job.timing, job.stage);
    await this.save(job); await this.wake();
    return json({ job: publicExplainJob(job) }, 202);
  }

  // The reviewed brief as the common signed proposal, on the learner's chat thread (an answer row, as chat-modes.js recordAnswer
  // writes one). A first version starts its one state; a refinement is the next version of the same proposal, published by
  // MOT-22's compare-and-swap on that state. A Generate or another revision that landed first wins; this one is kept off.
  async postBrief(job) {
    const db = this.env.LEARN_DB, previous = job.pendingProposal;
    const record = previous ? await proposalRecord(db, job.owner.email, job.app, previous.id) : null;
    if (record?.state?.used) return;
    const p = await signProposal(this.env, job.flow ? planProposalFields(job) : { command: 'explain', title: job.brief.title, description: job.brief.summary, settings: { presentation: job.brief.presentation }, source_refs: [],
      assumptions: (job.brief.assumptions || []).map(a => String(a).replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 20),
      // Task 9.2: the server's own word on each attached source it did not read comes first, never only the model's.
      limitations: [...(job.context?.refs || []).filter(r => r.note).map(r => `${r.name}: ${r.note}.`), ...(job.brief.limitations || [])].map(a => String(a).replace(/\s+/g, ' ').trim().slice(0, 300)).filter(Boolean).slice(0, 20),
      input: { org: job.owner.org, app: job.app, job: job.id, brief_hash: job.briefHash, request: job.prompt.slice(0, 500) } }, job.owner.email,
      { envelope: envelopeFor(this.env, { org: job.owner.org, app: job.app }), ...(previous ? { id: previous.id, version: (record?.current?.version ?? previous.version) + 1 } : {}) });
    const row = await db.prepare('INSERT INTO messages (thread_id, role, content) VALUES (?, ?, ?) RETURNING id').bind(job.threadId, 'assistant', job.reply || '').first(); // the model's lead-in or an empty message: the plan card speaks for itself
    const meta = { version: 1, mode: 'ask', kind: 'answer', contextRefs: [], actions: [], followUps: [], syllabus: null, proposal: p, ...(previous ? {} : { proposalState: proposalState(p) }) };
    await db.prepare("INSERT INTO chat_message_meta (message_id, thread_id, role, alternative_of, meta_json) VALUES (?, ?, 'assistant', NULL, ?)").bind(row.id, job.threadId, JSON.stringify(meta)).run();
    if (previous && !(record?.root && await publishRevision(db, record, p))) return;
    job.pendingProposal = { id: p.proposal_id, version: p.version, messageId: String(row.id) };
  }
  // The canvas's open Chat thread for the owner (canvases.js activeChat's key), or a new canvas thread made the open one.
  async briefThread(job) {
    const db = this.env.LEARN_DB, { org, email } = job.owner, key = `active:${job.app}:${org}:${email}`;
    const open = await db.prepare('SELECT context_json FROM chat_thread_state WHERE thread_id = ?').bind(key).first().catch(() => null);
    let id = null;
    try { id = JSON.parse(open?.context_json || 'null')?.threadId ?? null; } catch { /* unreadable: none */ }
    if (id && await db.prepare('SELECT id FROM threads WHERE id = ? AND org = ? AND user = ? AND scope_ref = ?').bind(id, org, email, job.app).first()) return id;
    id = `canvaschat-${crypto.randomUUID()}`;
    const at = new Date().toISOString();
    await db.batch([
      db.prepare("INSERT INTO threads (id, org, user, scope_ref, commit_sha, title) VALUES (?, ?, ?, ?, '', ?)").bind(id, org, email, job.app, (job.brief?.title || job.design?.plan?.title || 'Explanation plan').slice(0, 120)),
      db.prepare('INSERT INTO chat_thread_state (thread_id, context_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(thread_id) DO UPDATE SET context_json = excluded.context_json, updated_at = excluded.updated_at').bind(key, JSON.stringify({ threadId: id }), at),
    ]);
    return id;
  }
  // A refinement through the composer: the brief is prepared again with the learner's words (an admitted brief call); the
  // previous approval no longer counts. Only while awaiting approval, within the refinement limit.
  async refine(job, payload) {
    if (job.stage !== 'awaiting_approval') throw fail('This brief can no longer be changed.', 409, 'brief_stale');
    const message = typeof payload.message === 'string' ? payload.message.trim() : '';
    if (!message || message.length > MESSAGE_LIMIT) throw fail('Say what to change.');
    // The card's Edit names the revision it was written for (proposal { proposal_id, version }): only the published current revision of
    // this job's brief is refined, never a newer one the learner did not review.
    if (payload.proposal !== undefined) {
      const record = job.pendingProposal ? await proposalRecord(this.env.LEARN_DB, job.owner.email, job.app, job.pendingProposal.id).catch(() => null) : null;
      if (!record?.current || record.state?.used || payload.proposal?.proposal_id !== job.pendingProposal.id || payload.proposal?.version !== record.current.version) throw fail('This plan changed since you chose Edit. Review the latest version, then press Edit on it.', 409, 'brief_stale');
    }
    // Edit on a scene plan is a new design revision: the plan goes back through design and review with the learner's words, the old approval is void, and the
    // refinement is counted apart from repair rounds (INT-02-C13).
    if (job.flow) {
      const d = job.design;
      if (d.refinements >= INTERACT_LIMITS.refinements) throw fail('This scene plan reached its change limit. Start a new request.', 429);
      Object.assign(d, { rev: d.rev + 1, refinements: d.refinements + 1, counts: { author: 0, review: 0, revise: 0 }, review: null, pending: null, changes: [], problems: [], reviews: [], revisions: [], finalHash: null, runtimeHash: null, approvalHash: null, fit: null, open: [], carried: [] });
      endStage(job.timing, 'refined');
      Object.assign(job, { refinement: message, approval: null, stage: 'design_authoring' });
      beginStage(job.timing, 'design_authoring');
      await this.save(job); await this.wake();
      return json({ job: publicExplainJob(job) }, 202);
    }
    if (job.counts.brief >= EXPLAIN_LIMITS.calls.brief * (1 + EXPLAIN_LIMITS.refinements)) throw fail('This brief reached its change limit. Start a new request.', 429);
    endStage(job.timing, 'refined');
    Object.assign(job, { refinement: message, approval: null, stage: 'preparing' });
    beginStage(job.timing, 'preparing');
    await this.save(job); await this.wake();
    return json({ job: publicExplainJob(job) }, 202);
  }

  // Generate on a prepared brief: the signed /explain proposal for this job and its current brief, consumed through the one
  // atomic proposal state (generation-proposal.js consumeProposal, MOT-22) with the job id as the press key, so a repeated
  // Generate of the same job is idempotent and any other use is refused. The allowance is checked first: a refused Generate
  // consumes nothing and the proposal stays current.
  async approve(job, payload) {
    if (job.flow) return this.approveScenePlan(job, payload);
    const stale = () => fail('This brief changed. Review it again before generating.', 409, 'brief_stale');
    if (job.proposal && job.proposal.id === payload.proposal?.proposal_id && job.proposal.version === payload.proposal?.version) return json({ job: publicExplainJob(job) });
    if (job.stage === 'cancelled') throw fail('This explanation was stopped. Ask for it again to make one.', 409, 'brief_stale');
    if (job.stage !== 'awaiting_approval') throw stale();
    const p = payload.proposal, refused = await verifyProposal(this.env, p, job.owner.email);
    if (refused) throw fail(refused, 409, 'proposal_invalid');
    if (p.command !== 'explain' || p.input?.job !== job.id || p.input?.brief_hash !== job.briefHash) throw stale();
    await this.admitGeneration(job);
    // UI-15.1: references the person attached were checked at the route; no check, no Generate (fail closed).
    if (isReviewProposal(p) && p.references.length && payload.approved_refs?.key !== referencesKey(p.references)) throw fail('The attached references were not checked. Review the brief again.', 409, 'reference_blocked');
    const used = await consumeProposal(this.env.LEARN_DB, p, job.owner.email, { org: job.owner.org, app: job.app }, job.id);
    if (used) throw fail(used.error, 409, used.code);
    job.proposal = { id: p.proposal_id, version: p.version };
    job.settings = p.settings; // the card's settings at Generate (presentation), applied to authoring
    // The executed brief is the approved one: the person's edited description, title and assumptions replace the prepared brief's, and the
    // content of the references they kept is the job's context. The hash then names what authoring actually receives.
    let reviewHash = null;
    if (isReviewProposal(p)) {
      job.brief = { ...job.brief, title: p.title, summary: p.description, assumptions: p.assumptions, ...(p.settings.presentation ? { presentation: p.settings.presentation } : {}) };
      job.briefHash = await sha256Hex(JSON.stringify(job.brief)); reviewHash = p.review_hash;
      if (p.references.length) {
        // Task 9.2: what Generate's read found is the evidence, the fresh records first, beside create's within the same bounds.
        const refs = mergeRefs(job.context?.refs || [], payload.approved_refs.refs), used = new Set(refs.map(r => r.evidence));
        const bounded = boundEvidence(refs, [...(payload.approved_refs.evidence || []), ...(job.evidence || [])].filter(r => used.has(r.id)));
        job.context = { ...(job.context && typeof job.context === 'object' ? job.context : {}), refs: bounded.refs, refText: [job.context?.refText, payload.approved_refs.text].filter(Boolean).join('\n\n').slice(0, 24000) };
        job.evidence = bounded.evidence;
      }
    }
    markTiming(job.timing, 'generate');
    Object.assign(job, { approval: { briefHash: job.briefHash, ...(reviewHash ? { reviewHash } : {}), at: Date.now() }, stage: 'authoring', deadline: Date.now() + EXPLAIN_LIMITS.deadlines.jobMs });
    beginStage(job.timing, 'authoring');
    await this.save(job); await this.wake();
    return json({ job: publicExplainJob(job) }, 202);
  }

  // The saved result the browser places: the compiled scene and its identity. Saved content renders without a model call.
  async block(job) {
    const saved = await this.state.storage.get(`result:${job.resultId}`);
    // A composed /interact card keeps the bounded CardComposition (hashes and declarations, never source) beside the program reference; the full Story stays in the design record.
    if (saved?.kind === 'interact') return { type: 'animation', id: job.cardId, title: saved.composition.title, program: programReference(saved.artifact, job.resultId), interact: { version: 1, planHash: saved.planHash, composition: saved.composition }, explain: job.result, ...(job.sourceRef ? { sourceRef: job.sourceRef } : {}) };
    // A program card keeps a reference on the canvas, never its source: the player reads the artifact through the result route.
    if (saved?.kind === 'program') return { type: 'animation', id: job.cardId, title: saved.artifact.manifest.title, program: programReference(saved.artifact, job.resultId), explain: job.result, ...(job.sourceRef ? { sourceRef: job.sourceRef } : {}) };
    return saved && { type: 'animation', id: job.cardId, scene: saved.compiled?.scene ?? saved.compiled, explain: job.result, ...(job.sourceRef ? { sourceRef: job.sourceRef } : {}) };
  }

  usageEnv(job, key) {
    const scoped = withUsage(this.env, { feature: 'artifact', req: new Request('https://explain/job', { headers: { 'x-rh-action-key': key } }) });
    noteUsageIdentity(scoped, job.owner);
    return scoped;
  }
  // Each call's own admission (spendTransport) under the job phase's one usage action; the nested anthropic() reuses it.
  transport(job, role) {
    return (env, body, model) => spendTransport(this.usageEnv(job, role === 'brief' ? job.prepKey : job.actionKey), body, model, null,
      admitted => anthropic(admitted, body, model, null), { userId: job.owner.userId || job.owner.email, category: 'explain', provider: 'anthropic', kind: KIND[role] });
  }
  // The new flow's transport: the same admitted Anthropic dispatch, under the usage action of the role's phase (design = preparation, build = generation).
  interactTransport(job, role) {
    return (env, body, model) => spendTransport(this.usageEnv(job, interactPhase(role) === 'preparation' ? job.prepKey : job.actionKey), body, model, null,
      admitted => anthropic(admitted, body, model, null), { userId: job.owner.userId || job.owner.email, category: 'explain', provider: 'anthropic', kind: interactCallKind(role) });
  }
  // The fetch the OpenAI-compatible adapter sends with: the request the adapter built is bounded and reserved by spendTransport (the price registry prices the served model), the answer is settled from its
  // usage, and a timed-out call keeps its reservation. SUBSCRIPTION_ONLY runs only the subscription model, so these providers are not called.
  interactFetch(job, config) {
    return (url, init) => {
      if (this.env.SUBSCRIPTION_ONLY === 'true') return Promise.resolve(Response.json({ error: { message: 'Subscription mode runs only the subscription model, so this model was not called.' }, code: 'subscription_only' }, { status: 403 }));
      return spendTransport(this.usageEnv(job, interactPhase(config.role) === 'preparation' ? job.prepKey : job.actionKey), JSON.parse(init.body), config.model, null, async () => {
        const response = await fetch(url, init);
        if (!response.ok) return response;
        return Response.json(withSpendUsage(await response.json().catch(() => null)));
      }, { userId: job.owner.userId || job.owner.email, category: 'explain', provider: config.provider, kind: interactCallKind(config.role) });
    };
  }
  // Closes a phase's usage action once the job ends (usage_actions.status), so its record is terminal.
  async finishUsage(job, status) {
    const db = this.env.LEARN_DB, user = job.owner.userId || job.owner.email;
    if (!db) return;
    for (const key of [job.prepKey, job.actionKey]) {
      try { await db.prepare("UPDATE usage_actions SET status = ?, result = ?, ended_at = ? WHERE user_id = ? AND client_key = ? AND status = 'running'")
        .bind(status, status === 'completed' ? 'full' : 'none', Math.floor(Date.now() / 1000), user, key).run(); } catch { /* best effort, as finishAction */ }
    }
  }

  // One paid role call. Under the lock: the job is still this stage and attempt, not stopped, nothing else in flight, the
  // role's call count and the deadline allow it; the intent (key, bound) is stored before anything is sent.
  async paidCall(job, role, spec) {
    const body = explainRequest(this.env, role, spec), { boundMicros, images } = checkExplainRequest(this.env, role, body);
    const key = await this.locked(async () => {
      const current = await this.get(job.id);
      if (!current || current.stopped || current.attempt !== job.attempt || current.stage !== job.stage || current.inFlight) return null;
      const limit = role === 'brief' ? EXPLAIN_LIMITS.calls.brief * (1 + EXPLAIN_LIMITS.refinements) : EXPLAIN_LIMITS.calls[role];
      if (current.counts[role] + 1 > limit) throw Object.assign(fail(`This explanation reached its ${role} limit.`, 429), { stopReason: 'budget' });
      if (Date.now() >= current.deadline) throw Object.assign(fail(`This explanation reached its time limit while ${current.stage}.`, 409), { stopReason: 'deadline' });
      current.counts[role]++; current.reservedMicros += boundMicros;
      const callKey = `${current.id}-${role}-${current.calls.length + 1}`; // per record: a refused call gives its count back, so the count would repeat a key
      current.inFlight = { key: callKey, role, at: Date.now() };
      current.calls.push({ key: callKey, role, attempt: current.attempt, requested: null, served: null, status: 'running', boundMicros, images, costMicros: null, inputTokens: null, outputTokens: null, startedAt: Date.now(), endedAt: null });
      await this.save(current);
      return callKey;
    });
    if (!key) throw Object.assign(fail('This explanation changed while it was working.', 409), { abandoned: true });
    this.active.add(job.id);
    let out, error;
    try { out = await callExplainRole(this.env, role, spec, { callModel: this.transport(job, role) }); } catch (e) { error = e; } finally { this.active.delete(job.id); }
    await this.locked(async () => {
      const current = await this.get(job.id), call = current.calls.find(c => c.key === key);
      const usage = out?.usage, cost = usage ? costUsd({ model: out.identity.served || out.identity.requested, ...usage }) : null;
      // A provider refusal (cap, limit, overload) or our own spend admission refusing (allowance, platform cap) ran nothing and cost
      // nothing: it does not use the job's call ceiling.
      const refused = ['provider_unavailable', 'spend_refused'].includes(error?.code);
      if (refused) { current.counts[role]--; current.reservedMicros -= call.boundMicros; }
      Object.assign(call, { requested: out?.identity.requested ?? null, served: out?.identity.served ?? error?.served ?? null, status: refused ? 'refused' : error ? 'failed' : 'settled',
        costMicros: refused ? 0 : toMicros(cost), inputTokens: usage?.input_tokens ?? null, outputTokens: usage?.output_tokens ?? null, endedAt: Date.now(), error: error?.code || (error ? 'failed' : null) });
      if (current.inFlight?.key === key) current.inFlight = null;
      countStage(current.timing, { calls: 1, inputTokens: usage?.input_tokens, outputTokens: usage?.output_tokens, images });
      await this.save(current);
    });
    if (error) throw error;
    return out;
  }

  // One design-role call (callInteractRole under the job's pinned profile), fenced as paidCall is: the job is still this stage and attempt, not stopped, nothing else
  // in flight, the plan attempt's ceiling for the role and the deadline allow it; the intent is stored before anything is sent, and an unknown outcome is never resent.
  async interactCall(job, role, args) {
    const short = DESIGN_ROLE_KEY[role];
    if (!short) throw fail(`No scene design role ${String(role).slice(0, 40)}.`, 500);
    const profile = interactJobProfile(job.flow.profile.id, this.env);
    if (await interactProfileHash(profile) !== job.flow.profile.hash) throw Object.assign(fail('The model settings changed since this request started. Start a new request.', 409, 'profile_changed'), { stopReason: 'profile_changed' });
    const key = await this.locked(async () => {
      const current = await this.get(job.id);
      if (!current || current.stopped || current.attempt !== job.attempt || current.stage !== job.stage || current.inFlight) return null;
      if ((current.design.counts[short] ?? 0) + 1 > INTERACT_LIMITS.calls[role]) throw Object.assign(fail(`This scene design reached its ${short} limit.`, 429), { stopReason: 'budget' });
      if (Date.now() >= current.deadline) throw Object.assign(fail(`This explanation reached its time limit while ${current.stage}.`, 409), { stopReason: 'deadline' });
      const boundMicros = roleBoundMicros(profile.roles[role]) ?? 0;
      current.design.counts[short] = (current.design.counts[short] ?? 0) + 1; current.reservedMicros += boundMicros;
      const callKey = `${current.id}-${role}-${current.calls.length + 1}`;
      current.inFlight = { key: callKey, role, at: Date.now() };
      current.calls.push({ key: callKey, role, attempt: current.attempt, requested: null, served: null, status: 'running', boundMicros, images: 0, costMicros: null, inputTokens: null, outputTokens: null, startedAt: Date.now(), endedAt: null });
      await this.save(current);
      return callKey;
    });
    if (!key) throw Object.assign(fail('This explanation changed while it was working.', 409), { abandoned: true });
    this.active.add(job.id);
    let out, error;
    // design_fill is the one design role that is not Anthropic: the Worker's fetch behind the same spend admission, as the build roles (buildRoleCtx); the call fence above is its admission.
    const grab = { text: null }, keepText = send => (url, init) => send(url, init).then(async response => { try { grab.text = (await response.clone().json())?.choices?.[0]?.message?.content ?? null; } catch { /* no body to keep */ } return response; });
    const adapters = role === 'design_fill' || BLUEPRINT_ROLES.includes(role) ? { 'openai-compatible': { name: 'openai-compatible', call: a => interactAdapters({ env: this.env, fetch: BLUEPRINT_ROLES.includes(role) ? keepText(this.interactFetch(job, a.config)) : this.interactFetch(job, a.config) })['openai-compatible'].call(a) } } : interactAdapters({ env: this.env, callModel: this.interactTransport(job, role) });
    try { out = await callInteractRole({ env: this.env, profile, adapters, admit: async () => {}, settle: async () => {} }, role, args); } catch (e) { error = e; } finally { this.active.delete(job.id); }
    if (BLUEPRINT_ROLES.includes(role)) { if (out) out.raw = grab.text; if (error) error.raw = grab.text; }
    await this.locked(async () => {
      const current = await this.get(job.id), call = current.calls.find(c => c.key === key);
      const refused = ['provider_unavailable', 'spend_refused'].includes(error?.code);
      if (refused) { current.design.counts[short]--; current.reservedMicros -= call.boundMicros; }
      const usage = out?.usage?.raw ?? error?.usage?.raw ?? null;
      Object.assign(call, { requested: out?.requested.model ?? error?.requested ?? null, served: out?.served?.model ?? error?.served?.model ?? null, status: refused ? 'refused' : error?.code === 'unknown_outcome' ? 'unknown' : error ? 'failed' : 'settled',
        costMicros: refused ? 0 : out?.costMicros ?? error?.costMicros ?? null, inputTokens: usage?.input_tokens ?? null, outputTokens: usage?.output_tokens ?? null, endedAt: Date.now(), error: error?.code || (error ? 'failed' : null) });
      if (current.inFlight?.key === key) current.inFlight = null;
      countStage(current.timing, { calls: 1, inputTokens: usage?.input_tokens, outputTokens: usage?.output_tokens });
      await this.save(current);
    });
    if (error) throw error;
    return out;
  }

  // ---- the new flow's build (interact-job.js) ----
  // A new-flow job after Generate runs the real build unless a test injected the legacy-shaped seam.
  buildFlow(job) { return !!job.flow && !!job.approval && !this.deps.buildScene; }
  // The candidate and its captures live under their own keys (a program's source alone can be 16 KB, and a storage value is at most 128 KB), never on the job record.
  async loadBuild(job) {
    const [draft, artifacts, composition, captures] = await Promise.all(['draft', 'artifacts', 'composition', 'captures'].map(name => this.state.storage.get(`build:${job.id}:${name}`)));
    return { draft, artifacts, composition, captures };
  }
  // The role context of interact-build.js / interact-checks.js under this job's pinned profile. Every call is fenced as interactCall fences one: admit stores the intent
  // (job still this stage and attempt, not stopped, nothing in flight, the role's ceiling and the deadline allow it) before anything is sent; settle closes the record.
  async buildRoleCtx(job) {
    const profile = interactJobProfile(job.flow.profile.id, this.env);
    if (await interactProfileHash(profile) !== job.flow.profile.hash) throw Object.assign(fail('The model settings changed since this request started. Start a new request.', 409, 'profile_changed'), { stopReason: 'profile_changed' });
    reviewMode(this.env); // a misspelled INTERACT_REVIEW stops the build before anything is spent
    const scripted = profile.id === SCRIPTED_PROFILE;
    if (scripted && !scriptedBuildAllowed(this.env)) throw Object.assign(fail('The scripted build profile is not available here.', 503, 'flow_misconfigured'), { stopReason: 'profile_changed' });
    const ctx = { env: this.env, profile,
      adapters: { anthropic: { name: 'anthropic', call: args => interactAdapters({ env: this.env, callModel: this.interactTransport(job, args.config.role) }).anthropic.call(args) },
        // The candidate providers of a fast build profile (google, fireworks): the Worker's fetch behind the same spend admission as the Anthropic calls, keyed by the step's provider.
        'openai-compatible': { name: 'openai-compatible', call: args => interactAdapters({ env: this.env, fetch: this.interactFetch(job, args.config) })['openai-compatible'].call(args) } },
      // ponytail: the render service cannot compose the card, so every capture is per-panel (completeCard:false) and the reviewer is told so; see interact-checks.js.
      completeCardUnavailable: true, captureCard: this.deps.captureCard ?? captureCardFor(this.env, { jobId: job.id, ...(this.deps.render || {}) }),
      ...(this.deps.generateProgram ? { generate: this.deps.generateProgram } : {}), // a test seam for a template build's generator (interact-template.js)
      admit: info => this.admitBuildCall(job, info), settle: info => this.settleBuildCall(job, info) };
    return scripted ? { ...ctx, adapters: { anthropic: scriptedBuildAdapter(job) } } : ctx; // the scripted profile: no transport, no spend (interact-scripted.js)
  }
  // step: the index of the model step in the role's chain (interact-models.js callInteractRole). Every step has its own ceiling (INTERACT_LIMITS.calls[role], the call and its correction), counted
  // under the role for step 0 and `role#step` after it, so a schema-invalid primary followed by a fallback is not blocked by the primary's ceiling. The call record keeps its step.
  async admitBuildCall(job, { role, boundMicros, images, step = 0 }) {
    const key = await this.locked(async () => {
      const current = await this.get(job.id);
      if (!current || current.stopped || current.attempt !== job.attempt || current.stage !== job.stage || current.inFlight) return null;
      const countKey = step ? `${role}#${step}` : role, used = current.build.counts[countKey] ?? 0;
      if (used + 1 > INTERACT_LIMITS.calls[role]) throw Object.assign(fail(`This scene build reached its ${role.replace('build_', '')} limit.`, 429), { stopReason: 'budget' });
      if (Date.now() >= current.deadline) throw Object.assign(fail(`This explanation reached its time limit while ${current.stage}.`, 409), { stopReason: 'deadline' });
      current.build.counts[countKey] = used + 1; current.reservedMicros += boundMicros ?? 0;
      const callKey = `${current.id}-${role}-${current.calls.length + 1}`;
      current.inFlight = { key: callKey, role, at: Date.now() };
      current.calls.push({ key: callKey, role, step, attempt: current.attempt, requested: null, served: null, status: 'running', boundMicros: boundMicros ?? 0, images, costMicros: null, inputTokens: null, outputTokens: null, startedAt: Date.now(), endedAt: null });
      await this.save(current);
      return callKey;
    });
    if (!key) throw Object.assign(fail('This explanation changed while it was working.', 409), { abandoned: true });
    this.active.add(job.id); this.building.set(job.id, key);
  }
  async settleBuildCall(job, s) {
    const key = this.building.get(job.id);
    if (!key) return; // refused before it was admitted: nothing was recorded
    this.building.delete(job.id); this.active.delete(job.id);
    await this.locked(async () => {
      const current = await this.get(job.id), call = current.calls.find(c => c.key === key);
      const refused = s.status === 'refused';
      if (refused) { current.build.counts[call.step ? `${s.role}#${call.step}` : s.role]--; current.reservedMicros -= call.boundMicros; }
      const usage = s.usage?.raw ?? null;
      Object.assign(call, { requested: s.requested?.model ?? null, served: s.served?.model ?? null, status: refused ? 'refused' : s.status === 'unknown' ? 'unknown' : s.status === 'settled' ? 'settled' : 'failed',
        costMicros: refused ? 0 : s.costMicros ?? null, inputTokens: usage?.input_tokens ?? null, outputTokens: usage?.output_tokens ?? null, endedAt: Date.now(), error: s.error?.code || null,
        fallback: (call.step ?? 0) > 0 }); // a call answered by a later step of its role's chain is the fallback; the ledger row's fallbackFired is true when any call was
      if (current.inFlight?.key === key) current.inFlight = null;
      countStage(current.timing, { calls: 1, inputTokens: usage?.input_tokens, outputTokens: usage?.output_tokens, images: call.images,
        model: { requested: call.requested, served: call.served }, costMicros: call.costMicros, fallback: call.fallback, repairRound: current.round });
      await this.save(current);
    });
  }
  // What each build stage's result does to the job (the bodies are interact-job.js). A failure the checks or the review found is remembered as job.build.failure and goes to
  // repairOrStop (three rounds shared across validation, render and review); a candidate is replaced only by a repair that passed the same trusted validation.
  async applyBuild(job, stage, out) {
    const next = to => { endStage(job.timing, 'done'); job.stage = to; beginStage(job.timing, to); };
    const keep = (name, value) => this.state.storage.put(`build:${job.id}:${name}`, value);
    const drop = names => Promise.all(names.map(name => this.state.storage.delete?.(`build:${job.id}:${name}`)));
    const b = job.build;
    const failWith = async (failure, over = out) => {
      b.failure = failure; job.findings.push({ round: job.round, stage, ...(failure.problems?.length ? { problems: failure.problems } : { accepted: false, findings: failure.findings }) });
      // A generated (template) program has no repair loop: a problem in it is our bug. The job stops with fixed wording (owner, 2026-11-24: no check code, case name or engine text reaches the learner); the problems stay in job.findings and job.build.failure (owner diagnostics, detail=1) and the ledger's repairCauses.
      if (b.kind === 'template') return this.stopWith(job, 'template_error', 'spec', BLUEPRINT_FAILED_MESSAGE);
      return this.repairOrStop(job, over);
    };
    if (out.incomplete) return this.stopWith(job, 'incomplete', 'spec', `This scene plan needs more checks than one review can cover (${String(out.incomplete).slice(0, 300)}). Edit the request to use fewer checkpoints.`);
    if (stage === 'authoring') {
      if (out.template) { b.kind = 'template'; b.ms = { ...b.ms, gen: out.ms.gen }; } // generated from the plan: no build_author call (interact-template.js); gen is its monotonic body time
      if (out.draft) await keep('draft', out.draft);
      if (out.problems) return failWith({ stage: 'validate', problems: out.problems, findings: [] });
      await keep('artifacts', out.artifacts); await keep('composition', out.composition); await drop(['captures']);
      b.envelopeHash = out.composition.envelopeHash; b.failure = null;
      next('validating');
    } else if (stage === 'validating') {
      if (out.ms) b.ms = { ...b.ms, validate: round1((b.ms?.validate ?? 0) + out.ms.validate) };
      if (out.problems?.length) return failWith({ stage: 'validate', problems: out.problems, findings: [] });
      next('rendering');
    } else if (stage === 'rendering') {
      if (out.ms) b.ms = { ...b.ms, run: round1((b.ms?.run ?? 0) + out.ms.run), check: round1((b.ms?.check ?? 0) + out.ms.check) }; // summed over the rounds, the ledger's msRun and msCheck
      if (out.problems?.length) return failWith(out.failure ?? { stage: 'check', problems: out.problems, findings: [] });
      await keep('captures', out.captured); b.check = out.check; b.failure = null;
      job.renders += out.renders.length; countStage(job.timing, { captures: out.captured.length });
      await this.recordRenders(job, out.renders);
      // INTERACT_REVIEW=shadow: a candidate that passed the checks is delivered on its composition hash; the blind judge scores it afterwards (benchStep).
      if (reviewMode(this.env) === 'shadow') { job.findings.push({ round: job.round, stage: 'reviewing', accepted: true, findings: [], review: 'shadow' }); return this.acceptInteract(job); }
      next('reviewing');
    } else if (stage === 'reviewing') {
      if (out.accepted === true) { job.findings.push({ round: job.round, stage, accepted: true, findings: [] }); return this.acceptInteract(job); }
      return failWith(out.failure, out);
    } else if (stage === 'repairing') {
      job.candidates = [...(job.candidates || []), { round: job.round, operation: out.operation || null, progress: out.progress !== false, specHash: null, ...(out.repaired || out.invalid ? { envelope: out.composition?.envelopeHash ?? null } : {}) }];
      if (out.rejected) return this.stopWith(job, 'rounds', 'spec', 'The explanation did not pass its checks within three corrections. Edit the request and try again.');
      if (out.progress === false) return this.stopWith(job, 'no_progress', 'spec', 'The explanation could not be repaired. Edit the request and try again.');
      await keep('draft', out.draft); await drop(['captures']);
      if (out.invalid) { await drop(['artifacts', 'composition']); b.envelopeHash = null; return failWith(out.failure, { repairable: true, category: 'spec' }); }
      await keep('artifacts', out.artifacts); await keep('composition', out.composition);
      b.envelopeHash = out.composition.envelopeHash; b.failure = null;
      next('validating');
    }
    await this.save(job);
  }
  // The accepted /interact card: the main program, every supporting program and the compiled CardComposition (its envelope hash names each artifact), stored together behind this
  // canvas's ownership. The result says honestly that the checks looked at each panel and not at one image of the whole card (interact-checks.js, the ponytail above INTERACT_REVIEW_RULES).
  async acceptInteract(job) {
    const acceptAt = clockMs(), b = await this.loadBuild(job), author = job.calls.filter(c => c.role === 'build_author' && c.status === 'settled').at(-1);
    const main = b.artifacts.main.program, supporting = b.artifacts.supporting.map(s => ({ id: s.id, artifact: s.artifact.program }));
    const hashOf = async value => (await sha256Hex(JSON.stringify(value ?? null))).slice(0, 16);
    job.result = { jobId: job.id, resultId: job.resultId, cardId: job.cardId, canvas: { boardId: job.boardId }, promptRef: (await sha256Hex(job.prompt)).slice(0, 16),
      revision: job.revision, baseRevision: job.baseRevision, kind: 'program', bundleHash: main.bundleHash, sourceHash: main.sourceHash, manifestHash: main.manifestHash,
      versions: { schema: main.schemaVersion, runtime: main.runtimeVersion, sdk: main.sdkVersion, renderer: main.rendererVersion }, policyVersion: job.policyVersion,
      interact: { version: 1, planHash: b.composition.planHash, envelopeHash: b.composition.envelopeHash, rounds: job.round, completeCard: false, descriptionFit: job.design.fit?.styleVersion ?? null, ...(reviewMode(this.env) === 'shadow' ? { review: 'shadow' } : {}) } };
    await this.state.storage.put(`result:${job.resultId}`, { kind: 'interact', artifact: main, supporting, composition: b.composition, planHash: b.composition.planHash, identity: job.result, owner: { org: job.owner.org, email: job.owner.email }, boardId: job.boardId, cardId: job.cardId,
      authoredBy: author ? { requested: author.requested, served: author.served } : null, provenance: { ...provenanceOf(job), request: job.result.promptRef, context: await hashOf(job.context), edited: null } });
    job.build.ms = { ...job.build.ms, compose: round1(clockMs() - acceptAt) }; // the ledger's msCompose adds this to the authoring stage's own seal and compose time
    endStage(job.timing, 'accepted'); markTiming(job.timing, 'result');
    Object.assign(job, { stage: 'ready', stopReason: 'accepted' });
    if (reviewMode(this.env) === 'shadow' && this.env.INTERACT_JUDGE !== 'off') job.bench = { pending: true }; // INTERACT_JUDGE=off: no shadow judge call (it is an Anthropic call; owner, brief 25); durable: the alarm picks a ready job with bench pending up (benchStep), also after a restart
    await this.save(job); await this.finishUsage(job, 'completed');
  }

  // The bench lane: ONE judge call after delivery, platform-paid (never the learner's allowance, never a reservation of the job). Whatever happens here is kept in job.bench and
  // the job stays ready: a failure, a refusal or an interruption never reaches the card. A call that was interrupted may have been billed, so it is never resent.
  async benchStep(job) {
    if (job.bench?.running) {
      if (this.benching.has(job.id)) return;
      return this.locked(async () => {
        const current = await this.get(job.id);
        if (current.bench?.running && !this.benching.has(job.id)) { current.bench = { pending: false, error: { code: 'interrupted', message: 'The judge call was interrupted; it is not resent and its cost is unknown.' } }; await this.save(current); }
      });
    }
    const started = await this.locked(async () => {
      const current = await this.get(job.id);
      if (!current?.bench?.pending || this.benching.has(job.id)) return false;
      current.bench = { pending: false, running: true, startedAt: Date.now() }; await this.save(current); this.benching.add(job.id);
      return true;
    });
    if (!started) return;
    let judge, error;
    try {
      const b = await this.loadBuild(job), profile = interactJobProfile(job.flow.profile.id, this.env);
      if (await interactProfileHash(profile) !== job.flow.profile.hash) throw Object.assign(fail('The model settings changed since this request started.', 409, 'profile_changed'), { stopReason: 'profile_changed' });
      if (profile.id === SCRIPTED_PROFILE) judge = null; // a scripted job has no model call, so no judge call either
      else judge = await benchJudge({ id: job.id, plan: job.design.plan, artifacts: b.artifacts, composition: b.composition, captures: b.captures },
        { env: this.env, profile, adapters: { anthropic: { name: 'anthropic', call: args => interactAdapters({ env: this.env, callModel: this.benchTransport(job) }).anthropic.call(args) } } });
    } catch (e) { error = e; } finally { this.benching.delete(job.id); }
    await this.locked(async () => {
      const current = await this.get(job.id);
      current.bench = error ? { pending: false, error: { code: error.code || 'error', message: String(error.message).slice(0, 200), costMicros: error.costMicros ?? null } } : { pending: false, judge };
      await this.save(current);
    });
  }
  // The same admitted Anthropic dispatch as interactTransport, but under marked system usage: the platform guard alone (USAGE_PLATFORM_DAY_USD and the operation cap), no payer, so
  // the learner's monthly allowance is never reserved or charged. The attempt is recorded as an evaluation.
  benchTransport(job) {
    return (env, body, model) => spendTransport(withSystemUsage(this.env, 'artifact'), body, model, null, admitted => anthropic(admitted, body, model, null),
      { userId: job.owner.userId || job.owner.email, category: 'explain', provider: 'anthropic', kind: 'evaluation' });
  }

  async alarm() {
    await this.state.storage.setAlarm(Date.now() + 30000); // re-armed first: a terminated isolate still gets a recovery turn
    this.recoveryMs = null;
    let active = false; const started = Date.now(), trace = this.env.INTERACT_CHAIN === 'on' ? [] : null; // trace: one log line per alarm while chaining is on, to find a lost wake (stall-analysis.md)
    for (const [, snapshot] of await this.state.storage.list({ prefix: 'job:' })) {
      const job = await this.get(snapshot.id);
      if (!job || TERMINAL.has(job.stage) && !job.inFlight && !job.bench?.pending && !job.bench?.running || job.stage === 'awaiting_approval') continue;
      active = true; const from = job.stage;
      try { await this.rearm(job); await this.advance(job); await this.chain(job, started); } catch (error) { await this.failed(job, error); }
      trace?.push([job.id.slice(-6), from, (await this.get(job.id))?.stage, Date.now() - started]);
    }
    if (trace) console.log(JSON.stringify({ event: 'interact_alarm', ms: Date.now() - started, active, jobs: trace, recoveryMs: this.recoveryMs ?? null, armed: (await this.state.storage.getAlarm?.()) ?? null, now: Date.now() }));
    if (active) await this.wake(1000); else await this.state.storage.deleteAlarm?.();
  }

  // INTERACT_CHAIN=on (an interact job only; default off): the stages of one job run back to back inside this alarm instead of waiting about a second for the next one (each hop cost the alarm's wake delay).
  // Every stage still saves before the next starts, so a crash resumes at the last saved stage, and the 30 s recovery alarm above is the resume point. The chain stops at a terminal job, at awaiting_approval, at a call in flight,
  // when a stage changed nothing (no save: the alarm loop retries it as before) and after CHAIN_BUDGET_MS since this alarm began (the next alarm continues): the stages of a template build are CPU-light, a model stage is awaited either way.
  // The recovery alarm for the stage about to run (chaining on, interact jobs only; off, the 30 s armed at the top of alarm() stands).
  async rearm(job) {
    if (this.env.INTERACT_CHAIN !== 'on' || !job.flow) return;
    this.recoveryMs = chainRecoveryMs(this.env, job);
    await this.state.storage.setAlarm(Date.now() + this.recoveryMs);
  }

  async chain(job, started) {
    if (this.env.INTERACT_CHAIN !== 'on' || !job.flow) return;
    let prev = job; const budget = Number(this.env.INTERACT_CHAIN_BUDGET_MS ?? CHAIN_BUDGET_MS);
    for (let hop = 0; hop < CHAIN_MAX_HOPS && Date.now() - started < budget; hop++) {
      const next = await this.get(job.id);
      if (!next || TERMINAL.has(next.stage) || next.stage === 'awaiting_approval' || next.inFlight || (next.updatedAt === prev.updatedAt && next.stage === prev.stage)) return; // two saves in one millisecond (a 0 ms stage) are still progress when the stage moved
      prev = next;
      await this.rearm(next);
      await this.advance(next);
    }
  }

  // An in-flight call this object is not running was interrupted (restart, eviction): whether the provider accepted it is
  // unknown. It is never resent; its admission keeps its reservation (spendTransport never settled it), it counts against
  // the ceiling, and the job fails retryably once reconciled.
  async reconcile(job) {
    const call = job.calls.find(c => c.key === job.inFlight.key);
    if (call) Object.assign(call, { status: 'unknown', endedAt: Date.now() });
    job.inFlight = null;
    const wasLive = !TERMINAL.has(job.stage);
    if (wasLive) {
      endStage(job.timing, 'interrupted');
      Object.assign(job, { stage: 'failed', stopReason: 'error', failure: { stage: call?.role === 'review' ? 'reviewing' : job.stage, category: 'transport', message: 'An AI step was interrupted. You are not charged for it.', retryable: true } });
      await this.finishUsage(job, 'interrupted');
    }
    await this.save(job);
    if (wasLive) logJobFailure('explain', job, { windowMs: EXPLAIN_LIMITS.deadlines.jobMs, interrupted: true });
  }

  async advance(job) {
    if (job.inFlight) { if (!this.active.has(job.id)) await this.locked(async () => { const current = await this.get(job.id); if (current.inFlight && !this.active.has(job.id)) await this.reconcile(current); }); return; }
    if (TERMINAL.has(job.stage)) return this.benchStep(job); // only a delivered card with a bench step due gets here (alarm)
    if (Date.now() > job.deadline) throw Object.assign(fail(`This explanation reached its time limit while ${job.stage}.`, 409), { stopReason: 'deadline' });
    if (job.stage === 'queued') return this.move(job, job.flow ? 'design_authoring' : job.prepare && !job.approval ? 'preparing' : 'authoring');
    // interact: the design roles' model calls; a dev-only pin (interact-design-pin.js, never in production) answers them from the fixture plan.
    const ctx = { env: this.env, call: (role, spec) => this.paidCall(job, role, spec), limits: EXPLAIN_LIMITS,
      ...(job.flow ? { interact: async (role, args) => { const pin = job.flow.designKind === 'blueprint' ? null : designPinOf(this.env); return (pin && await pinnedDesignCall(pin, job, role, args)) || this.interactCall(job, role, args); }, capabilities: await designCapabilities(this.env, job), buildScene: this.deps.buildScene, designKind: job.flow.designKind, gap: job.flow.gap,
        // The description fit is a measurement; only the pure estimate exists in a Worker (no DOM), so it runs only when the server setting says so, labelled estimate in the stored receipt.
        descriptionFit: this.deps.descriptionFit ?? (this.env.INTERACT_DESCRIPTION_FIT === 'estimate' ? estimateDescriptionFit : undefined) } : {}) };
    if (this.buildFlow(job)) Object.assign(ctx, { build: await this.loadBuild(job), role: await this.buildRoleCtx(job) });
    const stage = job.stage, attempt = job.attempt;
    const run = { preparing: 'prepare', design_authoring: 'designAuthor', design_reviewing: 'designReview', design_revising: 'designRevise', design_verifying: 'designVerify', authoring: job.flow ? 'buildScene' : 'author', validating: 'validate', rendering: 'render', reviewing: 'review', repairing: 'repair' }[stage];
    const out = await this.pipeline[run](structuredClone(job), ctx);
    // A late result (after Stop, Retry or another stage) never overwrites what happened meanwhile.
    await this.locked(async () => {
      const current = await this.get(job.id);
      if (!current || current.stopped || current.attempt !== attempt || current.stage !== stage) return;
      await this.apply(current, stage, out || {});
    });
  }
  async move(job, stage) {
    await this.locked(async () => {
      const current = await this.get(job.id);
      if (!current || current.stopped || current.attempt !== job.attempt || current.stage !== job.stage) return;
      current.stage = stage; beginStage(current.timing, stage); markTiming(current.timing, 'firstFeedback');
      if (stage === 'authoring') markTiming(current.timing, 'generate');
      await this.save(current);
    });
  }
  async apply(job, stage, out) {
    const next = to => { endStage(job.timing, 'done'); job.stage = to; beginStage(job.timing, to); };
    // A capability gap (the request needs math, steps, an experiment or a component that cannot be drawn yet) ends the job
    // with what is missing: no repair, no simpler substitute card.
    if (out.gap) { await this.stopWith(job, 'capability_gap', 'capability', out.gap.message); job.failure.gap = out.gap; return this.save(job); }
    if (DESIGN_STAGES.includes(stage)) return this.applyDesign(job, stage, out);
    if (this.buildFlow(job) && BUILD_STAGES.includes(stage)) return this.applyBuild(job, stage, out);
    // The build seam returns what the legacy author returns (a program or a spec) until interact-runner.js owns the new flow's later stages.
    if (job.flow && stage === 'authoring' && !out.program && !out.spec) return this.stopWith(job, 'build_unsupported', 'internal', 'The scene builder returned nothing this job can continue with.');
    if (stage === 'preparing') {
      job.brief = out.brief; job.briefHash = await sha256Hex(JSON.stringify(out.brief)); job.approval = null; job.refinement = null;
      job.reply = typeof out.reply === 'string' ? out.reply : ''; // the model's own lead-in for the plan message, or nothing
      job.decision = out.decision ?? { capability: 'explain', requiresBrief: true, briefReasons: ['review_always'] };
      await this.finishUsage({ ...job, actionKey: null }, 'completed');
      // A prepared brief always waits for the learner's Generate (owner, 2026-10-29): no decision, threshold or pipeline answer
      // moves it on to authoring; only approve() does.
      endStage(job.timing, 'done'); job.stage = 'awaiting_approval'; beginStage(job.timing, 'awaiting_approval'); markTiming(job.timing, 'proposalReady');
      // A brief always reaches the learner: with no thread from the request (Tutor, Ctrl+K on a canvas without a chat), it
      // goes on the canvas's open Chat thread, a new one when there is none (owner default, 2026-10-22). Review is never skipped.
      job.threadId ??= await this.briefThread(job);
      await this.postBrief(job);
    } else if (stage === 'authoring') {
      // The author's reply is a catalogue spec or a program (a discriminated result); never both.
      if (out.program) Object.assign(job, { program: out.program, spec: null, artifact: null }); else Object.assign(job, { spec: out.spec, program: null, artifact: null });
      next('validating');
    }
    else if (stage === 'validating') {
      if (out.problems?.length) {
        job.findings.push({ round: job.round, stage, problems: out.problems });
        if (job.program) await recordRound(job, { stage, outcome: 'invalid', problems: out.problems }, this.state.storage);
        // A time presentation that only reveals is fixed deterministically first: no model call and no correction round.
        // With the program route on, a timed idea is never rewritten static: the problem goes to repair or to a stop with its reason.
        const fixed = job.spec && !programEnabled(this.env) ? presentationFix(job.spec) : null;
        if (!fixed) return this.repairOrStop(job, out);
        job.candidates = [...(job.candidates || []), { round: job.round, operation: 'presentation', progress: true, specHash: (await sha256Hex(JSON.stringify(fixed))).slice(0, 16) }];
        job.spec = fixed; next('validating');
      } else { if (out.artifact) Object.assign(job, { artifact: out.artifact, compiled: null }); else job.compiled = out.compiled; next('rendering'); }
    } else if (stage === 'rendering') {
      // A program that ran and failed goes to repair like a refused spec, with the reason; it is not a render failure.
      if (out.problems?.length) {
        job.findings.push({ round: job.round, stage, problems: out.problems });
        // Captures that completed before an oversized trace sent the program to repair are still platform renders.
        if (out.renders?.length) { job.renders += out.renders.length; await this.recordRenders(job, out.renders); }
        if (job.artifact) await recordRound(job, { stage, outcome: 'runtime', problems: out.problems, runtime: out.runtime }, this.state.storage);
        return this.repairOrStop(job, out);
      }
      if (out.coverage) job.coverage = out.coverage; else delete job.coverage;
      job.captures = out.captures || []; job.renders += out.renders?.length || 0; countStage(job.timing, { captures: job.captures.length });
      await this.recordRenders(job, out.renders || []);
      next('reviewing');
    } else if (stage === 'reviewing') {
      // The reviewer's findings are kept for an accepted result too (minor ones do not block it).
      job.findings.push({ round: job.round, stage, accepted: out.accepted === true, findings: out.findings || [] });
      if (job.artifact) await recordRound(job, { stage, outcome: out.accepted === true ? 'accepted' : 'rejected', findings: out.findings || [] }, this.state.storage);
      if (out.accepted === true) return this.accept(job, out);
      return this.repairOrStop(job, out);
    } else if (stage === 'repairing') {
      // Every candidate is recorded (round, operation, hash); a refused or empty repair stops the job rather than spend again.
      job.candidates = [...(job.candidates || []), { round: job.round, operation: out.operation || null, progress: out.progress !== false, specHash: out.spec ? (await sha256Hex(JSON.stringify(out.spec))).slice(0, 16) : null, ...(out.program ? { programHash: await programHashOf({ source: out.program.source, manifest: out.program.manifest }) } : {}), ...(out.rejected ? { rejected: out.rejected } : {}) }];
      if (out.rejected) return this.stopWith(job, 'unsupported_repair', 'spec', 'This explanation needs a change the repair step cannot make. Edit the request and try again.');
      if (out.progress === false) return this.stopWith(job, 'no_progress', 'spec', 'The explanation could not be repaired. Edit the request and try again.');
      if (out.program) Object.assign(job, { program: out.program, spec: null, artifact: null, compiled: null }); else Object.assign(job, { spec: out.spec, compiled: null });
      delete job.coverage; // the replaced artifact's sampling no longer describes anything
      next('validating');
    }
    await this.save(job);
  }
  // The design stages (interact-design.js decides; this stores, bounds and moves). Each stage's output is written under its own key before the job moves on, so a
  // restart or a retry resumes from saved work: design:<job>:<rev>:draft | review-N | revision-N | rejected-N | final.
  async applyDesign(job, stage, out) {
    const d = job.design, now = Date.now();
    const next = to => { endStage(job.timing, 'done'); job.stage = to; beginStage(job.timing, to); };
    const keep = (name, value) => this.state.storage.put(`design:${job.id}:${d.rev}:${name}`, value);
    if (out.blueprint) { await keep('blueprint', out.blueprint); if (out.final) await keep('blueprint-final', out.final); if (out.blueprint.build?.final) await keep('build-schema', out.blueprint.build.final); d.blueprint = { passed: out.blueprint.passed, repair: out.blueprint.build?.repair ?? null, seed: out.blueprint.seed, seconds: out.blueprint.seconds, costUsd: out.blueprint.costUsd, problems: out.blueprint.problems.slice(0, 3) }; console.log(JSON.stringify({ event: 'interact_blueprint', jobId: job.id, record: out.blueprint, final: out.final ?? null })); } // brief 41: the final blueprint (parsed, passed the full checker) is its own key beside the record // brief 39: the interactive-blueprint design phase, then the stop below
    if (out.fast) d.fast = out.fast; // the fast path's record (kind, model, calls, fallback, first problem, cost): kept on a pass, a fallback, a gap and a refused Opus brief alike
    if (out.stop) return this.stopWith(job, out.stop.reason, out.stop.category, out.stop.message, !['design_unresolved', 'design_gap'].includes(out.stop.reason));
    if (out.problems) {
      // A reply that cannot be used was still a counted call: the stage tries again while its role has calls left, else the design stops with the reasons.
      const role = { design_authoring: 'author', design_reviewing: 'review', design_revising: 'revise' }[stage];
      await keep(`${stage}-invalid-${d.counts[role]}`, { problems: out.problems, at: now });
      if (d.counts[role] < DESIGN_BOUNDS[role]) { if (stage === 'design_revising') d.problems = [...out.problems, ...d.problems].slice(0, 20); return this.save(job); }
      return this.stopWith(job, 'design_invalid', 'spec', `The scene design could not be completed: ${out.problems.slice(0, 3).map(p => `${p.path || 'plan'}: ${p.message}`).join('; ')}. Try again or edit the request.`, true);
    }
    if (stage === 'design_authoring') {
      Object.assign(d, { plan: out.plan, planHash: out.planHash, draftHash: out.planHash, problems: out.bindingProblems, review: null, pending: null, changes: [], reviews: [], revisions: [] });
      await keep('draft', { plan: out.plan, planHash: out.planHash, bindingProblems: out.bindingProblems, at: now });
      // A fast design passed its checks in the fill stage: no review and no reviser, straight to the closing check. A fallback began the Opus design here: its roles are reserved now.
      if (out.fast?.fallback && out.fast.fallback !== 'none') { const profile = interactJobProfile(job.flow.profile.id, this.env); job.reservation.preparationMicros += interactReservation(profile).preparationMicros; }
      next(out.fast?.kind === 'fast' || out.fast?.opusBrief ? 'design_verifying' : 'design_reviewing'); // an Opus-written brief (INTERACT_FAST_OPUS_BRIEF) passed the same checks as a fill: no review, no reviser
    } else if (stage === 'design_reviewing') {
      const followUp = d.revisions.length > 0, blocking = out.review.findings.filter(isBlocking);
      d.review = out.review;
      d.reviews.push({ n: d.reviews.length + 1, planHash: d.planHash, verdict: out.review.verdict, overridden: !!out.overridden, blocking: blocking.length, minor: out.review.findings.length - blocking.length, scores: [out.review.learning.score, out.review.sceneQuality.score], followUp });
      await keep(followUp ? `followup-${d.reviews.length}` : 'review', { review: out.review, planHash: d.planHash, overridden: !!out.overridden, at: now });
      if (out.review.verdict === 'gap') {
        const gap = capabilityGap(['other'], blocking.map(f => f.message).join(' ') || out.review.sceneQuality.buildability, 'design');
        await this.stopWith(job, 'capability_gap', 'capability', gap.message); job.failure.gap = gap; return this.save(job);
      }
      // The normal reviser always follows the first review. After a follow-up, findings that still block send it back once more while a revision is left.
      if (!followUp) next('design_revising');
      else if (blocking.length) {
        if (d.counts.revise < DESIGN_BOUNDS.revise) next('design_revising');
        else return this.stopWith(job, 'design_blocked', 'spec', `The scene plan still had ${blocking.length} blocking finding${blocking.length === 1 ? '' : 's'} after its allowed revisions: ${blocking.slice(0, 3).map(f => f.message).join(' ')} Edit the request and try again.`, true);
      } else { d.pending = null; next('design_verifying'); }
    } else if (stage === 'design_revising') {
      d.pending = out.revision; d.problems = [];
      d.revisions.push({ n: d.revisions.length + 1, fromHash: d.planHash, changes: out.revision.changes.length, unresolved: out.revision.unresolvedFindingIds });
      d.counts.revise = Math.max(d.counts.revise || 0, d.revisions.length); // a pinned (dev fixture) revision makes no counted call: the bound still sees every revision, so a plan the checks keep refusing ends the design instead of looping
      await keep(`revision-${d.revisions.length}`, { revision: out.revision, fromHash: d.planHash, at: now });
      next('design_verifying');
    } else if (out.next === 'revise') {
      await keep(`rejected-${d.revisions.length}`, { problems: out.feedback, ...(out.rejected || {}), at: now });
      Object.assign(d, { problems: out.feedback, pending: null });
      next('design_revising');
    } else if (out.next === 'review') {
      Object.assign(d, { changes: d.pending.changes, plan: out.plan, planHash: out.planHash, pending: null, problems: [] });
      next('design_reviewing');
    } else {
      // Closed: blocking findings answered, the final plan validated, every panel's runtime bound, the description fit receipt on file. The plan is the proposal.
      Object.assign(d, { plan: out.plan, planHash: out.planHash, finalHash: out.planHash, fit: out.fit, runtimeHash: out.runtimeHash, open: out.open, carried: out.carried, pending: null, problems: [] });
      d.approvalHash = await approvalHashOf(job, d);
      await keep('final', { plan: out.plan, planHash: out.planHash, fit: out.fit, runtimeHash: out.runtimeHash, approvalHash: d.approvalHash, open: out.open, carried: out.carried, at: now });
      await this.finishUsage({ ...job, actionKey: null }, 'completed');
      endStage(job.timing, 'done'); markTiming(job.timing, 'proposalReady');
      // INTERACT_DESIGN_KIND=fast, a fill that passed (no fallback, never an Edit): no approval pause (brief 14). The system approves the same signed plan and the build starts at once; no proposal card is posted.
      // A refused admission (credits) leaves the ordinary proposal below, where Generate refuses with its own reason. An Opus fallback always stops for the learner, as before.
      if (d.fast?.kind === 'fast' && !d.refinements && await this.admitGeneration(job).then(() => true, () => false)) {
        markTiming(job.timing, 'generate'); job.settings = planProposalFields(job).settings;
        Object.assign(job, { approval: { scenePlanHash: d.finalHash, profileHash: job.flow.profile.hash, planRevision: d.rev, runtimeHash: d.runtimeHash, approvalHash: d.approvalHash, at: Date.now(), by: 'fast-path' }, stage: 'authoring', deadline: Date.now() + INTERACT_LIMITS.deadlines.jobMs,
          build: { counts: { build_author: 0, build_review: 0, build_repair: 0 }, failure: null, check: null, envelopeHash: null } });
        beginStage(job.timing, 'authoring');
      } else {
        job.stage = 'awaiting_approval'; beginStage(job.timing, 'awaiting_approval');
        job.threadId ??= await this.briefThread(job);
        await this.postBrief(job);
      }
    }
    await this.save(job);
  }

  // Generate on a scene plan (INT-03-C08): only the exact current final plan, once. Early, stale, edited, cancelled and unbound proposals are refused before anything is
  // consumed; the proposal's title, description and settings are compared with the plan and never patched into it.
  async approveScenePlan(job, payload) {
    const d = job.design, p = payload.proposal;
    const stale = (message = 'This scene plan changed. Review the latest plan before generating.', code = 'plan_stale') => fail(message, 409, code);
    if (job.proposal && job.proposal.id === p?.proposal_id && job.proposal.version === p?.version) return json({ job: publicExplainJob(job) });
    if (job.stage === 'cancelled') throw stale('This explanation was stopped. Ask for it again to make one.');
    if (DESIGN_STAGES.includes(job.stage)) throw stale('The scene plan is not ready to generate yet.', 'plan_not_ready');
    if (job.stage !== 'awaiting_approval' || !d.finalHash) throw stale();
    const refused = await verifyProposal(this.env, p, job.owner.email);
    if (refused) throw fail(refused, 409, 'proposal_invalid');
    const want = planProposalFields(job);
    const bound = ['scene_plan_version', 'scene_plan_hash', 'profile_hash', 'runtime_binding_hash', 'approval_hash', 'plan_revision', 'board', 'revision', 'job', 'org', 'app'].every(key => canonicalJson(p.input?.[key]) === canonicalJson(want.input[key]));
    if (p.command !== 'explain' || !bound) throw stale();
    // The stored plan is the one that was hashed and approved, and nothing about the card was edited around it.
    if (await scenePlanHash(d.plan) !== d.finalHash || await approvalHashOf(job, d) !== d.approvalHash) throw stale('The stored scene plan does not match its approval. Edit the request and try again.');
    const squash = text => String(text).replace(/\s+/g, ' ').trim();
    if (squash(p.title) !== squash(want.title) || p.description !== want.description || canonicalJson(p.settings) !== canonicalJson(want.settings) || canonicalJson(p.assumptions ?? []) !== canonicalJson(want.assumptions) || canonicalJson(p.limitations ?? []) !== canonicalJson(want.limitations) || (p.references || []).length) throw stale('This plan was edited without a design review. Use Edit so the change is reviewed.', 'plan_edited');
    // Still buildable now: every panel's runtime against the tuples this server seals today, and the description fit receipt for exactly this copy.
    const capabilities = await designCapabilities(this.env, job), parsed = parseScenePlan(d.plan, capabilities), problems = [...(parsed.ok ? [] : parsed.problems), ...runtimeProblems(d.plan, capabilities), ...await descriptionFitProblems(d.plan, d.fit)];
    if (problems.length) throw fail(`This scene plan can no longer be built as designed (${problems[0].path || 'plan'}: ${problems[0].message}). Edit the request to design it again.`, 409, 'runtime_unavailable');
    await this.admitGeneration(job);
    const used = await consumeProposal(this.env.LEARN_DB, p, job.owner.email, { org: job.owner.org, app: job.app }, job.id);
    if (used) throw fail(used.error, 409, used.code);
    job.proposal = { id: p.proposal_id, version: p.version };
    job.settings = want.settings;
    markTiming(job.timing, 'generate');
    Object.assign(job, { approval: { scenePlanHash: d.finalHash, profileHash: job.flow.profile.hash, planRevision: d.rev, runtimeHash: d.runtimeHash, approvalHash: d.approvalHash, at: Date.now() }, stage: 'authoring', deadline: Date.now() + INTERACT_LIMITS.deadlines.jobMs,
      // The build's own small record: its role call counts (ceilings of INTERACT_LIMITS.calls), the last failure to repair, the checks' coverage. The candidate itself is under build:<job>:*.
      build: { counts: { build_author: 0, build_review: 0, build_repair: 0 }, failure: null, check: null, envelopeHash: null } });
    beginStage(job.timing, 'authoring');
    await this.save(job); await this.wake();
    return json({ job: publicExplainJob(job) }, 202);
  }

  async repairOrStop(job, out) {
    if (!job.flow) await this.recordDefects(job, out.findings); // shared-library defects are the legacy specs' backlog; a composed card's findings are its own program's
    // A program has no unrepairable finding of its own to blame once the corrections are spent: the budget is the reason it stops.
    const program = job.artifact || job.program;
    if (program && job.round >= EXPLAIN_LIMITS.correctionRounds) return this.stopWith(job, 'rounds', out.category || 'spec', 'The explanation did not pass its checks within three corrections. Edit the request and try again.');
    if (out.repairable === false) return this.stopWith(job, 'unsupported_repair', out.category || 'spec', out.message || 'This explanation needs a change the repair step cannot make. Edit the request.');
    if (job.round >= EXPLAIN_LIMITS.correctionRounds) return this.stopWith(job, 'rounds', out.category || 'spec', 'The explanation did not pass its checks within three corrections. Edit the request and try again.');
    job.round++; endStage(job.timing, 'rejected'); job.stage = 'repairing'; beginStage(job.timing, 'repairing');
    await this.save(job);
  }
  // Component and renderer defects: one durable, deduplicated backlog entry per defect on this canvas, and one sanitized log
  // line for the development backlog (T11). Runtime code never edits the library.
  async recordDefects(job, findings) {
    // Shared-library defects only: a program card's own layout finding is the program's to fix, never a library backlog entry.
    for (const { key, category, component } of await defectKeys(job.spec, job.artifact || job.program ? (findings || []).filter(f => f.category === 'renderer') : findings)) {
      const entry = await this.state.storage.get(`defect:${key}`), now = Date.now();
      await this.state.storage.put(`defect:${key}`, { key, category, component, count: (entry?.count || 0) + 1, firstAt: entry?.firstAt || now, lastAt: now });
      console.log(JSON.stringify({ event: 'explain_defect', key, category, component, count: (entry?.count || 0) + 1 }));
    }
  }
  async stopWith(job, stopReason, category, message, retryable = false) {
    endStage(job.timing, stopReason);
    Object.assign(job, { stage: 'failed', stopReason, failure: { stage: job.stage, category, message, retryable } });
    await this.save(job); await this.finishUsage(job, 'failed');
    logJobFailure('explain', job, { windowMs: EXPLAIN_LIMITS.deadlines.jobMs });
  }
  // A program result: the artifact (source, manifest, pinned versions, host-computed hashes) stored behind this canvas's ownership,
  // with the model that authored it and the provenance of what it was given. Its identity names the bundle, not a scene.
  async acceptProgram(job) {
    const artifact = job.artifact, author = job.calls.filter(c => c.role === 'author' && c.status === 'settled').at(-1);
    const hashOf = async value => (await sha256Hex(JSON.stringify(value ?? null))).slice(0, 16);
    job.result = { jobId: job.id, resultId: job.resultId, cardId: job.cardId, canvas: { boardId: job.boardId }, promptRef: (await sha256Hex(job.prompt)).slice(0, 16),
      revision: job.revision, baseRevision: job.baseRevision, kind: 'program', bundleHash: artifact.bundleHash, sourceHash: artifact.sourceHash, manifestHash: artifact.manifestHash,
      versions: { schema: artifact.schemaVersion, runtime: artifact.runtimeVersion, sdk: artifact.sdkVersion, renderer: artifact.rendererVersion }, policyVersion: job.policyVersion };
    await this.state.storage.put(`result:${job.resultId}`, { kind: 'program', artifact, identity: job.result, owner: { org: job.owner.org, email: job.owner.email }, boardId: job.boardId, cardId: job.cardId,
      authoredBy: author ? { requested: author.requested, served: author.served } : null,
      provenance: { ...provenanceOf(job), request: job.result.promptRef, context: await hashOf(job.context), edited: job.baseRevision ?? null } });
    endStage(job.timing, 'accepted'); markTiming(job.timing, 'result');
    Object.assign(job, { stage: 'ready', stopReason: 'accepted' });
    await this.save(job); await this.finishUsage(job, 'completed');
  }
  async accept(job, out) {
    if (job.artifact) return this.acceptProgram(job);
    const spec = JSON.stringify(job.spec), compiled = JSON.stringify(job.compiled);
    job.result = { jobId: job.id, resultId: job.resultId, cardId: job.cardId, canvas: { boardId: job.boardId }, promptRef: (await sha256Hex(job.prompt)).slice(0, 16),
      revision: job.revision, baseRevision: job.baseRevision, specHash: (await sha256Hex(spec)).slice(0, 16), compiledHash: (await sha256Hex(compiled)).slice(0, 16),
      componentVersions: out.componentVersions || job.compiled?.componentVersions || {}, policyVersion: job.policyVersion };
    await this.state.storage.put(`result:${job.resultId}`, { spec: job.spec, compiled: job.compiled, identity: job.result, provenance: provenanceOf(job) });
    endStage(job.timing, 'accepted'); markTiming(job.timing, 'result');
    Object.assign(job, { stage: 'ready', stopReason: 'accepted' });
    await this.save(job); await this.finishUsage(job, 'completed');
  }
  // Renders are platform compute (feature render, free to the learner, cost unknown), recorded once per capture batch.
  async recordRenders(job, renders) {
    for (const render of renders) {
      const scoped = withUsage(this.env, { feature: 'render' });
      noteUsageIdentity(scoped, job.owner);
      await recordMedia(scoped, { provider: 'explain_renderer', ok: render.ok !== false });
      await finishAction(scoped, render.ok !== false ? { status: 'completed', result: 'full' } : { status: 'failed', result: 'none' });
    }
  }
  async failed(job, error) {
    await this.locked(async () => {
      const current = await this.get(job.id);
      if (!current || TERMINAL.has(current.stage) || current.inFlight || error.abandoned) return;
      endStage(current.timing, 'failed');
      if (error.code === 'provider_unavailable') {
        // Paused, not lost: stage, spec, compiled result and captures stay; Retry resumes at this stage (retry()).
        Object.assign(current, { stage: 'failed', stopReason: 'provider_unavailable', failure: { stage: current.stage, category: 'provider_unavailable', message: error.message, retryable: true } });
        // Not a finding: a paused repair resumes from the findings it was given (the refused call is in calls, status refused).
        await this.save(current); await this.finishUsage(current, 'failed');
        logJobFailure('explain', current, { windowMs: EXPLAIN_LIMITS.deadlines.jobMs });
        return;
      }
      const refused = ['spend_limited', 'spend_refused'].includes(error.code) || error.status === 429;
      const policy = error instanceof ExplainPolicyError;
      Object.assign(current, { stage: 'failed', stopReason: error.stopReason || (refused ? 'budget' : 'error'),
        failure: { stage: current.stage, category: refused ? 'budget' : policy ? 'transport' : error.category || 'internal', message: error.status || policy ? error.message : 'The explanation stopped unexpectedly.', retryable: !error.stopReason && error.code !== 'model_unavailable' } });
      // Private, structured: what failed, never the learner's words or the provider's raw text in a log.
      current.findings.push({ round: current.round, stage: current.failure.stage, error: error.code || error.name || 'error' });
      await this.save(current); await this.finishUsage(current, 'failed');
      logJobFailure('explain', current, { windowMs: EXPLAIN_LIMITS.deadlines.jobMs });
    });
  }
}

export { timingSummary as explainTimingSummary };
