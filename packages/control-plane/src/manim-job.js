// /motion Manim style durable job (owner 2026-12-03, design docs/superpowers/specs/2026-12-03-motion-manim-design.md D10-D14). One
// ManimJobs Durable Object per canvas (idFromName(board.id)), on the shape of whiteboard-job.js: a request fence per card, short locked
// mutations, alarm-driven stages, a call ledger with leases. No proposal card (D10): the job starts when /motion is typed and its pending
// card shows the step; the recorded narration sets the length (D11).
//
// Stages: queued -> planning -> narrating -> (revising -> narrating, once) -> rendering -> (repairing -> rendering, once) -> ready;
// failed is terminal. authoring runs only when the scene was not written during narrating.
//   planning    one Gemini call (manim/prompts.mjs planPrompt): title, theme, beats (narration + visual); wakes the renderer (wakeRenderer)
//   narrating   first, a plan whose words (at the planning rate) already run past its limit goes to its one revision with nothing
//               voiced (owner 2026-12-08). Then voice and scene together (owner 2026-12-03): one narrator call per beat (whiteboard-tts.js narrateBeat), a few at once,
//               each MP3 checkpointed to R2 and measured, while one Gemini call writes the scene through the kit (rh_kit) for beat
//               lengths estimated from the words (plan.mjs estimateSeconds). A narration too long for its target gets one storyline
//               revision (revising, the scene discarded); anything outside 5 to 60 s fails. A plan whose words already look too long
//               is voiced first and its scene written after (authoring), as the revision would discard it.
//   authoring   one Gemini call: the scene for the measured beat lengths
//   rendering   the Manim renderer's /manim routes (learn-render motion/service/manim-routes.mjs); a render the scene caused gets one Author
//               repair (repairing); the MP4 and poster are pulled to R2, the captions written: ready
//
// Money (as whiteboard-job.js): every Gemini call is admitted on its own (spendTransport, provider google, category motion), every narrator call
// through elevenSpendTransport (whiteboard-tts.js), all under the job's actionKey. A failed job is refunded by key (refundActionByKey); a ready
// video is charged. The render is platform-funded, as the whiteboard's.
//
// Lease: a call's intent is stored before it is sent (inFlight, a list with `until` per call: voice and scene run together); its result is
// applied only while that same call is still the running one. An in-flight call this object is not running (the object restarted) is never
// sent again: once every lease has expired the job fails.
// ponytail: POST /manim/render carries no idempotency key (the MVP1 routes have none): an eviction between the POST and saving its render id
// renders once more (platform-funded, no model call). Add the key with the production renderer.
import { logJobFailure } from './job-failure-log.js';
import { spendTransport } from './learn-spend.js';
import { refusalBody } from './learn-spend-ledger.js';
import { isPaidSpendReply } from './learn-paid-transport.js';
import { noteUsageIdentity, refundActionByKey, withUsage } from './learn-usage.js';
import { sha256Hex } from './learn-grade-jev.js';
import { narrationMicros } from './narration-voice.js';
import { TTS_TIMEOUT_MS, narrateBeat } from './whiteboard-tts.js';
import { base64 } from './whiteboard-render-client.js';
import { withSpendUsage } from './interact-model-adapters.js';
import { priceUsage } from './pricing-registry.js';
import { learnMedia } from './learn-storage.js';
import { PLAN_SCHEMA, WORDS_PER_SECOND, authorPrompt, planPrompt, repairPrompt, shortenPrompt } from '../../learn-render/manim/prompts.mjs';
import { AUTHOR_REASONING, GEMINI_URL, MAX_S, MIN_S, MODEL, REASONING, REPAIRABLE, beatSeconds, estimateSeconds, extractPython, geminiBody, parsePlan, targetLength, tooLong } from '../../learn-render/manim/plan.mjs';

export const manimEnabled = env => env.MANIM_ENABLED === 'true';
export const manimKilled = env => env.MANIM_EXECUTION_KILL === 'true';

const PLAN_TOKENS = 8192, AUTHOR_TOKENS = 32768;
const CALL_MS = 300_000, LEASE_SLACK_MS = 30_000, JOB_DEADLINE_MS = 20 * 60_000, RENDER_DEADLINE_MS = 10 * 60_000;
const POLL_MS = 5000, BUSY_MS = 30000, MIB = 1024 * 1024;
// authorCalls: the scene, once more after a storyline revision (which discards the scene written alongside the first narration), one repair.
const LIMITS = Object.freeze({ promptCodePoints: 2000, contextChars: 8000, planCalls: 2, authorCalls: 3 });
// shortcut: at most 4 narrator calls at once, the number the MVP1 harness ran together without a 429; raise it once a larger plan is measured.
const VOICES_AT_ONCE = 4;
const ARTIFACT_BYTES = { 'final.mp4': 50 * MIB, 'poster.png': 8 * MIB };

