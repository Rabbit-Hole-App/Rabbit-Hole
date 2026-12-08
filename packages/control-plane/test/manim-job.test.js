// /motion Manim style job (manim-job.js): typed request to a ready video through the real job object, ledger and stages, on stubbed providers:
// Gemini (plan and scene), the narrator (a real recorded MP3) and the Manim renderer. An in-memory R2. No real call.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ManimJobs, manimCaptions, publicManimJob, wakeRenderer } from '../src/manim-job.js';
import { manimRoute } from '../src/manim-routes.js';
import { BOARD, OWNER, d1, durable } from './explain-fixture.js';

const MP3 = new Uint8Array(readFileSync(new URL('./fixtures/whiteboard/audio/narration-0.mp3', import.meta.url))); // 3.788 s
const LONG = new Uint8Array([...MP3, ...MP3, ...MP3, ...MP3, ...MP3]); // 18.94 s
const PLAN = { title: 'Why light bends', theme: 'dark', beats: [0, 1, 2, 3].map(i => ({ narration: `Sentence ${i} about light.`, visual: `Picture ${i}.` })) };
const SCENE = '```python\nfrom rh_kit import *\n\nclass RHMotion(RHScene):\n    def construct(self):\n        pass\n```';

function bucket() {
  const data = new Map();
  const object = key => { const v = data.get(key); return v ? { key, size: v.length, arrayBuffer: async () => v.buffer.slice(v.byteOffset, v.byteOffset + v.length) } : null; };
  return { data, put: async (key, value) => { data.set(key, typeof value === 'string' ? new TextEncoder().encode(value) : new Uint8Array(value)); }, get: async key => object(key),
    list: async ({ prefix }) => ({ objects: [...data.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key })), truncated: false }), delete: async keys => { for (const k of [].concat(keys)) data.delete(k); } };
}

// render(n, request) -> the status the n-th render ends with ({ status, error?, detail? }); voice(n) -> MP3 bytes.
function providers(t, { plans = [PLAN], voice = () => MP3, render = () => ({ status: 'ready' }) } = {}) {
  const calls = { gemini: [], voice: [], render: [] }, original = globalThis.fetch, ends = [];
  t.after(() => { globalThis.fetch = original; });
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url);
    if (u.host === 'generativelanguage.googleapis.com') {
      const body = JSON.parse(init.body), plan = !!body.response_format;
      calls.gemini.push({ plan, body });
      const content = plan ? JSON.stringify(plans[Math.min(calls.gemini.filter(c => c.plan).length - 1, plans.length - 1)]) : SCENE;
      return Response.json({ model: body.model, choices: [{ message: { content } }], usage: { prompt_tokens: 1000, completion_tokens: 2000, total_tokens: 9000 } });
    }
    if (u.host === 'api.elevenlabs.io') { calls.voice.push(JSON.parse(init.body)); return new Response(voice(calls.voice.length)); }
    if (u.host === 'renderer.test') {
      const r = { method: init.method || 'GET', path: u.pathname, body: init.body ? JSON.parse(init.body) : null, auth: init.headers?.Authorization };
      calls.render.push(r);
      if (r.method === 'POST') { const n = calls.render.filter(x => x.method === 'POST').length, id = String(n).repeat(32); ends[n] = render(n, r.body); return Response.json({ render_id: id, poll: `/manim/${id}` }, { status: 202 }); }
      const m = r.path.match(/^\/manim\/(\d)\1{31}(\/artifacts\/.+)?$/);
      if (m && !m[2]) { const end = ends[Number(m[1])]; return Response.json({ ...end, ...(end.status === 'ready' ? { duration_seconds: 16.4, timings: { manim_render: 12 } } : {}) }); }
      return new Response(new Uint8Array([0, 0, 0, 24, 102]));
    }
    throw new Error(`unexpected fetch ${url}`);
  };
  return calls;
}

