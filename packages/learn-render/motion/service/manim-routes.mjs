// The /manim routes (design docs/superpowers/specs/2026-12-03-motion-manim-design.md 5.5), mounted by whiteboard-routes.mjs (not server.mjs, whose
// code is Motion's measured renderer hash) after the same bearer check, sharing its one render slot, sandboxed child, limits and finished-render memory:
//
//   POST /manim/render                      {job_id, source, theme?: light|dark, beats: [{seconds, caption, mp3_b64}]} (at most 8 MiB) -> 202 {render_id, poll}
//   GET  /manim/<render_id>                 status and metadata (+ artifact paths when ready); a failure carries error + detail for the repair
//   GET  /manim/<render_id>/artifacts/<n>   final.mp4 | poster.png
//
// The job directory gets job.json {type: 'whiteboard', style: 'manim', source, theme, beats: [{seconds, caption}]} and audio/bNN.mp3; child.mjs
// hands a whiteboard job to whiteboard/render.mjs, which hands style 'manim' to manim/render.mjs.
// ponytail: no Idempotency-Key and no DELETE yet (MVP1 harness only); add them with MVP2's orchestrator.
import { randomBytes } from 'node:crypto';
import { chmodSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const MANIM_ARTIFACTS = Object.freeze(['final.mp4', 'poster.png']);
export const MANIM_LIMITS = Object.freeze({ bodyBytes: 8 * 1024 * 1024, sourceChars: 60000, beats: 12, minSeconds: 5, maxSeconds: 60.5, captionChars: 400, mp3Bytes: 1024 * 1024 });

export function validateManimRequest(body) {
  const e = [], L = MANIM_LIMITS;
  if (!body || typeof body !== 'object') return ['body: an object'];
  if (typeof body.job_id !== 'string' || !/^[A-Za-z0-9._:-]{1,128}$/.test(body.job_id)) e.push('job_id: 1 to 128 of letters, digits . _ : -');
  if (typeof body.source !== 'string' || !body.source.trim() || body.source.length > L.sourceChars) e.push(`source: Python text, at most ${L.sourceChars} characters`);
  if (body.theme !== undefined && !['light', 'dark'].includes(body.theme)) e.push('theme: light or dark');
  if (!Array.isArray(body.beats) || !body.beats.length || body.beats.length > L.beats) return [...e, `beats: 1 to ${L.beats}`];
  body.beats.forEach((b, i) => {
    if (!(typeof b?.seconds === 'number' && b.seconds >= 0.5 && b.seconds <= 30)) e.push(`beats[${i}].seconds: 0.5 to 30`);
    if (typeof b?.caption !== 'string' || !b.caption.trim() || b.caption.length > L.captionChars) e.push(`beats[${i}].caption: text, at most ${L.captionChars} characters`);
    if (typeof b?.mp3_b64 !== 'string' || !b.mp3_b64 || b.mp3_b64.length > L.mp3Bytes * 4 / 3 + 4) e.push(`beats[${i}].mp3_b64: base64 MP3, at most ${L.mp3Bytes} bytes`);
  });
  const total = body.beats.reduce((s, b) => s + (Number(b?.seconds) || 0), 0);
  if (!(total >= L.minSeconds && total <= L.maxSeconds)) e.push(`beats: the lengths add up to ${total.toFixed(2)} s; a Manim video is ${L.minSeconds} to 60 s (owner 2026-12-03)`);
  return e;
}

export function manimRoutes(svc) {
  const { send, readBody, state, renders, counters, jobsDir, jobStore, run, prune, view, prepareLimits, jobTimeoutMs, contentTypes, settings, boot_id, log } = svc;
  const poll = id => `/manim/${id}`;
  const manimView = record => {
    const v = view(record);
    if (v.artifacts) v.artifacts = Object.fromEntries(Object.entries(v.artifacts).map(([k, p]) => [k, p.replace('/render/', '/manim/')]));
    return v;
  };

  async function post(req, res) {
    counters.posts++;
    let body;
    try { body = JSON.parse(await readBody(req, MANIM_LIMITS.bodyBytes)); }
    catch (error) { return send(res, error.status || 400, error.status ? { error: 'too_large', detail: `a Manim render request must fit within ${MANIM_LIMITS.bodyBytes} bytes` } : { error: 'malformed', detail: 'the body is not JSON' }); }
    const errors = validateManimRequest(body);
    if (errors.length) return send(res, 400, { error: 'invalid_job', errors: errors.slice(0, 50) });
    const store = jobStore();
    if (store.refusing) return send(res, 503, { error: store.refusing, detail: 'the durable job store is not usable; nothing was started', job_store: store });
    if (state.degraded) return send(res, 503, { error: 'degraded', detail: `${state.degraded}; the machine must be restarted` });
    if (state.active) return send(res, 429, { error: 'busy', detail: 'one render at a time; retry when the current render has finished', render_id: state.active.render_id });
    const id = randomBytes(16).toString('hex'), dir = join(jobsDir, id);
    const seconds = body.beats.reduce((s, b) => s + b.seconds, 0), limitMs = jobTimeoutMs(seconds);
    const record = { render_id: id, type: 'manim', status: 'rendering', stage: 'final', renderer: 'manim', manim_job_id: body.job_id, created_at: new Date().toISOString(), deadline_seconds: limitMs / 1000, settings, boot_id, job_store: store };
    state.active = record;
    try {
      // The same ownership as a Motion job (2770 setgid directories, 0640 inputs): the render user reads them and writes out/.
      for (const d of ['out', 'audio']) mkdirSync(join(dir, d), { recursive: true });
      for (const d of [dir, join(dir, 'out'), join(dir, 'audio')]) chmodSync(d, 0o2770);
      body.beats.forEach((b, i) => writeFileSync(join(dir, 'audio', `b${String(i).padStart(2, '0')}.mp3`), Buffer.from(b.mp3_b64, 'base64'), { mode: 0o640 }));
      writeFileSync(join(dir, 'job.json'), JSON.stringify({ render_id: id, type: 'whiteboard', style: 'manim', job_id: body.job_id, source: body.source, theme: body.theme || 'light', beats: body.beats.map(b => ({ seconds: b.seconds, caption: b.caption })) }), { mode: 0o640 });
      prepareLimits(dir, limitMs);
    } catch (error) {
      state.active = null;
      rmSync(dir, { recursive: true, force: true });
      return send(res, 500, { error: 'renderer_failure', detail: `the job directory could not be prepared: ${error.message}` });
    }
    renders.set(id, record);
    counters.started++;
    run(record, dir);
    log(`manim render ${id} started (${body.job_id}, ${seconds.toFixed(2)}s, ${body.beats.length} beats)`);
    send(res, 202, { render_id: id, status: 'rendering', poll: poll(id), deadline_seconds: record.deadline_seconds });
  }

  // true when the path is a /manim route (answered here), false otherwise.
  return function handle(req, res, path) {
    if (path === '/manim/render') {
      if (req.method !== 'POST') send(res, 405, { error: 'method_not_allowed' });
      else post(req, res).catch(error => send(res, 500, { error: 'renderer_failure', detail: error.message }));
      return true;
    }
    if (!path.startsWith('/manim/')) return false;
    // Only a 32-hex id and a fixed artifact name: nothing in a URL ever becomes a file path.
    const m = path.match(/^\/manim\/([0-9a-f]{32})(?:\/artifacts\/([a-z0-9.-]+))?$/);
    if (!m || req.method !== 'GET') return send(res, 404, { error: 'not_found' }), true;
    prune();
    const record = renders.get(m[1]);
    if (record?.type !== 'manim') return send(res, 404, { error: 'not_found', detail: 'unknown or expired render' }), true;
    if (!m[2]) return send(res, 200, manimView(record)), true;
    if (!MANIM_ARTIFACTS.includes(m[2])) return send(res, 404, { error: 'not_found', detail: `artifacts: ${MANIM_ARTIFACTS.join(', ')}` }), true;
    if (record.status !== 'ready') return send(res, 409, { error: 'not_ready', status: record.status }), true;
    const data = record.files[m[2]];
    if (!data) return send(res, 404, { error: 'not_found' }), true;
    res.writeHead(200, { 'Content-Type': contentTypes[m[2]], 'Content-Length': data.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(data);
    return true;
  };
}