const FAILURE_PLAN = 'the video could not be planned', FAILURE_NARRATION = 'the narration could not be made', FAILURE_RENDER = 'the video could not be rendered';
const REASON = { queued: FAILURE_PLAN, planning: FAILURE_PLAN, revising: FAILURE_PLAN, narrating: FAILURE_NARRATION, authoring: FAILURE_RENDER, repairing: FAILURE_RENDER, rendering: FAILURE_RENDER };
// The card's progress bar (StageProgress steps Plan, Voice, Code, Render).
const STEP = { queued: 'plan', planning: 'plan', revising: 'plan', narrating: 'voice', authoring: 'code', repairing: 'code', rendering: 'render' };
// The calls in flight: a list; a job saved before voice and scene ran together holds its one call as an object.
const flying = job => [].concat(job.inFlight || []);
// While voice and scene run together the card shows Voice, then Code once every narration is in.
const stepOf = job => (job.stage === 'narrating' && flying(job).some(c => c.role === 'author') && !flying(job).some(c => c.role === 'narration') ? 'code' : STEP[job.stage] ?? null);
const problem = (code, message, reason, extra = {}) => Object.assign(new Error(message), { code, reason, ...extra });
const bytesHash = async bytes => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const fail = (message, status = 400, code = null) => Object.assign(new Error(message), { status, ...(code ? { code } : {}) });
const KEY = /^[A-Za-z0-9_-]{8,128}$/;
const TERMINAL = new Set(['ready', 'failed']);
const JOBS_KEPT = 50;
export const MANIM_REFUND = 'manim_failed_refund';
const jobKey = id => `job:${id}`;
const hex = () => crypto.randomUUID().replaceAll('-', '');
const clean = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const credits = micros => Math.ceil((micros || 0) / 10000);
const titleOf = job => job.title || clean(job.prompt, 60);
const seconds = ms => Math.round(ms || 0) / 1000;
const seg = value => encodeURIComponent(String(value));
export const manimAssetKey = (job, name) => `learn-manim/${seg(job.owner.org)}/${seg(job.app)}/${seg(job.board)}/${seg(job.artifactId)}/${name}`;
const audioName = i => `audio/b${String(i).padStart(2, '0')}.mp3`;

function moveTo(job, stage, now = Date.now()) {
  job.stageTime ??= {};
  job.stageTime[job.stage] = (job.stageTime[job.stage] || 0) + (now - (job.stageSince ?? now));
  job.stage = stage; job.stageSince = now;
}
// Wall seconds per stage, measured by the job (owner D8: time every stage).
const timingsOf = job => ({ ...Object.fromEntries(Object.entries(job.stageTime || {}).map(([k, v]) => [k, seconds(v)])), total: seconds(Date.now() - job.createdAt) });

export function publicManimJob(job) {
  return {
    id: job.id, version: 1, boardId: job.boardId, cardId: job.cardId, stage: job.stage, terminal: TERMINAL.has(job.stage), title: titleOf(job),
    step: stepOf(job), correcting: job.stage === 'repairing' || job.stage === 'revising', lengthLine: job.target?.line ?? null,
    failure: job.failure ? { code: job.failure.code, stage: job.failure.stage, message: `${titleOf(job)}: ${job.failure.reason}.` } : null, result: job.result,
    usage: { credits: credits(job.calls.reduce((t, c) => t + (c.costMicros || 0), 0)), unknown: job.calls.some(c => c.status === 'unknown') },
    createdAt: job.createdAt, updatedAt: job.updatedAt,
  };
}

function validPlan(plan) {
  const ok = plan && typeof plan.title === 'string' && ['light', 'dark'].includes(plan.theme) && Array.isArray(plan.beats) && plan.beats.length >= 2 && plan.beats.length <= 10
    && plan.beats.every(b => typeof b?.narration === 'string' && b.narration.trim() && b.narration.length <= 400 && typeof b?.visual === 'string');
  if (!ok) throw problem('plan_invalid', 'The plan does not have the expected shape.', FAILURE_PLAN);
  return { title: clean(plan.title, 120), theme: plan.theme, beats: plan.beats.map(b => ({ narration: clean(b.narration, 400), visual: String(b.visual).slice(0, 1200) })) };
}
// A beat lasts its narration plus the pad, or the length its scene was written for when that is longer (job.authored: estimated lengths).
const measuredBeats = job => job.plan.beats.map((b, i) => ({ seconds: Math.max(beatSeconds(job.audio[i].seconds), job.authored?.[i] ?? 0), caption: b.narration, audio_seconds: job.audio[i].seconds }));
const estimatedBeats = job => job.plan.beats.map(b => ({ seconds: estimateSeconds(b.narration), caption: b.narration }));
const SCENE = { maxTokens: AUTHOR_TOKENS, reasoning: AUTHOR_REASONING };

