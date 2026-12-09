// Build-half sprint item 2: the headless run (INTERACT_RUN=headless). The sealed artifact of run 15 (a real READY card from the clone, saved under
// docs/features/interact/evidence/2026-11-12-clone-runs/runs/15-boundary-capture-fix-READY; copies in fixtures/interact) runs in-process at its plan's cases and the
// deterministic checks give the result the recorded browser run gave: the same ten captures (job timing: rendering, captures 10), no problem, every control probed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { verifyComposition } from '../../web/src/interact-composition.js';
import { LIMITS } from '../../web/src/explain-program/limits.js';
import { buildPlanCaptureCases, checkSceneAgainstPlan, headlessCaptureCard } from '../src/interact-checks.js';
import { captureRole } from '../src/interact-job.js';
import { interactOracle } from '../src/interact-oracle.js';

const load = name => JSON.parse(readFileSync(new URL(`./fixtures/interact/${name}`, import.meta.url), 'utf8'));
const { artifact, composition } = load('run15-result-artifact.json'), plan = load('run15-plan.json').plan, recorded = load('run15-job-detail.json');
const artifacts = { main: { kind: 'program', program: artifact }, supporting: [] };

test('run 15 headless: the sealed artifact is intact, runs at the plan\'s cases and passes every deterministic check, as the recorded browser run did', async () => {
  assert.deepEqual(await verifyComposition(composition, artifacts), []);
  const { cases, probes, coverage } = buildPlanCaptureCases(plan, composition, artifacts);
  assert.equal(cases.length + probes.length, recorded.diagnostics.timing.stages.find(s => s.stage === 'rendering').captures, 'the same number of captures as the recorded run');
  assert.deepEqual([coverage.incomplete, coverage.problems], [false, []]);
  const captures = await headlessCaptureCard({})({ composition, artifacts, cases: [...cases, ...probes] });
  assert.equal(captures.length, cases.length + probes.length);
  const det = checkSceneAgainstPlan({ plan, composition, artifacts, captures, cases, probes, oracle: interactOracle(plan), allowPartialCard: true });
  // Item 6 (label clearance, in frame-overlap.js) now catches what a reviewer, not a check, found in the recorded run: only layout (overlap) problems, with the ids the reviewer named.
  assert.deepEqual([...new Set(det.problems.map(p => p.code))], ['overlap'], 'nothing but layout problems: every numeric, binding and capture check passed as in the recorded run');
  assert.ok(det.problems.some(p => /heldAL.*gateB/.test(p.message)), 'the held ball label 3.8 px from the gate leg');
  assert.deepEqual(det.coverage.cases, cases.map(c => c.id));
  assert.deepEqual(det.coverage.effects.untested, []);
  assert.deepEqual(det.coverage.effects.tested, plan.controls.filter(c => c.binding.kind === 'input' && c.affects.length).map(c => c.id));
  assert.equal(det.coverage.oracle.checked, 0, 'this plan is not a canonical one: the numbers are checked structurally and the coverage says so');
  assert.match(det.coverage.oracle.note, /no trusted expected values/);
});

test('a headless capture is a trace and nothing else: synthetic, no pixels, no key, no hash of a picture, and the program ran at the case\'s own time and inputs', async () => {
  const { cases } = buildPlanCaptureCases(plan, composition, artifacts);
  const captures = await headlessCaptureCard({})({ composition, artifacts, cases });
  for (const [i, c] of captures.entries()) {
    assert.deepEqual([c.synthetic, c.completeCard, c.png, c.key, c.sha256, c.compositionHash], [true, false, undefined, undefined, null, composition.envelopeHash]);
    assert.equal(c.caseId, cases[i].id);
    assert.equal(c.trace.time, cases[i].time);
    assert.match(c.trace.frameHash, /^[0-9a-f]{64}$/);
    assert.ok(Object.keys(c.trace.quantities).length && c.trace.objects.length);
    assert.equal(c.tries, 1, 'the Program ran once: it never hit the time limit');
  }
});

// the same Program with a short loop on load: the engine looks at the clock every few thousand steps, and a Program as small as this one would finish before its first look
const busy = { ...artifacts, main: { kind: 'program', program: { ...artifact, source: `${artifact.source}\nfor (let i = 0; i < 30000; i++) {}\n` } } };
// runProgram reads limits.interruptMs once per call, so a limits object can spend the time limit of the first `slow` calls and give the normal 50 ms to the rest
const slowFirst = slow => { let calls = 0; const limits = { ...LIMITS }; Object.defineProperty(limits, 'interruptMs', { get: () => (calls++ < slow ? 1e-6 : LIMITS.interruptMs) }); return limits; };

test('the headless run repeats a call that hits the time limit, three tries in all (as Build\'s frame test does): a slow first try is captured with tries 2, three slow tries fail with runtime_limit, any other error returns at once', async () => {
  const { cases } = buildPlanCaptureCases(plan, composition, artifacts);
  const run = (limits, withArtifacts = busy) => headlessCaptureCard({}, { limits })({ composition, artifacts: withArtifacts, cases: cases.slice(0, 2) });
  const plain = await run(undefined);
  assert.deepEqual(plain.map(c => c.tries), [1, 1]);
  const twice = await run(slowFirst(1));
  assert.deepEqual(twice.map(c => c.tries), [2, 1], 'the first case needed a second try and says so');
  assert.deepEqual(twice.map(c => c.trace), plain.map(c => c.trace), 'the retried capture is the capture of a run that was never slow');
  const never = await run(slowFirst(3));
  assert.deepEqual(never.map(c => c.tries), [3, 1], 'three tries, no fourth');
  assert.equal(never[0].trace.error.code, 'runtime_limit');
  assert.deepEqual(never[1].trace, plain[1].trace, 'the next case runs on as usual');
  const broken = await run(undefined, { ...artifacts, main: { kind: 'program', program: { ...artifact, source: 'throw new Error("no")' } } });
  assert.deepEqual([broken[0].tries, broken[0].trace.error.code === 'runtime_limit'], [1, false], 'an error that is not the time limit is not retried');
});

test('INTERACT_RUN: unset or browser keeps the job\'s own capture seam, headless replaces it, anything else is refused', async () => {
  const seam = async () => [];
  const role = { env: {}, captureCard: seam };
  assert.equal(captureRole(role), role);
  assert.equal(captureRole({ ...role, env: { INTERACT_RUN: 'browser' } }).captureCard, seam);
  const headless = captureRole({ ...role, env: { INTERACT_RUN: 'headless', INTERACT_REVIEW: 'shadow' } });
  assert.notEqual(headless.captureCard, seam);
  assert.equal(typeof headless.captureCard, 'function');
  assert.throws(() => captureRole({ ...role, env: { INTERACT_RUN: 'Headless' } }), /INTERACT_RUN must be browser or headless/);
  assert.throws(() => captureRole({ ...role, env: { INTERACT_RUN: 'headless' } }), /needs INTERACT_REVIEW=shadow/, 'no pixels for the gating review');
});
