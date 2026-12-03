// The render child's Manim job (child.mjs -> whiteboard/render.mjs, job.style 'manim'; design docs/superpowers/specs/2026-12-03-motion-manim-design.md 5.5).
// The service has gated the request and written <job>/job.json {source, beats: [{seconds, caption}]} and <job>/audio/bNN.mp3.
// Inside the sandbox this: writes the scene, the beat lengths and the palette into the private scratch dir; runs the static
// check (check.py); renders the silent 1080p30 video through the host-owned entry (render_entry.py); checks its length
// against the beats; lays each beat's narration on its planned start and muxes H.264 + AAC into out/final.mp4; takes the
// poster (last frame). Every step is timed. Returns the result.json body.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const FPS = 30;
export const RENDERER_VERSION = 'manim-1';
const FRAME = 1 / FPS;

// The kit's palette (rh_palette.py) is generated once in the Manim image from the one palette (manim/palette.mjs, Dockerfile.manim),
// so this module imports nothing outside learn-render and loads in the Motion image too (whiteboard/render.mjs imports it).
export const PALETTE_FILE = join(HERE, 'rh_palette.py');

// The beats' audio, each laid at its planned start and padded to its beat, one AAC track as long as the video.
export function audioFilter(beats) {
  const parts = beats.map((b, i) => `[${i + 1}:a]aresample=48000,apad=whole_dur=${b.seconds.toFixed(3)},atrim=end=${b.seconds.toFixed(3)}[a${i}]`);
  return `${parts.join(';')};${beats.map((_, i) => `[a${i}]`).join('')}concat=n=${beats.length}:v=0:a=1[aout]`;
}

const tail = (s, n = 3500) => String(s || '').trim().slice(-n);

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, ...opts });
  if (r.error && r.error.code !== 'ETIMEDOUT') throw r.error;
  return r; // a timeout comes back with its output so far (r.error.code ETIMEDOUT)
}

const probeStream = (file, stream) => JSON.parse(run('ffprobe', ['-v', 'error', '-select_streams', stream, '-show_entries', 'stream=duration,width,height', '-of', 'json', file]).stdout || '{}').streams?.[0] ?? {};
const probeSeconds = (file, stream) => Number(probeStream(file, stream).duration);

export async function renderManim({ job, dir, out, work, sandbox }) {
  const t0 = performance.now(), timings = {};
  const time = (name, fn) => { const s = performance.now(); try { return fn(); } finally { timings[name] = +((performance.now() - s) / 1000).toFixed(2); } };
  const fail = (error, detail, extra = {}) => ({ status: 'failed', error, detail, sandbox, timings: { ...timings, total: +((performance.now() - t0) / 1000).toFixed(2) }, ...extra });
  const beats = job.beats, total = beats.reduce((s, b) => s + b.seconds, 0);
  const scene = join(work, 'scene.py'), beatsFile = join(work, 'beats.json'), media = join(work, 'media');
  writeFileSync(scene, job.source);
  writeFileSync(beatsFile, JSON.stringify({ theme: job.theme === 'dark' ? 'dark' : 'light', beats: beats.map(b => ({ seconds: b.seconds, caption: b.caption })) }));
  if (!existsSync(PALETTE_FILE)) return fail('renderer_failure', 'this image has no Manim palette (manim/rh_palette.py is generated in the Manim image only)');
  copyFileSync(PALETTE_FILE, join(work, 'rh_palette.py'));
  const env = { HOME: work, TMPDIR: work, PATH: process.env.PATH || '/usr/local/bin:/usr/bin:/bin', PYTHONDONTWRITEBYTECODE: '1', LANG: 'C.UTF-8' };

  const checked = time('static_check', () => run('python3', ['-B', join(HERE, 'check.py'), scene, String(beats.length)], { cwd: work, env, timeout: 30000 }));
  let findings;
  try { findings = JSON.parse(checked.stdout).findings; } catch { return fail('check_failed', tail(checked.stderr)); }
  if (findings.length) return fail('static_check', findings.join('\n'), { findings });

  // A sound scene renders in about its own length (14.4 s for 14.1 s, 2026-12-03); anything far slower is a scene problem for the repair.
  const limitS = Math.round(60 + 4 * total);
  const rendered = time('manim_render', () => run('python3', ['-B', join(HERE, 'render_entry.py'), scene, beatsFile, media], { cwd: work, env, timeout: limitS * 1000 }));
  const silent = join(media, 'video', 'scene.mp4');
  if (rendered.error) return fail('scene_timeout', `Manim did not finish within ${limitS} s (a scene this long renders in about ${Math.round(total)} s): something in it is far too slow to draw. The last lines it wrote:
${tail(rendered.stderr || rendered.stdout, 2500)}`);
  if (rendered.status !== 0 || !existsSync(silent)) return fail('scene_error', tail(rendered.stderr || rendered.stdout) || `manim exited ${rendered.status ?? rendered.signal}`);
  const videoSeconds = probeSeconds(silent, 'v:0');
  if (!(Math.abs(videoSeconds - total) <= FRAME + 0.1)) return fail('length_mismatch', `the silent video is ${videoSeconds}s, the beats add up to ${total.toFixed(3)}s`);

  const final = join(out, 'final.mp4');
  const audioIn = beats.flatMap((_, i) => ['-i', join(dir, 'audio', `b${String(i).padStart(2, '0')}.mp3`)]);
  const muxed = time('audio_mux', () => run('ffmpeg', ['-v', 'error', '-y', '-i', silent, ...audioIn, '-filter_complex', audioFilter(beats), '-map', '0:v:0', '-map', '[aout]',
    '-c:v', 'copy', // Manim already wrote H.264 yuv420p; re-encoding cost 7 s of a 22 s job (first sandbox run, 2026-12-03)
    '-c:a', 'aac', '-b:a', '160k', '-t', total.toFixed(3), '-movflags', '+faststart', final], { timeout: 180000 }));
  if (muxed.status !== 0 || !existsSync(final)) return fail('mux_failed', tail(muxed.stderr));
  time('poster', () => run('ffmpeg', ['-v', 'error', '-y', '-sseof', '-0.2', '-i', final, '-frames:v', '1', join(out, 'poster.png')], { timeout: 60000 }));

  const vs = probeStream(final, 'v:0'), v = Number(vs.duration), a = probeSeconds(final, 'a:0');
  const checks = [
    { name: 'size_16_9', ok: vs.width === 1920 && vs.height === 1080, detail: `video ${vs.width}x${vs.height} (want 1920x1080, 16:9)` },
    { name: 'video_length', ok: Math.abs(v - total) <= FRAME + 0.1, detail: `video ${v}s, beats ${total.toFixed(3)}s (within one frame + 0.1 s)` },
    { name: 'audio_length', ok: Math.abs(a - total) <= 0.1, detail: `audio ${a}s, beats ${total.toFixed(3)}s (within 0.1 s)` },
  ];
  const ok = checks.every(c => c.ok);
  return {
    status: ok ? 'ready' : 'failed', ...(ok ? {} : { error: 'final_validation_failed', detail: checks.filter(c => !c.ok).map(c => c.detail).join('; ') }),
    duration_seconds: v, fps: FPS, width: vs.width, height: vs.height, output_bytes: statSync(final).size,
    final_validation: { ok, checks }, sandbox,
    timings: { ...timings, total: +((performance.now() - t0) / 1000).toFixed(2) },
    renderer: { name: 'manim', version: RENDERER_VERSION, manim: run('python3', ['-c', 'import manim; print(manim.__version__)'], { env }).stdout.trim() },
  };
}