// A stopped renderer machine (Fly auto_stop) takes about 40 s to start, and a render posted while it starts fails into a 30 s retry: on
// 2026-12-08 a 60 s video waited 73 s before its render began. Any request starts the machine, so planning sends one short GET /health
// (no auth) and does not wait for the answer; the machine is up by the time the voice and scene are done. Never rejects.
export function wakeRenderer(env, fetch = globalThis.fetch) {
  const base = String(env.MANIM_RENDERER_URL || '').replace(/\/+$/, '');
  if (!base) return Promise.resolve();
  return fetch(`${base}/health`, { signal: AbortSignal.timeout(3000) }).then(r => { r.body?.cancel().catch(() => {}); }, () => {});
}

// One render step against the Manim renderer (MANIM_RENDERER_URL, Bearer MANIM_RENDERER_TOKEN). state: { renderId, resubmitted, deadline }.
// -> { state, waitMs } | { state, failed: { error, detail } } | { state, files, measured }; throws when the renderer cannot be used.
export async function manimRenderStep(env, state, body, { fetch = globalThis.fetch, now = Date.now() } = {}) {
  const base = String(env.MANIM_RENDERER_URL || '').replace(/\/+$/, ''), auth = { Authorization: `Bearer ${env.MANIM_RENDERER_TOKEN}` };
  if (!base || !env.MANIM_RENDERER_TOKEN) throw problem('renderer_not_configured', 'The Manim renderer is not configured here.', FAILURE_RENDER);
  if (state.deadline && now > state.deadline) throw problem('render_deadline', 'The render did not finish within its deadline.', FAILURE_RENDER);
  const get = path => fetch(`${base}${path}`, { headers: auth, signal: AbortSignal.timeout(30000) });
  const wait = (ms, extra = {}) => ({ state: { ...state, ...extra }, waitMs: ms });
  if (!state.renderId) {
    // A stopped Fly machine is started by the request itself (auto_stop), so the first POST may take a while.
    const posted = await fetch(`${base}/manim/render`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify(await body()), signal: AbortSignal.timeout(90000) }).catch(() => null);
    if (!posted || [429, 503].includes(posted.status)) return wait(BUSY_MS);
    const reply = await posted.json().catch(() => null);
    if (posted.status !== 202 || !/^[0-9a-f]{32}$/.test(reply?.render_id || '')) throw problem('render_refused', `The renderer refused the render (${posted.status} ${reply?.error ?? ''} ${(reply?.errors || []).join('; ')}).`, FAILURE_RENDER);
    return wait(POLL_MS, { renderId: reply.render_id, deadline: state.deadline ?? now + RENDER_DEADLINE_MS });
  }
  const polled = await get(`/manim/${state.renderId}`).catch(() => null);
  if (!polled || [429, 503].includes(polled.status)) return wait(BUSY_MS);
  if (polled.status === 404) {
    // The service forgot the render (a restart): one more POST, then the job fails.
    if (state.resubmitted) throw problem('render_lost', 'The renderer lost the render twice.', FAILURE_RENDER);
    return wait(0, { renderId: null, resubmitted: true });
  }
  const view = await polled.json().catch(() => null);
  if (view?.status === 'rendering') return wait(POLL_MS);
  if (view?.status !== 'ready') return { state, failed: { error: view?.error ?? 'render_failed', detail: String(view?.detail ?? '').slice(0, 4000) } };
  const files = {};
  for (const name of Object.keys(ARTIFACT_BYTES)) {
    const got = await get(`/manim/${state.renderId}/artifacts/${name}`);
    if (!got.ok) throw problem('artifact_missing', `The renderer did not return ${name} (${got.status}).`, FAILURE_RENDER);
    const bytes = new Uint8Array(await got.arrayBuffer());
    if (!bytes.length || bytes.length > ARTIFACT_BYTES[name]) throw problem('artifact_size', `${name} is ${bytes.length} bytes, outside its limit.`, FAILURE_RENDER);
    files[name] = bytes;
  }
  return { state, files, measured: { seconds: view.duration_seconds ?? null, bytes: files['final.mp4'].length, timings: view.timings ?? null } };
}

// One cue per beat, from its start to the end of its narration.
const stamp = s => { const ms = Math.round(s * 1000); return `${String(Math.floor(ms / 3600000)).padStart(2, '0')}:${String(Math.floor(ms / 60000) % 60).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`; };
export function manimCaptions(beats) {
  let at = 0;
  const cues = beats.map((b, i) => { const cue = `${i + 1}\n${stamp(at)} --> ${stamp(at + b.audio_seconds)}\n${b.caption}`; at += b.seconds; return cue; });
  return `WEBVTT\n\n${cues.join('\n\n')}\n`;
}

