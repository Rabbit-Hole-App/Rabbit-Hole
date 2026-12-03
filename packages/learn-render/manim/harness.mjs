// MVP1 harness for the /motion Manim style (design docs/superpowers/specs/2026-12-03-motion-manim-design.md 5.8): one request in, one
// voiced MP4 out, every stage timed. Plan (Gemini) -> voice per beat (ElevenLabs, the one narrator) -> Manim scene (Gemini) -> render on
// the Manim renderer (static check, render, mux, inside the sandbox) -> at most one Author repair -> final.mp4, poster.png, timings.json.
// MVP2 moves these stages into the Motion orchestrator; this file is their first caller.
//
//   GEMINI_API_KEY=.. ELEVENLABS_API_KEY=.. MANIM_RENDERER_TOKEN=.. node manim/harness.mjs --request "<text>" [--seconds N] --out <dir>
//     [--renderer https://rabbit-hole-manim-renderer-dev.fly.dev]
// ponytail: no spend guard here (MVP1, owner 2026-12-03); every call's usage and estimated cost go into timings.json instead.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { narrationMicros, narrationRequest } from '../../control-plane/src/narration-voice.js';
import { mp3Duration } from '../../control-plane/src/whiteboard-mp3.js';
import { parseDuration } from '../../control-plane/src/request-duration.js';
import { PLAN_SCHEMA, authorPrompt, planPrompt, repairPrompt, shortenPrompt } from './prompts.mjs';

export const MODEL = 'gemini-4-hydrogen';
export const REASONING = 'high';
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
// Third-party listing, unconfirmed on Google's page (design section 2): USD per million tokens; thinking is billed as output.
const PRICE = { input: 1.5, output: 7.5 };
const FLY_PER_HOUR = 0.0917; // performance-2x 4 GB, per second (design section 7)
// Length (owner 2026-12-03): a stated length is the target, at most 60 s; none stated: about 20 s, 12 to 30 as the idea needs.
export const PAD_S = 0.3, FPS = 30, MIN_S = 5, MAX_S = 60, DEFAULT_S = 20;
const REPAIRABLE = new Set(['static_check', 'scene_error', 'scene_timeout', 'length_mismatch', 'check_failed']);

// Seconds of a beat: its narration plus the pad, rounded up to whole frames so picture and sound cut on the same frame.
export const beatSeconds = audio => Math.ceil((audio + PAD_S) * FPS - 1e-9) / FPS;
export const extractPython = text => (String(text).match(/```python\s*\n([\s\S]*?)```/) || String(text).match(/```\s*\n([\s\S]*?)```/))?.[1]?.trim() ?? String(text).trim();

const usageOf = json => {
  const u = json.usage || {}, input = u.prompt_tokens ?? 0, output = Math.max(u.completion_tokens ?? 0, (u.total_tokens ?? 0) - input);
  return { input_tokens: input, output_tokens: output, usd: +((input * PRICE.input + output * PRICE.output) / 1e6).toFixed(4) };
};