function stack(t, options = {}) {
  const { LEARN_DB } = d1(t), media = bucket();
  const env = { SMALL_ENV: 'dev', USAGE_PLATFORM_DAY_USD: '10', AI_MONTHLY_ALLOWANCE_USD: '50', LEARN_DB, LEARN_MEDIA: media, MANIM_ENABLED: 'true',
    GEMINI_API_KEY: 'g-key', ELEVENLABS_API_KEY: 'el-key', MANIM_RENDERER_URL: 'https://renderer.test', MANIM_RENDERER_TOKEN: 'renderer-token', ...options.env };
  const state = durable(), actor = new ManimJobs(state, env), calls = providers(t, options);
  const send = async (action, payload = {}, id = null) => {
    const response = await actor.fetch(new Request('https://manim/action', { method: 'POST', body: JSON.stringify({ action, id, payload, board: BOARD, user: OWNER }) }));
    return { status: response.status, body: await response.json() };
  };
  const stored = id => state.data.get(`job:${id}`);
  const steps = [];
  const run = async id => {
    for (let i = 0; i < 200; i++) {
      await actor.alarm();
      const j = stored(id);
      steps.push(j.stage);
      if (j.resumeAt) state.data.set(`job:${id}`, { ...j, resumeAt: 0 }); // a renderer wait passes without the wall clock
      if (['ready', 'failed'].includes(j.stage) && !j.inFlight) return j;
    }
    return stored(id);
  };
  const make = async (prompt = 'create a video of how light bends') => {
    const created = await send('create', { requestId: 'req-00000001', cardId: 'card-0001', prompt });
    assert.equal(created.status, 202, JSON.stringify(created.body));
    return { created, done: await run(created.body.job.id) };
  };
  return { env, media, state, actor, calls, send, stored, run, make, steps };
}

test('a typed request makes a ready video: plan, the narration and the scene together, one render, captions and timings', async t => {
  const s = stack(t);
  const { created, done } = await s.make();
  assert.equal(created.body.job.step, 'plan');
  assert.equal(done.stage, 'ready', JSON.stringify(done.errors ?? done.failure));
  assert.deepEqual(s.calls.gemini.map(c => c.plan), [true, false], 'one plan call, one scene call');
  assert.ok(s.calls.gemini.every(c => c.body.model === 'gemini-4-hydrogen' && c.body.max_tokens > 0));
  // Owner 2026-12-03: the plan at high reasoning, the scene at medium.
  assert.deepEqual(s.calls.gemini.map(c => c.body.reasoning_effort), ['high', 'medium']);
  assert.deepEqual(done.calls.filter(c => c.role !== 'narration').map(c => c.reasoning), ['high', 'medium'], 'each call records its reasoning');
  assert.equal(s.calls.voice.length, 4);
  // 2026-12-08: planning wakes a stopped renderer machine (one GET /health, no auth), so it has started by the time the render is posted.
  assert.deepEqual(s.calls.render.slice(0, 2).map(r => `${r.method} ${r.path} ${r.auth ?? 'no auth'}`), ['GET /health no auth', 'POST /manim/render Bearer renderer-token']);
  const posts = s.calls.render.filter(r => r.method === 'POST');
  assert.equal(posts.length, 1);
  assert.equal(posts[0].path, '/manim/render');
  assert.equal(posts[0].auth, 'Bearer renderer-token');
  assert.equal(posts[0].body.theme, 'dark');
  assert.equal(posts[0].body.beats.length, 4);
  assert.ok(posts[0].body.beats.every(b => Math.abs(b.seconds - 4.1) < 1e-9 && b.mp3_b64.length > 100), 'each beat is its narration plus the pad, in whole frames');
  assert.match(posts[0].body.source, /^from rh_kit import \*/);
  const { job } = (await s.send('get', {}, done.id)).body;
  assert.equal(job.title, 'Why light bends');
  assert.equal(job.terminal, true);
  assert.equal(job.result.measured.seconds, 16.4);
  assert.ok(job.usage.credits > 0, 'the calls are charged');
  assert.ok(['planning', 'narrating', 'rendering'].every(st => done.stageTime[st] >= 0));
  assert.equal(done.stageTime.authoring, undefined, 'the scene was written while the narration was recorded: no authoring stage');
  // The scene was written for lengths estimated from the words (4 words at 4 a second, plus the pad: 1.3 s); the render gives each beat
  // the longer of that and its measured narration (3.788 s + pad).
  assert.match(JSON.stringify(s.calls.gemini[1].body.messages.at(-1)), /beat 0: 1\.30 s/);
  assert.deepEqual(done.authored, [1.3, 1.3, 1.3, 1.3]);
  for (const name of ['final.mp4', 'poster.png', 'captions.vtt']) assert.ok(s.media.data.has(job.result.keys[{ 'final.mp4': 'mp4', 'poster.png': 'poster', 'captions.vtt': 'captions' }[name]]), name);
  assert.match(new TextDecoder().decode(s.media.data.get(job.result.keys.captions)), /^WEBVTT\n\n1\n00:00:00\.000 --> 00:00:03\.788\nSentence 0 about light\./);
});