// The stages. Each runs one step on a copy of the job and returns { set, next?, waitMs? }, applied under the lock by advance.
// ctx: { env, gemini(role, messages, options) -> text, narrate(index, text) -> { bytes, seconds }, bucket, fetch }.
const stages = {
  async planning(job, ctx) {
    const [text] = await Promise.all([ctx.gemini('plan', planPrompt({ request: job.prompt, context: job.context, seconds: job.target.seconds, stated: job.target.stated }), { json: PLAN_SCHEMA, maxTokens: PLAN_TOKENS }), wakeRenderer(ctx.env, ctx.fetch)]);
    const plan = validPlan(parsePlan(text));
    return { set: { plan, title: plan.title }, next: 'narrating' };
  },
  async narrating(job, ctx) {
    // Caught before the voice step (owner 2026-12-08): words that, spoken at the planning rate, already run past the limit are shortened
    // first, so no voice or scene is paid for a plan the revision would discard. A job with voice already recorded goes on.
    const likely = job.plan.beats.reduce((t, b) => t + estimateSeconds(b.narration, WORDS_PER_SECOND), 0);
    if (!job.revised && !Object.keys(job.audio).length && tooLong(likely, job.target)) return { set: { spoken: likely }, next: 'revising' };
    const estimate = estimatedBeats(job);
    const write = !job.source && !tooLong(estimate.reduce((t, b) => t + b.seconds, 0), job.target);
    // Settled, never thrown early: a failure is raised only once nothing is in flight, so no paid call is left running or sent again.
    const scene = write ? ctx.gemini('author', authorPrompt({ plan: job.plan, beats: estimate }), SCENE).then(text => ({ text }), error => ({ error })) : null;
    const missing = job.plan.beats.map((_, i) => i).filter(i => !job.audio[i]), audio = { ...job.audio };
    let broken = null;
    for (let at = 0; at < missing.length && !broken; at += VOICES_AT_ONCE) {
      const group = await Promise.allSettled(missing.slice(at, at + VOICES_AT_ONCE).map(async i => {
        const { bytes, seconds: s } = await ctx.narrate(i, job.plan.beats[i].narration);
        const key = manimAssetKey(job, audioName(i));
        await ctx.bucket.put(key, bytes, { httpMetadata: { contentType: 'audio/mpeg' } });
        audio[i] = { key, seconds: s, bytes: bytes.length };
      }));
      broken = group.find(r => r.status === 'rejected')?.reason ?? null;
    }
    const written = scene && await scene;
    if (broken) throw broken;
    if (written?.error) throw written.error;
    const set = { audio, ...(written ? { source: extractPython(written.text), authored: estimate.map(b => b.seconds), render: null } : {}) };
    const spoken = job.plan.beats.reduce((t, _, i) => t + beatSeconds(audio[i].seconds), 0);
    if (tooLong(spoken, job.target) && !job.revised) return { set: { ...set, spoken }, next: 'revising' };
    const total = measuredBeats({ ...job, ...set }).reduce((t, b) => t + b.seconds, 0);
    if (total < MIN_S || total > MAX_S) throw problem('narration_length', `The narration lasts ${total.toFixed(2)} s; a Manim video is ${MIN_S} to ${MAX_S} s.`, FAILURE_NARRATION);
    return { set: { ...set, spoken }, next: set.source || job.source ? 'rendering' : 'authoring' };
  },
  async revising(job, ctx) {
    const text = await ctx.gemini('plan', shortenPrompt({ request: job.prompt, seconds: job.target.seconds, stated: job.target.stated, plan: job.plan, spoken: job.spoken }), { json: PLAN_SCHEMA, maxTokens: PLAN_TOKENS });
    const plan = validPlan(parsePlan(text));
    return { set: { plan, title: plan.title, audio: {}, revised: true, source: null, authored: null }, next: 'narrating' };
  },
  async authoring(job, ctx) {
    const source = extractPython(await ctx.gemini('author', authorPrompt({ plan: job.plan, beats: measuredBeats(job) }), SCENE));
    return { set: { source, authored: null, render: null }, next: 'rendering' };
  },
  async repairing(job, ctx) {
    const { error, detail } = job.renderFailure;
    const source = extractPython(await ctx.gemini('author', repairPrompt({ plan: job.plan, beats: measuredBeats(job), source: job.source, error, detail }), SCENE));
    return { set: { source, render: null, repaired: true }, next: 'rendering' };
  },
  async rendering(job, ctx) {
    const beats = measuredBeats(job);
    const body = async () => {
      const audio = [];
      for (const [i] of beats.entries()) {
        const object = await ctx.bucket.get(job.audio[i].key);
        if (!object) throw problem('audio_missing', `audio ${i} is missing`, FAILURE_RENDER);
        audio.push(base64(new Uint8Array(await object.arrayBuffer())));
      }
      return { job_id: `${job.id}-${job.attempt}${job.repaired ? '-r' : ''}`, source: job.source, theme: job.plan.theme, beats: beats.map((b, i) => ({ seconds: b.seconds, caption: b.caption, mp3_b64: audio[i] })) };
    };
    const started = Date.now(), step = await manimRenderStep(ctx.env, job.render || {}, body, { fetch: ctx.fetch });
    if (step.failed) {
      if (REPAIRABLE.has(step.failed.error) && !job.repaired) return { set: { render: null, renderFailure: step.failed, renderFailures: [...(job.renderFailures || []), step.failed] }, next: 'repairing' };
      throw problem('render_failed', `The render ended failed (${step.failed.error}: ${step.failed.detail.slice(0, 600)}).`, FAILURE_RENDER);
    }
    if (!step.files) return { set: { render: step.state }, waitMs: step.waitMs };
    const keys = {};
    for (const [name, bytes] of Object.entries(step.files)) { keys[name] = manimAssetKey(job, name); await ctx.bucket.put(keys[name], bytes, { httpMetadata: { contentType: name.endsWith('.mp4') ? 'video/mp4' : 'image/png' } }); }
    return { set: { render: step.state, pulled: { keys, measured: step.measured, sha256: await bytesHash(step.files['final.mp4']), pullMs: Date.now() - started } }, next: 'ready' };
  },
};
export const manimPipeline = Object.freeze(stages);