async function gemini(env, messages, { json = null } = {}) {
  const body = { model: MODEL, reasoning_effort: REASONING, messages, ...(json ? { response_format: { type: 'json_schema', json_schema: { name: 'plan', schema: json } } } : {}) };
  for (let attempt = 0; ; attempt++) { // one transport retry (Motion's rule)
    const res = await fetch(GEMINI_URL, { method: 'POST', headers: { Authorization: `Bearer ${env.GEMINI_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(600000) }).catch(e => ({ ok: false, status: 0, text: async () => e.message }));
    if (res.ok) {
      const out = await res.json();
      return { text: out.choices?.[0]?.message?.content ?? '', usage: usageOf(out) };
    }
    const detail = (await res.text()).slice(0, 500);
    if (attempt || ![0, 429, 500, 502, 503, 504].includes(res.status)) throw new Error(`Gemini ${res.status}: ${detail}`);
  }
}

async function speak(env, text) {
  const res = await fetch(...narrationRequest(env, text, AbortSignal.timeout(60000)));
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  return { bytes, seconds: mp3Duration(bytes).seconds, usd: narrationMicros(text.length) / 1e6 };
}

async function render(env, base, job) {
  const auth = { Authorization: `Bearer ${env.MANIM_RENDERER_TOKEN}` };
  const t0 = performance.now();
  const post = await fetch(`${base}/manim/render`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify(job) });
  const started = await post.json();
  if (post.status !== 202) throw new Error(`renderer ${post.status}: ${JSON.stringify(started).slice(0, 800)}`);
  let record;
  for (;;) {
    await new Promise(r => setTimeout(r, 3000));
    record = await (await fetch(`${base}${started.poll}`, { headers: auth })).json();
    if (record.status !== 'rendering') break;
  }
  const wall = +((performance.now() - t0) / 1000).toFixed(2);
  if (record.status !== 'ready') return { ok: false, wall, record };
  const get = async name => new Uint8Array(await (await fetch(`${base}/manim/${record.render_id}/artifacts/${name}`, { headers: auth })).arrayBuffer());
  return { ok: true, wall, record, mp4: await get('final.mp4'), poster: await get('poster.png') };
}

// The target length and the one line the card shows when a stated length is changed.
export function targetLength(request, override) {
  const asked = override ? { requested_seconds: override } : parseDuration(request);
  if (!asked) return { seconds: DEFAULT_S, stated: false, line: `✓ length: about ${DEFAULT_S} s (none asked; 12 to 30 s as the idea needs)` };
  const seconds = Math.min(MAX_S, Math.max(MIN_S, Math.round(asked.requested_seconds)));
  return { seconds, stated: true, line: seconds === asked.requested_seconds ? `✓ length: about ${seconds} s` : `✓ length: ${seconds} s (asked ${asked.requested_seconds} s; a Manim video is ${MIN_S} to ${MAX_S} s)` };
}
// The narration ran too long: past the 60 s limit, or more than a quarter (and a second) over a stated length, or past 30 s when none was stated.
const tooLong = (total, { seconds, stated }) => total > MAX_S || (stated ? total > seconds * 1.25 + 1 : total > 30.5);

export async function makeManimVideo(env, { request, seconds: override, out, renderer, log = console.log }) {
  mkdirSync(out, { recursive: true });
  const t0 = performance.now(), stages = {}, costs = { gemini: [], elevenlabs: 0 };
  const target = targetLength(request, override), seconds = target.seconds;
  log(target.line);
  const timed = async (name, fn) => { const s = performance.now(); try { return await fn(); } finally { stages[name] = +((performance.now() - s) / 1000).toFixed(2); log(`  ${name}: ${stages[name]} s`); } };
  const save = (extra = {}) => writeFileSync(join(out, 'timings.json'), JSON.stringify({ request, length: target, theme: plan?.theme, model: MODEL, reasoning: REASONING, stages, ...extra, costs, total_seconds: +((performance.now() - t0) / 1000).toFixed(2) }, null, 2));

  // 1. Plan: beats with one narration line each.
  const parsePlan = text => JSON.parse(text.replace(/^```(?:json)?\s*|```\s*$/g, ''));
  const planned = await timed('plan', () => gemini(env, planPrompt({ request, seconds, stated: target.stated }), { json: PLAN_SCHEMA }));
  costs.gemini.push({ stage: 'plan', ...planned.usage });
  let plan = parsePlan(planned.text);
  log(`plan: ${plan.title} (${plan.theme}, ${plan.beats.length} beats)`);

  // 2. Voice first: the beat lengths are measured, not guessed. Too long: one storyline revision, voiced again.
  const record = async (stage) => {
    const v = await timed(stage, () => Promise.all(plan.beats.map(b => speak(env, b.narration))));
    costs.elevenlabs = +(costs.elevenlabs + v.reduce((s, x) => s + x.usd, 0)).toFixed(4);
    return v;
  };
  let voiced = await record('voice');
  const lengths = v => v.reduce((s, x) => s + beatSeconds(x.seconds), 0);
  if (tooLong(lengths(voiced), target)) {
    log(`voice: ${lengths(voiced).toFixed(2)} s is too long for about ${seconds} s; one storyline revision`);
    const shorter = await timed('plan_revision', () => gemini(env, shortenPrompt({ request, seconds, stated: target.stated, plan, spoken: lengths(voiced) }), { json: PLAN_SCHEMA }));
    costs.gemini.push({ stage: 'plan_revision', ...shorter.usage });
    plan = parsePlan(shorter.text);
    voiced = await record('voice_revision');
  }
  writeFileSync(join(out, 'plan.json'), JSON.stringify(plan, null, 2));
  const beats = plan.beats.map((b, i) => ({ seconds: beatSeconds(voiced[i].seconds), caption: b.narration, audio_seconds: +voiced[i].seconds.toFixed(3) }));
  voiced.forEach((v, i) => writeFileSync(join(out, `b${String(i).padStart(2, '0')}.mp3`), v.bytes));
  const total = beats.reduce((s, b) => s + b.seconds, 0);
  log(`voice: ${beats.map(b => b.seconds.toFixed(2)).join(' + ')} = ${total.toFixed(2)} s`);
  if (total < MIN_S || total > MAX_S) { save({ beats, result: 'failed', error: `the narration lasts ${total.toFixed(2)} s; a Manim video is ${MIN_S} to ${MAX_S} s` }); throw new Error(`narration ${total.toFixed(2)} s is outside ${MIN_S}-${MAX_S} s`); }

  // 3. Author: one scene through the kit.
  const authored = await timed('author', () => gemini(env, authorPrompt({ plan, beats })));
  costs.gemini.push({ stage: 'author', ...authored.usage });
  let source = extractPython(authored.text);
  writeFileSync(join(out, 'scene.py'), source);

  // 4. Render (static check, render, mux inside the sandbox); one Author repair at most.
  const job = src => ({ job_id: `mvp1-${Date.now()}`, source: src, theme: plan.theme === 'dark' ? 'dark' : 'light', beats: beats.map((b, i) => ({ seconds: b.seconds, caption: b.caption, mp3_b64: Buffer.from(voiced[i].bytes).toString('base64') })) });
  let r = await timed('render', () => render(env, renderer, job(source)));
  const attempts = [{ wall: r.wall, server: r.record.timings, status: r.record.status, error: r.record.error, detail: r.record.detail }];
  if (!r.ok && REPAIRABLE.has(r.record.error)) {
    log(`render failed (${r.record.error}); one repair:\n${String(r.record.detail).slice(0, 1500)}`);
    const repaired = await timed('repair_author', () => gemini(env, repairPrompt({ plan, beats, source, error: r.record.error, detail: r.record.detail })));
    costs.gemini.push({ stage: 'repair_author', ...repaired.usage });
    source = extractPython(repaired.text);
    writeFileSync(join(out, 'scene.repaired.py'), source);
    r = await timed('repair_render', () => render(env, renderer, job(source)));
    attempts.push({ wall: r.wall, server: r.record.timings, status: r.record.status, error: r.record.error, detail: r.record.detail });
  }
  costs.fly_render_usd = +(attempts.reduce((s, a) => s + a.wall, 0) / 3600 * FLY_PER_HOUR).toFixed(4);
  costs.gemini_usd = +costs.gemini.reduce((s, c) => s + c.usd, 0).toFixed(4);
  costs.total_usd = +(costs.gemini_usd + costs.elevenlabs + costs.fly_render_usd).toFixed(4);
  if (!r.ok) { save({ beats, attempts, result: 'failed' }); throw new Error(`render failed: ${r.record.error}: ${String(r.record.detail).slice(0, 800)}`); }
  writeFileSync(join(out, 'final.mp4'), r.mp4);
  writeFileSync(join(out, 'poster.png'), r.poster);
  save({ beats, attempts, result: 'ready', duration_seconds: r.record.duration_seconds, output_bytes: r.record.output_bytes });
  return { title: plan.title, file: join(out, 'final.mp4'), seconds: r.record.duration_seconds, stages, costs };
}

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, '/').replace(/^\//, '')}` || process.argv[1]?.endsWith('harness.mjs')) {
  const { values } = parseArgs({ options: { request: { type: 'string' }, seconds: { type: 'string' }, out: { type: 'string' }, renderer: { type: 'string', default: 'https://rabbit-hole-manim-renderer-dev.fly.dev' } } });
  if (!values.request || !values.out) { console.error('usage: node manim/harness.mjs --request "<text>" [--seconds N] --out <dir>'); process.exit(2); }
  for (const k of ['GEMINI_API_KEY', 'ELEVENLABS_API_KEY', 'MANIM_RENDERER_TOKEN']) if (!process.env[k]) { console.error(`✗ ${k} is not set`); process.exit(2); }
  try {
    const done = await makeManimVideo(process.env, { request: values.request, seconds: values.seconds ? Number(values.seconds) : undefined, out: values.out, renderer: values.renderer });
    console.log(`RESULT ready ${done.file} (${done.seconds} s) "${done.title}" total ${JSON.stringify(done.stages)} cost $${done.costs.total_usd}`);
  } catch (error) {
    console.error(`RESULT failed: ${error.message}`);
    process.exit(1);
  }
}