test('a render the scene broke gets one Author repair and a second render; an unrepairable one fails, refunded', async t => {
  const s = stack(t, { render: n => (n === 1 ? { status: 'failed', error: 'scene_error', detail: 'NameError: foo' } : { status: 'ready' }) });
  const { done } = await s.make();
  assert.equal(done.stage, 'ready', JSON.stringify(done.errors ?? done.failure));
  assert.deepEqual(s.calls.gemini.map(c => c.plan), [true, false, false]);
  assert.match(JSON.stringify(s.calls.gemini[2].body.messages.at(-1)), /scene_error/);
  assert.ok(s.steps.includes('repairing'));
  assert.equal(s.calls.render.filter(r => r.method === 'POST').length, 2);

  const u = stack(t, { render: () => ({ status: 'failed', error: 'sandbox_breach', detail: 'x' }) });
  const failed = (await u.make()).done;
  assert.equal(failed.stage, 'failed');
  assert.equal(failed.failure.reason, 'the video could not be rendered');
  assert.equal(u.calls.gemini.length, 2, 'no repair for a failure the scene did not cause');
  assert.match((await u.send('get', {}, failed.id)).body.job.failure.message, /^Why light bends: the video could not be rendered\.$/);
});

test('a narration far over its target is rewritten once and narrated again', async t => {
  const s = stack(t, { plans: [PLAN, { ...PLAN, title: 'Light bends (short)' }], voice: n => (n <= 4 ? LONG : MP3) });
  const { done } = await s.make();
  assert.equal(done.stage, 'ready', JSON.stringify(done.errors ?? done.failure));
  assert.deepEqual(s.calls.gemini.map(c => c.plan), [true, false, true, false], 'plan with its scene, one revision (the scene discarded), the scene again');
  assert.match(JSON.stringify(s.calls.gemini[3].body.messages.at(-1)), /Light bends \(short\)/, 'the second scene is for the revised plan');
  assert.equal(s.calls.voice.length, 8);
  assert.equal(done.title, 'Light bends (short)');
  assert.equal(done.revised, true);
});