function validateCreate(p) {
  if (!KEY.test(p.requestId || '') || typeof p.cardId !== 'string' || !KEY.test(p.cardId)) throw fail('Invalid Manim request.', 400, 'invalid_request');
  if (typeof p.prompt !== 'string' || !p.prompt.trim()) throw fail('Say what the video should explain.', 400, 'prompt_required');
  if ([...p.prompt].length > LIMITS.promptCodePoints) throw fail('Invalid Manim request.', 413, 'prompt_too_long');
  if (p.threadId != null && (typeof p.threadId !== 'string' || !p.threadId || p.threadId.length > 64)) throw fail('Invalid Manim request.', 400, 'invalid_request');
  if (p.context != null && typeof p.context !== 'string') throw fail('Invalid Manim request.', 400, 'invalid_request');
}

export class ManimJobs {
  constructor(state, env, pipeline = manimPipeline, { fetch = null } = {}) {
    this.state = state; this.env = env; this.pipeline = pipeline; this.active = new Set(); this.fetchImpl = fetch;
  }
  async locked(fn) {
    const out = await this.state.blockConcurrencyWhile(async () => { try { return { value: await fn() }; } catch (error) { return { error }; } });
    if (out.error) throw out.error;
    return out.value;
  }
  get(id) { return this.state.storage.get(jobKey(id)); }
  async save(job) { job.updatedAt = Date.now(); await this.state.storage.put(jobKey(job.id), job); }
  async wake(delay = 50) { const at = Date.now() + delay, current = await this.state.storage.getAlarm?.(); if (!current || current > at) await this.state.storage.setAlarm(at); }
  async jobs() { return [...(await this.state.storage.list({ prefix: 'job:' })).values()]; }
  outbound(...args) { return (this.fetchImpl || globalThis.fetch)(...args); }

  async fetch(req) {
    try {
      const input = await req.json();
      return await this.locked(() => this.action(input));
    } catch (error) {
      if (error.refusal) return json(refusalBody(error.refusal), error.status || 429);
      return json({ error: error.status ? error.message : 'Not available', ...(error.code ? { code: error.code } : {}) }, error.status || 503);
    }
  }

  async action({ action, id, payload = {}, board, user }) {
    if (action === 'create') return this.create(payload, board, user);
    if (action === 'result') return this.readResult(id, board, user);
    const job = id && await this.get(id);
    if (!job || job.owner.email !== user.email || job.boardId !== board.id) throw fail('Not available', 404);
    if (action === 'get') return json({ job: publicManimJob(job) });
    throw fail('Not found', 404);
  }

  // A finished video of a card on this canvas, for its owner only (whiteboard-assets.js assetsRoute reads it by artifact id).
  async readResult(artifactId, board, user) {
    const saved = typeof artifactId === 'string' && await this.state.storage.get(`result:${artifactId}`);
    if (!saved || saved.owner?.email !== user.email || saved.boardId !== board.id) throw fail('Not available', 404);
    return json({ result: saved.result, cardId: saved.cardId, title: saved.title });
  }

