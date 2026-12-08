// Review render of a generated /explain program (explain sandbox Task 6): the server-sealed artifact is verified and run by the
// SAME host (host.js), pinned engine (runtime.js), SDK, frame normaliser and shared Frame the learner's card uses, then drawn so
// the driver can screenshot it. Loaded on demand by render-scene.jsx (window.__renderProgram), so a legacy scene capture never
// loads the interpreter.
//
// The engine runs in a REAL dedicated Worker, as on the learner's card (page-worker.js): the page fetches the bundled worker script and the
// WASM through the intercepted /static assets, checks the WASM against the pinned fingerprint, compiles it and starts the Worker from a
// Blob, handing it the compiled module, so the Worker fetches nothing itself and host.js can Worker.terminate it. Worker termination
// itself is proven by e2e/explain-program-check.mjs; that Browser Rendering leaves the blob: Worker alone is only provable in a real run.
//
// A stateful program (schema 2) is initialized with request.seed, then each of request.events (at most REVIEW_EVENTS, server-chosen) is
// reduced in order through the same host, and the resulting state is evaluated: the card's own path, never a replay elsewhere.
// request: { program: ProgramArtifact, time, inputs, theme, width, height, seed?, events? }
// -> { ok: true, frame, fonts, theme, bundleHash, trace, drawn } | { ok: false, programError: { code, diagnostic } } | { ok: false, error }
import { flushSync } from 'react-dom';
import { Frame } from '../src/AnimatedScene.jsx';
import { STATEFUL_SCHEMA_VERSION, canonicalJson, parseArtifact, sha256Hex } from '../src/explain-program/contract.js';
import { normalizeFrame } from '../src/explain-program/frame.js';
import { traceFrame, traceObjects } from '../src/explain-program/frame-overlap.js';
import { createProgramHost } from '../src/explain-program/host.js';
import { evaluateRequestFor } from '../src/explain-program/program-card.js';
import { replayTransitions } from '../src/explain-program/interaction.js';
import { pageWorkerFactory } from '../src/explain-program/page-worker.js';

const NOOP = () => {};
let factory = null; // the Worker factory for this page: the script and the compiled engine are fetched once

// where: the runtime's phase (setup, load, evaluate, serialize, engine) and elapsed ms when it reported them, so a load overrun can be told from an evaluate overrun.
const PHASES = ['setup', 'load', 'evaluate', 'initialize', 'reduce', 'serialize', 'engine'];
const STATE_SHOWN = 400; // a state this small is shown to the reviewer whole; a larger one by its hash and size only
const failure = (code, diagnostic, where) => ({ ok: false, programError: { code, diagnostic: String(diagnostic ?? '').slice(0, 500),
  ...(PHASES.includes(where?.phase) ? { phase: where.phase } : {}), ...(Number.isFinite(where?.ms) ? { ms: Math.round(where.ms * 10) / 10 } : {}) } });