test('voice and scene together: a beat spoken faster than estimated keeps the scene length; a plan already too long is voiced before its scene', async t => {
  const wordy = { ...PLAN, beats: PLAN.beats.map((b, i) => ({ ...b, narration: `${'word '.repeat(29)}end ${i}.` })) }; // 31 words: 7.75 s + pad, 242 frames (8.067 s) estimated
  const s = stack(t, { plans: [wordy] });
  const { done } = await s.make('create a video of how light bends, about 32 seconds');
  assert.equal(done.stage, 'ready', JSON.stringify(done.errors ?? done.failure));
  const posted = s.calls.render.find(r => r.method === 'POST').body.beats;
  assert.ok(posted.every(b => Math.abs(b.seconds - 242 / 30) < 1e-9), 'the beat keeps the length its scene was written for, longer than its 3.79 s narration');
  assert.match(new TextDecoder().decode(s.media.data.get(done.result.keys.captions)), /00:00:00\.000 --> 00:00:03\.788[\s\S]*00:00:08\.067 --> 00:00:11\.85\d/, 'each caption ends with its narration');

  // No length asked: 4 beats of 31 words run past 30.5 s, so the plan is revised before any voice (owner 2026-12-08); its revision is as
  // long, so the narration is recorded first and the scene written after it, for the measured length.
  const u = stack(t, { plans: [wordy] });
  const late = (await u.make()).done;
  assert.equal(late.stage, 'ready', JSON.stringify(late.errors ?? late.failure));
  assert.deepEqual(u.calls.gemini.map(c => c.plan), [true, true, false], 'plan, its revision before any voice, then the scene');
  assert.equal(u.calls.voice.length, 4, 'only the revised plan is voiced');
  assert.ok(u.steps.includes('authoring'));
  assert.equal(late.authored, null);
  assert.match(JSON.stringify(u.calls.gemini[2].body.messages.at(-1)), /beat 0: 4\.10 s/, 'the scene is written for the measured length');
});

test('a plan too long for its length is shortened before any voice or scene is paid for (owner 2026-12-08)', async t => {
  // 10 beats of 23 words at 3.4 words a second: 7.07 s each with the pause (212 frames), 70.7 s, past the 60 s limit.
  const long = { ...PLAN, beats: Array.from({ length: 10 }, (_, i) => ({ narration: `${'word '.repeat(21)}end ${i}.`, visual: 'x' })) };
  const s = stack(t, { plans: [long, { ...PLAN, title: 'Light bends (short)' }] });
  const { done } = await s.make('create a video of how light bends, about 60 seconds');
  assert.equal(done.stage, 'ready', JSON.stringify(done.errors ?? done.failure));
  assert.deepEqual(s.calls.gemini.map(c => c.plan), [true, true, false], 'plan, revision, then one scene: none discarded');
  assert.equal(s.calls.voice.length, 4, 'only the revised plan is voiced');
  assert.ok(s.steps.indexOf('revising') < s.steps.indexOf('rendering'));
  assert.equal(done.title, 'Light bends (short)');
  assert.equal(done.revised, true);
  assert.match(JSON.stringify(s.calls.gemini[0].body.messages), /about 179 words/, 'a 60 s ask asks for words a slow narrator speaks under 60 s');
  assert.match(JSON.stringify(s.calls.gemini[1].body.messages.at(-1)), /lasts about 70\.7 seconds; it must fit in about 60 seconds \(179 words at most\)/);
});