  async create(payload, board, user) {
    validateCreate(payload);
    if (manimKilled(this.env)) throw fail('AI is paused.', 503, 'manim_killed');
    const fingerprint = await sha256Hex(JSON.stringify([payload.cardId, payload.prompt, payload.context ?? null]));
    const fence = await this.state.storage.get(`request:${payload.requestId}`);
    if (fence) {
      if (fence.fingerprint !== fingerprint) throw fail('Invalid Manim request.', 409, 'invalid_request');
      return json({ job: publicManimJob(await this.get(fence.id)) });
    }
    const jobs = await this.jobs();
    if (jobs.some(j => j.cardId === payload.cardId && !TERMINAL.has(j.stage))) throw fail('This card already has a video in progress.', 409, 'card_busy');
    // One video at a time per canvas (the renderer renders one at a time).
    if (jobs.some(j => !TERMINAL.has(j.stage) && Date.now() < j.deadline)) throw fail('Another video is being made on this canvas.', 409, 'canvas_busy');
    const now = Date.now(), prompt = payload.prompt.trim();
    const job = {
      id: `mj_${hex()}`, version: 1, boardId: board.id, app: board.app, board: board.board, owner: { org: user.org, email: user.email, userId: user.userId || null },
      cardId: payload.cardId, requestId: payload.requestId, prompt, threadId: payload.threadId ?? null, target: targetLength(prompt),
      context: typeof payload.context === 'string' && payload.context.trim() ? payload.context.trim().slice(0, LIMITS.contextChars) : null,
      stage: 'queued', attempt: 1, failure: null, inFlight: null, title: null, plan: null, audio: {}, spoken: null, revised: false, source: null, repaired: false,
      render: null, renderFailure: null, renderFailures: [], pulled: null, result: null, counts: { plan: 0, author: 0, narration: 0 }, calls: [], errors: [],
      actionKey: `mg${hex()}`, artifactId: `ma_${hex()}`, resumeAt: 0, stageTime: {}, stageSince: now, swept: false, createdAt: now, updatedAt: now, deadline: now + JOB_DEADLINE_MS,
    };
    for (const j of jobs.filter(x => TERMINAL.has(x.stage)).sort((a, b) => b.updatedAt - a.updatedAt).slice(JOBS_KEPT - 1)) {
      await this.state.storage.delete?.(jobKey(j.id)); await this.state.storage.delete?.(`request:${j.requestId}`);
    }
    await this.state.storage.put({ [jobKey(job.id)]: job, [`request:${payload.requestId}`]: { id: job.id, fingerprint } });
    await this.wake();
    return json({ job: publicManimJob(job) }, 202);
  }

  usageEnv(job) {
    const scoped = withUsage(this.env, { feature: 'artifact', req: new Request('https://manim/job', { headers: { 'x-rh-action-key': job.actionKey } }) });
    noteUsageIdentity(scoped, job.owner);
    return scoped;
  }
  async finishUsage(job, status) {
    const db = this.env.LEARN_DB, user = job.owner.userId || job.owner.email;
    if (!db) return;
    try { await db.prepare("UPDATE usage_actions SET status = ?, result = ?, ended_at = ? WHERE user_id = ? AND client_key = ? AND status = 'running'")
      .bind(status, status === 'completed' ? 'full' : 'none', Math.floor(Date.now() / 1000), user, job.actionKey).run(); } catch { /* best effort, as finishAction */ }
  }
  async refund(job) {
    const db = this.env.LEARN_DB;
    if (!db) return;
    try { await refundActionByKey(db, job.owner.userId || job.owner.email, job.actionKey, `${MANIM_REFUND}:${job.attempt}`); } catch (error) { console.warn('manim refund not made:', error?.message); }
  }

  // The lease rule of whiteboard-job.js paidCall: under the lock the job is still this stage and attempt with nothing else in flight in the
  // same slot (the scene, or one beat's narration); the intent and its lease are stored before anything is sent; the result is applied only
  // while this call is still the running one.
  async leased(job, role, record, until, run) {
    const slot = role === 'narration' ? `narration:${record.beat}` : role;
    const key = await this.locked(async () => {
      const current = await this.get(job.id);
      if (!current || current.attempt !== job.attempt || current.stage !== job.stage || flying(current).some(c => (c.slot ?? c.role) === slot)) return null;
      const limit = { plan: LIMITS.planCalls, author: LIMITS.authorCalls }[role];
      if (limit && (current.counts[role] || 0) + 1 > limit) throw problem('count_limit', `The ${role} call ceiling is reached.`, REASON[current.stage]);
      current.counts[role] = (current.counts[role] || 0) + 1;
      const callKey = `${current.id}-${role}-${current.calls.length + 1}`, now = Date.now();
      current.inFlight = [...flying(current), { key: callKey, slot, role, at: now, until: now + until + LEASE_SLACK_MS }];
      current.calls.push({ key: callKey, role, stage: current.stage, attempt: current.attempt, status: 'running', costMicros: null, startedAt: now, endedAt: null, ...record });
      await this.save(current);
      return callKey;
    });
    if (!key) throw Object.assign(fail('This video job changed while it was working.', 409), { abandoned: true });
    this.active.add(key);
    let out, error;
    try { out = await run(); } catch (e) { error = e; } finally { this.active.delete(key); }
    const kept = await this.locked(async () => {
      const current = await this.get(job.id), call = current?.calls.find(c => c.key === key);
      if (!call || call.status !== 'running') return false; // reconciled meanwhile: the lease is gone, nothing is applied
      Object.assign(call, { status: error ? (error.code === 'spend_refused' ? 'refused' : error.code === 'reconciling' ? 'unknown' : 'failed') : 'settled', error: error?.code ?? null,
        costMicros: error?.code === 'spend_refused' ? 0 : out?.costMicros ?? error?.costMicros ?? null, ...(out?.record || {}), endedAt: Date.now(), seconds: seconds(Date.now() - call.startedAt) });
      const rest = flying(current).filter(c => c.key !== key);
      current.inFlight = rest.length ? rest : null;
      await this.save(current);
      return true;
    });
    if (!kept) throw Object.assign(fail('This video job changed while it was working.', 409), { abandoned: true });
    if (error) throw error;
    return out.value;
  }