export async function renderProgram(request, { host, root, frames, faces, nextMount }) {
  window.__renderDone = null;
  const parsed = parseArtifact(request.program);
  if (!parsed.ok) return (window.__renderDone = failure(parsed.error.code, parsed.issue));
  const artifact = parsed.value, { manifest } = artifact;
  document.documentElement.classList.toggle('dark', request.theme === 'dark');
  // A page that cannot load its own engine is a platform failure, not the program's: it is not a programError (the server retries the render).
  try { factory ??= pageWorkerFactory(); await factory; } catch (error) { factory = null; return (window.__renderDone = { ok: false, error: `engine unavailable: ${String(error.diagnostic ?? error.message).slice(0, 300)}` }); }
  const composition = request.composition ?? null;
  const allowPlotBreaks = Boolean(composition && !composition.problems);
  const programHost = createProgramHost({ artifact, createWorker: await factory, allowPlotBreaks });
  const stateful = artifact.schemaVersion === STATEFUL_SCHEMA_VERSION;
  const seed = stateful && Number.isInteger(request.seed) ? request.seed : 0, events = stateful && Array.isArray(request.events) ? request.events : [];
  const card = { inputs: request.inputs, seed };
  let reply, state = null, drawnInputs = null; // drawnInputs: a stateful replay's final inputs (an input event changes them)
  try {
    // A stateful capture replays as the card plays: the initial state and each state after it must pass the card's own frame check
    // (interaction.js replayTransitions), so a sequence the learner could not get through never passes review.
    if (stateful) ({ state, reply, inputs: drawnInputs } = await replayTransitions({ host: programHost, manifest, inputs: evaluateRequestFor(manifest, card, 0, 'i').inputs, seed, time: request.time ?? 0, events, allowPlotBreaks }));
    else reply = await programHost.evaluate(evaluateRequestFor(manifest, card, request.time ?? 0, 1, null, composition)); // the card's own request builder
  }
  catch (error) {
    const after = stateful ? ` (at state ${error.replayStep ?? 0} of ${events.length}: ${error.replayStep ? 'after event ' + error.replayStep : 'the initial state'})` : '';
    return (window.__renderDone = failure(error.code || 'runtime_error', `${error.diagnostic ?? error.message ?? ''}${after}`, error.where ?? { phase: error.replayPhase ?? 'evaluate' }));
  }
  finally { programHost.dispose('review render done'); }
  const asked = evaluateRequestFor(manifest, drawnInputs ? { ...card, inputs: drawnInputs } : card, request.time ?? 0, 1, null, composition);
  const view = normalizeFrame(reply.frame, manifest, { allowPlotBreaks });
  if (!view.ok) return (window.__renderDone = failure(view.error.code, view.issue));

  const width = request.width || view.scene.width, height = request.height || view.scene.height;
  host.style.width = `${width}px`;
  host.style.height = `${height + 160}px`;
  flushSync(() => root.render(
    <div data-render-target data-program-bundle={artifact.bundleHash} key={nextMount()} className="flex h-full flex-col gap-2 bg-white p-3">
      <div data-program-frame role="group" aria-label={manifest.description} className="min-h-0 flex-1 overflow-hidden rounded-lg border border-line bg-white">
        <Frame interact scene={view.scene} state={view.state} selecting={false} marked={null} picked={null} pop={{ duration: 0 }} fixedView onPick={NOOP} onRegion={NOOP} />
      </div>
      {view.readouts.length > 0 && (
        <p data-program-readouts className="shrink-0 text-sm tabular-nums text-ink">{view.readouts.map(readout => `${readout.label}: ${readout.text}`).join(' · ')}</p>
      )}
      {manifest.assumptions.length > 0 && <p data-program-assumptions className="shrink-0 text-[11px] text-ink-2">Assumes: {manifest.assumptions.join(' ')}</p>}
    </div>,
  ));
  await frames(2);
  const frame = host.querySelector('[data-animation-frame]');
  if (!frame) return (window.__renderDone = { ok: false, error: host.textContent.trim().slice(0, 500) || 'nothing rendered' });
  await Promise.all(faces.map(face => document.fonts.load(face)));
  await document.fonts.ready;
  // Grow the card by its own chrome so the frame gets exactly the declared size (as render-scene.jsx does for a scene card).
  let box;
  for (let attempt = 0; attempt < 3; attempt++) {
    const chromeW = host.clientWidth - frame.clientWidth, chromeH = host.clientHeight - frame.clientHeight;
    host.style.width = `${width + chromeW}px`;
    host.style.height = `${height + chromeH}px`;
    await frames(3);
    box = frame.getBoundingClientRect();
    if (Math.round(box.width) === width && Math.round(box.height) === height) break;
  }
  if (Math.round(box.width) !== width || Math.round(box.height) !== height) {
    return (window.__renderDone = { ok: false, error: `frame is ${Math.round(box.width)}x${Math.round(box.height)}, declared ${width}x${height}` });
  }
  const missing = faces.filter(face => !document.fonts.check(face));
  window.__renderDone = {
    ok: true, frame: { width: Math.round(box.width), height: Math.round(box.height) }, fonts: { missing }, theme: request.theme || 'light',
    // What the driver asserts: the bundle that ran is the sealed one, and something was actually drawn.
    bundleHash: artifact.bundleHash,
    drawn: { objects: view.scene.objects.length, elements: frame.querySelectorAll('svg *').length, readouts: view.readouts.length },
    trace: { inputs: asked.inputs, time: asked.time, quantities: reply.quantities, metrics: { ms: Math.round(reply.metrics.ms * 100) / 100 },
      // /interact only (a legacy trace is read whole by the reviewer under a byte limit): the frame's readout values and the text it draws, for the plan-bound checks.
      ...(composition ? { readouts: Object.fromEntries((reply.frame.readouts || []).map(r => [r.id, r.value])), texts: (reply.frame.objects || []).filter(o => o.kind === 'text' && typeof o.text === 'string' && o.text).slice(0, 24).map(o => o.text.slice(0, 160)), objects: traceObjects(reply.frame.objects), frame: traceFrame(reply.frame) } : {}),
      ...(stateful ? await stateTrace(seed, events, state) : {}) },
  };
  return window.__renderDone;
}

// What the reviewer reads about a stateful capture: the seed and events replayed, and the resulting state (whole when small, else its hash and size).
async function stateTrace(seed, events, state) {
  const json = canonicalJson(state), bytes = new TextEncoder().encode(json).length;
  return { seed, events, stateHash: await sha256Hex(json), ...(bytes <= STATE_SHOWN ? { state } : { stateBytes: bytes }) };
}
