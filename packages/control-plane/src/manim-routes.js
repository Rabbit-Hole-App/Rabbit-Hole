// /motion Manim style routes (manim-job.js): owner-only, same origin, one ManimJobs object per canvas. GET /api/learn/manim/jobs answers
// { available }; everything else answers 404 as if absent unless MANIM_ENABLED is 'true'. The shape of whiteboard-routes.js, without the
// proposal actions (owner 2026-12-03 D10: the job starts when /motion is typed).
//   POST /api/learn/manim/jobs              { boardId, requestId, cardId, prompt, threadId? }
//   GET  /api/learn/manim/jobs/<id>?board=
//   GET|HEAD /api/learn/manim/assets?app=&workspace=&artifact=&kind=final|poster|captions[&download=1]   (whiteboard-assets.js assetsRoute)
import { repositoryIdentity } from './repositories.js';
import { manimEnabled, manimKilled } from './manim-job.js';
import { assetsRoute } from './whiteboard-assets.js';

export const MANIM_PREFIX = '/api/learn/manim';
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const notFound = () => json({ error: 'Not found' }, 404);

export async function manimRoute(path, req, env, deps = {}) {
  if (!path.startsWith(`${MANIM_PREFIX}/`)) return null;
  const rest = path.slice(MANIM_PREFIX.length).split('/').filter(Boolean).map(decodeURIComponent);
  const url = new URL(req.url);
  if (req.method === 'GET' && rest.length === 1 && rest[0] === 'jobs') return json({ available: manimEnabled(env) && !manimKilled(env) && !!env.MANIM_JOBS && !!env.LEARN_DB });
  if (!manimEnabled(env)) return notFound();
  if (rest.length === 1 && rest[0] === 'assets') return env.MANIM_JOBS && env.LEARN_DB ? assetsRoute(req, env, deps, { binding: 'MANIM_JOBS', artifact: /^ma_[0-9a-f]{32}$/ }) : json({ error: 'Not available', code: 'not_configured' }, 503);
  const action = rest[0] !== 'jobs' ? null : req.method === 'POST' && rest.length === 1 ? 'create' : req.method === 'GET' && rest.length === 2 ? 'get' : null;
  if (!action) return notFound();
  if (!env.MANIM_JOBS || !env.LEARN_DB) return json({ error: 'Not available', code: 'not_configured' }, 503);
  if (req.method !== 'GET' && req.headers.has('origin') && req.headers.get('origin') !== url.origin) return json({ error: 'Invalid origin' }, 403);
  const user = await (deps.identity || repositoryIdentity)(req, env);
  if (user instanceof Response) return user;
  let body = {};
  if (req.method === 'POST') { try { body = await req.json(); } catch { return json({ error: 'Invalid JSON' }, 400); } }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'Invalid JSON' }, 400);
  const boardId = req.method === 'GET' ? url.searchParams.get('board') : body.boardId;
  if (typeof boardId !== 'string' || !boardId) return json({ error: 'board is required' }, 400);
  // The caller's own canvas only (as whiteboard-routes.js).
  const board = await env.LEARN_DB.prepare('SELECT id, app, board FROM learn_boards WHERE id = ? AND org = ? AND owner_email = ?').bind(boardId, user.org, user.email).first();
  if (!board) return json({ error: 'Not available' }, 404);
  const { boardId: _board, ...payload } = body;
  const stub = env.MANIM_JOBS.get(env.MANIM_JOBS.idFromName(board.id));
  return stub.fetch('https://manim/action', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, id: action === 'create' ? null : rest[1], payload, board, user: { org: user.org, email: user.email, userId: user.userId || user.user_id || null } }) });
}