  // One Gemini call (gemini-4-hydrogen; high reasoning, the scene medium), bounded and admitted by spendTransport (price registry row google),
  // settled from its usage.
  gemini(job, role, messages, options) {
    return this.leased(job, role, { model: MODEL, reasoning: options.reasoning ?? REASONING }, CALL_MS, async () => {
      if (!this.env.GEMINI_API_KEY) throw problem('model_not_configured', 'GEMINI_API_KEY is not set.', REASON[job.stage]);
      const body = geminiBody(messages, options);
      const response = await spendTransport(this.usageEnv(job), body, MODEL, null, async () => {
        const answer = await this.outbound(GEMINI_URL, { method: 'POST', headers: { Authorization: `Bearer ${this.env.GEMINI_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(CALL_MS) });
        if (!answer.ok) return answer;
        return Response.json(withSpendUsage(await answer.json().catch(() => null)));
      }, { userId: job.owner.userId || job.owner.email, category: 'motion', provider: 'google', kind: 'generation' });
      // Our own admission refusals (refusalBody: spend_limited, allowance_limited) and the paid transport's say nothing was sent.
      const refusal = isPaidSpendReply(response) || (!response.ok && ['spend_limited', 'allowance_limited', 'spend_refused'].includes((await response.clone().json().catch(() => null))?.code));
      if (refusal) throw problem('spend_refused', 'The model call was not admitted.', REASON[job.stage]);
      if (!response.ok) throw problem('model_failed', `Gemini answered ${response.status}: ${(await response.text().catch(() => '')).slice(0, 300)}`, REASON[job.stage]);
      const result = await response.json();
      const u = result?.usage, priced = u ? priceUsage({ provider: 'google', model: MODEL, quantities: { input: u.input_tokens, output: u.output_tokens } }) : null;
      const text = result?.choices?.[0]?.message?.content;
      const record = { inputTokens: u?.input_tokens ?? null, outputTokens: u?.output_tokens ?? null, served: result?.model ?? null };
      if (typeof text !== 'string' || !text.trim()) throw Object.assign(problem('model_empty', 'The model returned no text.', REASON[job.stage]), { costMicros: priced?.micros ?? null });
      return { value: text, costMicros: priced?.micros ?? null, record };
    });
  }

  narrate(job, index, text) {
    return this.leased(job, 'narration', { beat: index, chars: text.length }, 2 * TTS_TIMEOUT_MS, async () => {
      try {
        const out = await narrateBeat(this.usageEnv(job), text, { fetch: (...a) => this.outbound(...a) });
        return { value: out, costMicros: narrationMicros(text.length), record: { attempts: out.attempts } };
      } catch (error) { throw Object.assign(error, { reason: FAILURE_NARRATION }); }
    });
  }

  async alarm() {
    let busy = false;
    const now = Date.now();
    for (const job of await this.jobs()) {
      if (job.stage === 'failed' && !job.swept && now - (job.endedAt ?? job.updatedAt) >= 24 * 3600_000) { await this.sweep(job); continue; }
      if (TERMINAL.has(job.stage)) continue;
      if (job.inFlight) {
        busy = true;
        const live = current => flying(current).some(c => this.active.has(c.key) || Date.now() < c.until);
        if (live(job)) continue;
        await this.locked(async () => { const current = await this.get(job.id); if (current?.inFlight && !live(current)) await this.reconcile(current); });
        continue;
      }
      if (manimKilled(this.env)) continue; // the kill switch: nothing new is dispatched
      busy = true;
      if (now > job.deadline) { await this.failed(job, problem('job_deadline', 'The job reached its deadline.', REASON[job.stage])); continue; }
      if (job.resumeAt > now) continue;
      if (job.stage === 'queued') { await this.locked(async () => { const current = await this.get(job.id); if (current?.stage === 'queued') { moveTo(current, 'planning'); await this.save(current); } }); continue; }
      try { await this.advance(job, this.pipeline[job.stage]); } catch (error) { await this.failed(job, error); }
    }
    if (busy) return this.wake(1000);
    const due = (await this.jobs()).filter(j => j.stage === 'failed' && !j.swept).map(j => (j.endedAt ?? j.updatedAt) + 24 * 3600_000);
    if (due.length) await this.state.storage.setAlarm(Math.max(Date.now() + 1000, Math.min(...due)));
  }
  async sweep(job) {
    const bucket = learnMedia(this.env);
    // A failed job's checkpoints and partial pulls, deleted once it has been over for 24 h (no result points at them).
    if (bucket) {
      try {
        let cursor;
        do {
          const page = await bucket.list({ prefix: manimAssetKey(job, ''), ...(cursor ? { cursor } : {}) });
          if (page.objects.length) await bucket.delete(page.objects.map(o => o.key));
          cursor = page.truncated ? page.cursor : null;
        } while (cursor);
      } catch (error) { console.warn('manim sweep not made:', error?.message); return; }
    }
    await this.locked(async () => { const current = await this.get(job.id); if (current) { current.swept = true; await this.save(current); } });
  }
  async reconcile(job) {
    for (const lost of flying(job)) {
      const call = job.calls.find(c => c.key === lost.key);
      if (call) Object.assign(call, { status: 'unknown', endedAt: Date.now() });
    }
    job.inFlight = null;
    await this.end(job, { code: 'call_interrupted', stage: job.stage, reason: REASON[job.stage] ?? FAILURE_PLAN });
  }
  async advance(job, work) {
    const stage = job.stage, attempt = job.attempt;
    const ctx = { env: this.env, bucket: learnMedia(this.env), fetch: (...a) => this.outbound(...a),
      gemini: (role, messages, options) => this.gemini(job, role, messages, options), narrate: (index, text) => this.narrate(job, index, text) };
    const out = await work(structuredClone(job), ctx);
    await this.locked(async () => {
      const current = await this.get(job.id);
      if (!current || current.attempt !== attempt || current.stage !== stage) return; // a late result never overwrites what happened meanwhile
      Object.assign(current, out.set || {});
      current.resumeAt = out.waitMs ? Date.now() + out.waitMs : 0;
      if (out.next === 'ready') return this.accept(current);
      if (out.next) moveTo(current, out.next);
      await this.save(current);
    });
  }
  // The finished video: captions written beside the pulled MP4 and poster, the result recorded, the timings line. Charged (no refund) from here.
  async accept(job) {
    const bucket = learnMedia(this.env);
    moveTo(job, 'ready');
    const beats = measuredBeats(job), keys = { mp4: job.pulled.keys['final.mp4'], poster: job.pulled.keys['poster.png'], captions: manimAssetKey(job, 'captions.vtt') };
    await bucket.put(keys.captions, manimCaptions(beats), { httpMetadata: { contentType: 'text/vtt' } });
    const timings = timingsOf(job);
    const result = { schema: 'manim-result/1', artifactId: job.artifactId, revision: 1, keys, theme: job.plan.theme,
      measured: { seconds: job.pulled.measured.seconds, bytes: job.pulled.measured.bytes, width: 1920, height: 1080 }, timings, renderTimings: job.pulled.measured.timings, sha256: job.pulled.sha256 };
    await this.state.storage.put(`result:${job.artifactId}`, { result, owner: { org: job.owner.org, email: job.owner.email }, boardId: job.boardId, cardId: job.cardId, title: titleOf(job) });
    job.result = result;
    await this.save(job); await this.finishUsage(job, 'completed');
    console.log(`manim job ${job.id} ready: ${JSON.stringify(timings)}`);
  }
  async end(job, failure) {
    Object.assign(job, { failure, endedAt: Date.now() });
    moveTo(job, 'failed');
    await this.save(job); await this.finishUsage(job, 'failed');
    logJobFailure('manim', job, { windowMs: JOB_DEADLINE_MS, stage: failure.stage, stopReason: failure.code, interrupted: failure.code === 'call_interrupted' });
    await this.refund(job);
  }
  async failed(job, error) {
    await this.locked(async () => {
      const current = await this.get(job.id);
      if (!current || TERMINAL.has(current.stage) || current.inFlight || error.abandoned) return;
      current.errors.push({ stage: current.stage, code: error.code || error.name || 'error', message: String(error.message || '').slice(0, 1500) }); // diagnostics only
      await this.end(current, { code: error.code || 'error', stage: current.stage, reason: error.reason ?? REASON[current.stage] ?? FAILURE_PLAN });
    });
  }
}