test('the card shows Voice while narration runs, Code once only the scene is left; at most 4 narrations at once; a lost call fails the job', async t => {
  const job = (inFlight, stage = 'narrating') => publicManimJob({ id: 'j', stage, inFlight, calls: [], createdAt: 0, updatedAt: 0, title: 'x' }).step;
  assert.equal(job([{ role: 'author' }, { role: 'narration' }]), 'voice');
  assert.equal(job([{ role: 'author' }]), 'code');
  assert.equal(job(null), 'voice');
  assert.equal(job({ role: 'narration' }), 'voice', 'a job saved with one call object');

  const ten = { ...PLAN, beats: Array.from({ length: 6 }, (_, i) => ({ narration: `Sentence ${i}.`, visual: 'x' })) };
  const s = stack(t, { plans: [ten] });
  let open = 0, most = 0;
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (!String(url).includes('elevenlabs')) return original(url, init);
    open++; most = Math.max(most, open);
    await new Promise(r => setTimeout(r, 5));
    open--; return original(url, init);
  };
  const { done } = await s.make();
  assert.equal(done.stage, 'ready', JSON.stringify(done.errors ?? done.failure));
  assert.equal(s.calls.voice.length, 6);
  assert.equal(most, 4);

  // The object restarted while voice and scene were in flight: once both leases expire, both calls are unknown and the job fails, refunded.
  const r = stack(t);
  const created = await r.send('create', { requestId: 'req-00000002', cardId: 'card-0002', prompt: 'light' });
  const id = created.body.job.id, stored = r.stored(id), past = Date.now() - 1;
  r.state.data.set(`job:${id}`, { ...stored, stage: 'narrating', plan: PLAN, inFlight: [{ key: `${id}-author-1`, slot: 'author', role: 'author', at: 0, until: past }, { key: `${id}-narration-2`, slot: 'narration:0', role: 'narration', at: 0, until: past }],
    calls: [{ key: `${id}-author-1`, role: 'author', status: 'running' }, { key: `${id}-narration-2`, role: 'narration', status: 'running' }] });
  const lost = await r.run(id);
  assert.equal(lost.stage, 'failed');
  assert.equal(lost.failure.code, 'call_interrupted');
  assert.deepEqual(lost.calls.map(c => c.status), ['unknown', 'unknown']);
  assert.equal(lost.inFlight, null);
  assert.equal(r.calls.gemini.length + r.calls.voice.length, 0, 'nothing is sent again');
});

// Owner 2026-12-03: /motion from a selected card (Chat or Ctrl+K) makes the video directly; the card's words are the material it explains.
test('the selected material goes to the plan, bounded; a context that is not text is refused', async t => {
  const s = stack(t);
  const created = await s.send('create', { requestId: 'req-00000002', cardId: 'card-0002', prompt: 'make this into a video', context: `softmax turns scores into probabilities ${'x'.repeat(9000)}` });
  assert.equal(created.status, 202, JSON.stringify(created.body));
  await s.run(created.body.job.id);
  const plan = JSON.stringify(s.calls.gemini.find(c => c.plan).body.messages.at(-1));
  assert.match(plan, /make this into a video[\s\S]*selected this material[\s\S]*softmax turns scores into probabilities/);
  assert.ok(s.stored(created.body.job.id).context.length === 8000, 'bounded to 8000 characters');
  assert.equal((await s.send('create', { requestId: 'req-00000003', cardId: 'card-0003', prompt: 'x', context: 42 })).status, 400);
});

test('create refuses a second video on the canvas, and the routes are off unless MANIM_ENABLED', async t => {
  const s = stack(t);
  await s.send('create', { requestId: 'req-00000001', cardId: 'card-0001', prompt: 'light' });
  const second = await s.send('create', { requestId: 'req-00000002', cardId: 'card-0002', prompt: 'sound' });
  assert.deepEqual([second.status, second.body.code], [409, 'canvas_busy']);
  const again = await s.send('create', { requestId: 'req-00000001', cardId: 'card-0001', prompt: 'light' });
  assert.equal(again.status, 200, 'the same request returns its job');
  const off = await manimRoute('/api/learn/manim/jobs', new Request('https://x.test/api/learn/manim/jobs'), {});
  assert.deepEqual(await off.json(), { available: false });
  assert.equal((await manimRoute('/api/learn/manim/jobs/x', new Request('https://x.test/api/learn/manim/jobs/x'), {})).status, 404);
  assert.match(manimCaptions([{ seconds: 2, audio_seconds: 1.5, caption: 'a' }, { seconds: 3, audio_seconds: 2, caption: 'b' }]), /00:00:02\.000 --> 00:00:04\.000\nb/);
});

test('waking the renderer never fails the job: no renderer configured sends nothing, an unreachable one is ignored', async () => {
  let sent = 0;
  await wakeRenderer({}, async () => { sent++; });
  assert.equal(sent, 0);
  await wakeRenderer({ MANIM_RENDERER_URL: 'https://renderer.test/' }, async url => { sent++; assert.equal(url, 'https://renderer.test/health'); throw new Error('starting'); });
  assert.equal(sent, 1);
});
