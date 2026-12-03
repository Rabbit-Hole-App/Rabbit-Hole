import { inlineCodeRoute } from '../control-plane/src/inline-code-route.js';
import { inlineImageJobsRoute } from '../control-plane/src/inline-image-jobs.js';
import { paidSubmissionRefusal, isPaidSpendReply } from '../control-plane/src/learn-paid-transport.js';
import { speakNarration } from '../control-plane/src/narration-voice.js';
import { allowanceFirst, boundaryReply } from '../control-plane/src/learn-spend-ledger.js';
import { sceneFetch } from '../control-plane/src/learn-scene.js';
import { repositoriesFetch, repositoryIdentity, ownerRepositories } from '../control-plane/src/repositories.js';
import { profileFetch, profileRoute } from '../control-plane/src/profile.js';
import { contextDocsFetch, contextDocsRoute } from '../control-plane/src/learn-context-docs.js';
import { pdfExcerptsFetch, pdfExcerptsRoute } from '../control-plane/src/pdf-excerpts.js';
import { sourceRefsFetch, sourceRefsRoute } from '../control-plane/src/source-refs.js';
import { webpagesFetch, webpagesRoute } from '../control-plane/src/webpage-capture.js';
import { canvasesFetch, canvasRoute, ownerCanvases, refuseCanvasAsk, refuseLiveLearnAsk, canvasAskSeam } from '../control-plane/src/canvases.js';
import { libraryTrashFetch, libraryTrashRoute } from '../control-plane/src/library-trash.js';
import { chatMessageFetch, chatMessageRoute } from '../control-plane/src/chat-message-routes.js';
import { chatProposalFetch } from '../control-plane/src/chat-proposal-route.js';
import { chatOutputsFetch } from '../control-plane/src/chat-outputs-route.js';
import { libraryFoldersFetch, libraryFoldersRoute } from '../control-plane/src/library-folders.js';
export { RepositoryImports } from '../control-plane/src/repositories.js';
export { RepositoryRehearsals } from '../control-plane/src/learn-rehearsal.js';
export { LearnScenes } from '../control-plane/src/learn-scene.js';
export { FileJobs } from '../control-plane/src/file-jobs.js';
export { CadJobs } from '../control-plane/src/cad-jobs.js';
import { cadRoute } from '../control-plane/src/cad-jobs.js';
export { ExplainJobs } from '../control-plane/src/explain-job.js';
// Tutor R4 roadmap (docs/features/explain-on-canvas): RoadmapJobs is bound as ROADMAP_JOBS; every route answers 404 until ROADMAP_ENABLED is 'true'.
export { RoadmapJobs } from '../control-plane/src/roadmap/roadmap-jobs.js';
import { roadmapRoute } from '../control-plane/src/roadmap/roadmap-routes.js';
import { roadmapDeps, registerRoadmapHandlers, scheduledRoadmapKick } from '../control-plane/src/roadmap/roadmap-wire.js';
registerRoadmapHandlers(); // the durable handlers (plan_requested, step_accepted) must exist wherever the object or the scheduler runs events
export { AnimationJobs } from '../control-plane/src/animation-job.js';
export { WhiteboardJobs } from '../control-plane/src/whiteboard-job.js';
export { ManimJobs } from '../control-plane/src/manim-job.js';
import { animationRoute } from '../control-plane/src/animation-job.js';
import { whiteboardRoute } from '../control-plane/src/whiteboard-routes.js';
import { manimRoute } from '../control-plane/src/manim-routes.js';
export { ImageJobs } from '../control-plane/src/image-jobs.js';
import { imageJobsRoute } from '../control-plane/src/image-jobs.js';
import { explainRoute } from '../control-plane/src/explain-job.js';
// INTERACT_RUN=headless runs the sealed programs in QuickJS inside this Worker. A Worker cannot fetch the engine's .wasm by URL, so it is imported here by a relative path ending in .wasm (wrangler compiles only specifiers that end in .wasm, so the package's extension-less `./wasm` export gets no loader; the path is from the repo root, where npm ci hoists the package) (wrangler compiles a .wasm
// import to a WebAssembly.Module with its default rules) and handed to the headless runner once. Nothing runs until the setting is flipped; app-worker.js re-exports this worker.
import quickjsWasm from '../../node_modules/@jitl/quickjs-wasmfile-release-sync/dist/emscripten-module.wasm';
import { provideEngineWasm } from '../control-plane/src/interact-checks.js';
provideEngineWasm(quickjsWasm);
import { provideBlueprintEngineWasm } from './src/interact-blueprint-run.js';
provideBlueprintEngineWasm(quickjsWasm);
import { fileJobsRoute } from '../control-plane/src/file-jobs.js';
import SHELL from './dist-dev/index.html';
import LANDING from './dist-dev/design/rabbit-hole-hero.html';
import BLOG from './dist-dev/design/rabbit-hole-blog.html';
import FEATURES from './dist-dev/design/rabbit-hole-features.html';
import EXAMPLES from './dist-dev/design/rabbit-hole-examples.html';
import PRICING from './dist-dev/design/rabbit-hole-pricing.html';
import MANIFESTO from './dist-dev/design/rabbit-hole-manifesto.html';
import AUTH from './dist-dev/design/rabbit-hole-auth.html';
import { AUTH_PATHS } from './src/landing/auth-routes.js';
import SUPPORT from './dist-dev/design/rabbit-hole-support.html';
import { SUPPORT_PATHS, isPublicPageRequest, isRemovedDocsPath } from './src/landing/support-routes.js';
import { byocFetch } from '../control-plane/src/byoc.js';
import apiCode from '../byoc/api.py';
import signerCode from '../byoc/signer.py';
import permissionsCode from '../byoc/permissions.py';
import grantsCode from '../byoc/grants.py';
import { apiAsk } from '../control-plane/src/index.js';
import { boardFetch, authorizedBoardApp, paperFetch, mediaFetch, momentFeedback, videoGone, canvasSearch, wikiArticle } from '../control-plane/src/learn-board.js';
import { ownedNextStepsRoute } from '../control-plane/src/learn-next-steps-routes.js';
import { coachingRoute } from '../control-plane/src/learn-coaching-routes.js';
import { codebaseRoute } from '../control-plane/src/learn-codebase-source-map.js';
import { rehearsalRoute, runRoute } from '../control-plane/src/learn-rehearsal.js';
import { attemptRoute } from '../control-plane/src/learn-attempt-routes.js';
import { cardFeedbackRoute } from '../control-plane/src/card-feedback-routes.js';
import { userSettingsRoute } from '../control-plane/src/learn-user-settings.js';
import { homeAskFetch } from '../control-plane/src/learn-home-ask.js';
import { voiceRoute } from '../control-plane/src/learn-voice-routes.js';
import { learnBoardsRoute } from '../control-plane/src/learn-boards.js';
import { filesFetch } from '../control-plane/src/learn-files.js';
import { fileTextFetch } from '../control-plane/src/learn-file-text.js';
import { provenanceRoute } from '../control-plane/src/learn-provenance.js';
import { progressRoute } from '../control-plane/src/learn-progress.js';
import { canvasCommentsRoute } from '../control-plane/src/canvas-comments.js';
import { canvasRefsFetch, canvasRefsRoute } from '../control-plane/src/canvas-refs.js';
import { creatorsRoute } from '../control-plane/src/creators.js';
import { starsRoute } from '../control-plane/src/canvas-stars.js';
import { analyticsRoute } from '../control-plane/src/publication-analytics.js';
import { runCleanup } from '../control-plane/src/publication-analytics-purge.js';
import { artifactFetch } from '../control-plane/src/learn-artifact.js';
import { explanationSummaryRoute } from '../control-plane/src/explanation-summary.js';
import { audioRoute, explanationAudioRoute } from '../control-plane/src/explanation-audio.js';
import { chatRouteFetch } from '../control-plane/src/chat-capability-route.js';
import { chatKeepFetch } from '../control-plane/src/chat-keep-route.js';
import { inlineDecideFetch, inlineEvidenceFetch, inlineGenerateFetch, inlineRouteFetch, inlineTelemetryFetch } from '../control-plane/src/learn-inline.js';
import { paidRefusal } from '../control-plane/src/learn-paid.js';
import { feedbackFetch } from '../control-plane/src/learn-feedback.js';
import { videoFetch } from '../control-plane/src/learn-video.js';
import { forwardToProduction, guardControlPlane, devIdentity } from '../control-plane/src/dev-forwarding.js';
import { CRASH_PATH, crashRoute } from '../control-plane/src/crash-report.js';
import { usageFeature, withUsage, finishAction, finishWithResponse, recordMedia } from '../control-plane/src/learn-usage.js';
import { imageEstimate, ESTIMATE_PRICE } from '../control-plane/src/learn-usage-estimates.js';
import { usageFetch } from '../control-plane/src/learn-usage-route.js';
import { ownerTelemetryRoute } from '../control-plane/src/owner-telemetry-routes.js';
import { clientTelemetryRoute } from '../control-plane/src/telemetry-client-route.js';
import { withTrace } from '../control-plane/src/telemetry-delivery.js';
import { searchPexels } from '../control-plane/src/pexels.js';
import { subscriptionOwnerRefusal, subscriptionCourseRefusal } from '../control-plane/src/subscription-transport.js';
import { isEmbed } from '../control-plane/src/learn-shared-ask.js';
import { EMBED_SHELL, withFraming } from '../control-plane/src/framing-headers.js';
import { referenceLibraryReady } from '../control-plane/src/reference-library-lazy.js';
export { LearnVideos } from '../control-plane/src/learn-video.js';

// Authentication/app actions use the live backend. Dev Learn reuses the Ask handler
// and shared chat history, with support for selectable AI canvas objects.
export default {
  // The moment-index Queue consumer (flywheel phase 3), same as the live
  // worker's: bound only on clones whose config declares the consumer.
  async queue(batch, env) {
    env = guardControlPlane(env);
    if (!env.LEARN_MEDIA) throw new Error('LEARN_MEDIA is not bound on this dev worker');
    const { consumeIndexQueue } = await import('../control-plane/src/learn-moment-index.js');
    await consumeIndexQueue(batch, env);
  },
  // The daily expiry of creator analytics records (publication-analytics-purge.js). Its cron is in wrangler.rabbit-hole-prod.jsonc.
  scheduled: async (event, env) => { await runCleanup(env.LEARN_DB); await scheduledRoadmapKick(env).catch(() => 0); }, // the bounded outbox scan closes the commit-before-notify gap (ponytail: Cloudflare cron has missed ticks)
  // Every response passes the framing wrapper (framing-headers.js), whatever route or early return made it.
  fetch: async (req, env, ctx) => withFraming(req, await respond(req, env, ctx)),
};

async function respond(req, env, ctx) {
  // START-3: the diagram reference library is built on the first API request of an isolate, not when the worker starts (reference-library-lazy.js).
  if (new URL(req.url).pathname.startsWith('/api/')) await referenceLibraryReady();
  env = withTrace(req, guardControlPlane(env));
  // Usage (learn-usage.js): a route that makes provider calls gets its own per-request context, so its attempts share one
  // action whose payer is this request's session user. Admission (learn-spend-ledger.js admitSpend) enforces that user's
  // monthly allowance and the platform guard; a stream passes through byte for byte.
  const feature = usageFeature(req.method, new URL(req.url).pathname);
  if (!feature) return routes.fetch(req, env, ctx);
  // An embed's Chat is the public guest's whatever session cookie rides along: the platform pays, never the signed-in visitor (SHARE-04).
  const usageEnv = withUsage(env, { feature, req, resolveUser: feature === 'shared_ask' && isEmbed(req) ? async () => null : () => devIdentity(req, env) });
  // A streaming route answers an allowance with nothing available before it starts streaming (owner L12 2026-10-20).
  if (STREAMING.has(feature)) { const refused = await allowanceFirst(usageEnv); if (refused) return refused; }
  let response;
  try { response = boundaryReply(usageEnv, await routes.fetch(req, usageEnv, ctx)); }
  catch (error) { await finishAction(usageEnv, { status: 'failed', result: 'none' }); throw error; }
  return finishWithResponse(usageEnv, response);
}

// The paid routes that answer in a stream (event stream or NDJSON), so a refusal inside would come after a 200.
const STREAMING = new Set(['ask', 'board', 'inline_generate', 'shared_ask', 'tutor']);

// The worker's routes; fetch above is the only caller.
const routes = {
  async fetch(req, env, ctx) {
    // Every production call from any module passes the fail-closed allowlist, not only the fall-through.
    env = guardControlPlane(env);
    const path = new URL(req.url).pathname;
    // Rabbit Hole has no public Docs (owner 2026-10-26): /docs and everything under it is the 404 page, whatever the
    // method or Accept header. A real 404 at the HTTP level, never the SPA shell (a soft 200).
    if (isRemovedDocsPath(path)) return new Response(req.method === 'HEAD' ? null : SUPPORT, {
      status: 404,
      headers: { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
    });
    if (SUPPORT_PATHS.includes(path.replace(/\/$/, ''))) {
      if (!['GET', 'HEAD'].includes(req.method)) return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
      return new Response(req.method === 'HEAD' ? null : SUPPORT, {
        status: path.replace(/\/$/, '') === '/404' ? 404 : 200,
        headers: { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
      });
    }
    if (AUTH_PATHS.includes(path.replace(/\/$/, ''))) {
      if (!['GET', 'HEAD'].includes(req.method)) return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
      return new Response(req.method === 'HEAD' ? null : AUTH, {
        headers: { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'same-origin' },
      });
    }
    const publicPage = {'/': LANDING, '/blog': BLOG, '/features': FEATURES, '/examples': EXAMPLES, '/pricing': PRICING, '/manifesto': MANIFESTO}[path.replace(/\/$/, '') || '/'];
    if (typeof publicPage === 'string') return new Response(publicPage, {
      headers: { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store' },
    });
    // Learn media must land in the dev bucket, never small-runs: without the
    // binding this worker serves nothing rather than fall back to live storage.
    if (!env.LEARN_MEDIA) return Response.json({ error: 'LEARN_MEDIA is not bound on this dev worker; add it to the wrangler config.' }, { status: 503 });
    if (path.startsWith('/api/repositories')) return repositoriesFetch(req, env, ctx);
    if (canvasRoute(new URL(req.url))) return canvasesFetch(req, env);
    if (chatMessageRoute(path)) return chatMessageFetch(req, env); // the answer footer's thumbs and alternatives (chat-message-routes.js)
    { const proposal = await chatProposalFetch(req, env); if (proposal) return proposal; } // a proposal card's settings (chat-proposal-route.js); null for any other path
    { const outputs = await chatOutputsFetch(req, env); if (outputs) return outputs; } // a Chat prompt's cards (chat-outputs-route.js); null for any other path
    // Settings > Profile: the person's own name and picture (LEARN_DB user_profiles).
    if (profileRoute(new URL(req.url))) return profileFetch(req, env);
    // Canvas context documents (docs/features/canvas-context-docs.md): upload, list, toggle, delete.
    if (contextDocsRoute(new URL(req.url))) return contextDocsFetch(req, env);
    // PDF reader highlights and excerpt crops (C:/s/spec/pdf-excerpts/contract.md): owner-only, re-checked per call.
    if (pdfExcerptsRoute(path)) return pdfExcerptsFetch(req, env);
    if (sourceRefsRoute(path)) return sourceRefsFetch(req, env);   // R3 source passage references (POST create / resolve)
    // Webpage card captures (C:/s/spec/day-1021/webcard-interface.md): owner-only capture, Refresh, Retry and status.
    if (webpagesRoute(path)) return webpagesFetch(req, env);
    if (path === '/api/apps' && req.method === 'GET') {
      const user = await repositoryIdentity(req, env);
      if (user instanceof Response) return user;
      const { userId, ...catalog } = user; // users.id stays server-side (goals key on it)
      // Dev apps only: listing live apps is production GET /api/apps, whose sweepStaleRuns writes
      // (docs/features/dev-prod-write-barrier.md). A live app still opens by name (GET /api/apps/<name>).
      return Response.json({ ...catalog, folders: [], apps: [...(await ownerRepositories(env, catalog)), ...(await ownerCanvases(env, user))] }, { headers: { 'Cache-Control': 'no-store' } });
    }
    // Library trash (docs/features/library-trash.md): the Trash list, and a project's Move to Trash / Restore.
    if (libraryTrashRoute(path)) return libraryTrashFetch(req, env);
    // Library folders (docs/features/library-folders.md): the owner's own folders and what is filed in them.
    if (libraryFoldersRoute(path)) return libraryFoldersFetch(req, env);
    const repositoryRoute = path.match(/^\/api\/apps\/(repo-[a-z0-9-]+)(\/learn-course)?$/);
    if (repositoryRoute) {
      const target = new URL(req.url); target.pathname = `/api/repositories/${repositoryRoute[1]}${repositoryRoute[2] || ''}`;
      return repositoriesFetch(new Request(target, req), env, ctx);
    }
    // Browser error batches (docs/features/telemetry.md "Browser errors"): same-origin, bounded, 204 where telemetry is not provisioned.
    // A page crash with its message, stack and account (docs/features/telemetry.md "Crash alerts"): logged and sent to Sentry; the email goes through /api/crash/notify on the control plane.
    if (path === CRASH_PATH) return crashRoute(req, env, ctx, { identity: devIdentity });
    if (path === '/api/telemetry/client') { const accepted = await clientTelemetryRoute(path, req, env); if (accepted) return accepted; }
    // The owner's telemetry API (docs/features/telemetry.md): 404 to anyone but SUBSCRIPTION_OWNER_EMAIL's session, whatever the mode.
    if (path.startsWith('/api/owner/telemetry')) { const owned = await ownerTelemetryRoute(path, req, env); if (owned) return owned; }
    // Creator analytics reads (docs/features/creator-analytics-contract.md): the signed-in creator's own boards only.
    if (path.startsWith('/api/analytics/')) return analyticsRoute(path, req, env);
    // The signed-in user's AI usage this month (credits Phase 1: accounting, not enforcement).
    if (path === '/api/learn/usage') return usageFetch(req, env);
    if (path === '/api/learn/graph-config' && req.method === 'GET') {
      const app = await authorizedBoardApp(req, env, new URL(req.url).searchParams.get('app'));
      if (app instanceof Response) return app;
      return Response.json({ desmosApiKey: env.DESMOS_API_KEY || null, imageGeneration: env.LEGACY_IMAGE_GENERATION === 'true' }, { headers: { 'Cache-Control': 'no-store' } });
    }
    if (path === '/api/learn/photos' && req.method === 'GET') {
      const url = new URL(req.url);
      const app = await authorizedBoardApp(req, env, url.searchParams.get('app'));
      if (app instanceof Response) return app;
      try { return Response.json({ photos: await searchPexels(env, url.searchParams.get('query') || '') }, { headers: { 'Cache-Control': 'no-store' } }); }
      catch (error) { return Response.json({ error: error.message }, { status: 400 }); }
    }
    if (path === '/api/learn/image' && req.method === 'POST') {
      // Legacy image generation (gpt-image-1, shut down by OpenAI 2026-10-23; owner 2026-10-23) is off unless LEGACY_IMAGE_GENERATION is exactly 'true'.
      // The flag is set in no wrangler config or secret. Refused first: no session read, provider call, allowance or usage record.
      if (env.LEGACY_IMAGE_GENERATION !== 'true') return Response.json({ error: 'Generating images is not available right now. You can still search for a photo.', code: 'image_generation_unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
      let body; try { body = await req.json(); } catch { return Response.json({ error: 'Invalid JSON' }, { status: 400 }); }
      const access = await authorizedBoardApp(req, env, body?.app);
      if (access instanceof Response) return access;
      const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
      if (!prompt || prompt.length > 1000) return Response.json({ error: 'Provide an image prompt under 1000 characters.' }, { status: 400 });
      // Paid: only the learner's explicit confirmation starts it.
      const refused = paidRefusal(body); if (refused) return refused;
      if (!env.OPENAI_API_KEY) return Response.json({ error: 'Image generation is not configured on this environment.' }, { status: 503 });
      const spendRefused = await paidSubmissionRefusal(env); if (spendRefused) return spendRefused;
      const upstream = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'gpt-image-1', prompt, size: '1024x1024', quality: 'low', n: 1 }),
        signal: AbortSignal.timeout(120000),
      });
      // Usage accounting (ledger bypass): a documented estimate, never settled spend (learn-usage-estimates.js).
      await recordMedia(env, { provider: 'openai', model: 'gpt-image-1', ok: upstream.ok, estimateMicros: imageEstimate(prompt), price: ESTIMATE_PRICE });
      if (!upstream.ok) return Response.json({ error: `Image generation unavailable (${upstream.status})` }, { status: 502 });
      const result = await upstream.json();
      const encoded = result.data?.[0]?.b64_json;
      if (!encoded) return Response.json({ error: 'The provider returned no image.' }, { status: 502 });
      return Response.json({ image: `data:image/png;base64,${encoded}` }, { headers: { 'Cache-Control': 'no-store' } });
    }
    if (path === '/api/learn/scene') return sceneFetch(req, env);
    if (path === '/api/learn/video') return videoFetch(req, env);
    // Canvas asks the Learn router below does not take: multipart (no canvas attachments yet) or the legacy Agent panels' /api/ask (live small-cp).
    const refused = await refuseCanvasAsk(req);
    if (refused) return refused;
    if (env.SUBSCRIPTION_ONLY === 'true' && req.method === 'POST' && (path === '/api/ask' || /\/learn-course$/.test(path))) {
      let action; try { action = (await req.clone().json()).action; } catch {}
      if (path === '/api/ask') return Response.json({ error: 'Subscription-only dev mode: use Learn chat. This action is not connected to the subscription yet.' }, { status: 503 });
      const courseRefused = subscriptionCourseRefusal(env, action);
      if (courseRefused) return courseRefused;
    }
    if (env.SUBSCRIPTION_ONLY === 'true' && req.method === 'POST' && ['/api/learn/ask', '/api/learn/selection'].includes(path) && !req.headers.get('content-type')?.includes('application/json')) return Response.json({ error: 'Attachments are not connected to the subscription yet. No API fallback.' }, { status: 503 });
    // JSON, or multipart when the composer's + attached a file: both stay on
    // this dev worker (a multipart ask used to fall through to the live one).
    // Any other body type ends here too: proxied, live small-cp would answer it on the live D1.
    const learnAskType = req.headers.get('content-type') || '';
    if (['/api/learn/selection', '/api/learn/ask'].includes(path) && req.method === 'POST') {
      if (!learnAskType.includes('application/json') && !learnAskType.includes('multipart/form-data')) return Response.json({ error: 'Send a Learn question as JSON or multipart form data.' }, { status: 415 });
      let body;
      try { body = learnAskType.includes('multipart/form-data') ? JSON.parse((await req.clone().formData()).get('body') || '{}') : await req.clone().json(); } catch { return Response.json({ error: 'Invalid request body' }, { status: 400 }); }
      if (body.scope?.app?.startsWith('repo-')) {
        const target = new URL(req.url); target.pathname = `/api/repositories/${body.scope.app}/ask`;
        return repositoriesFetch(new Request(target, req), env, ctx);
      }
      {
        const access = await authorizedBoardApp(req, env, body.scope?.app, body.scope?.pending);
        if (access instanceof Response) return access;
        const liveRefused = refuseLiveLearnAsk(access);
        if (liveRefused) return liveRefused;
        const ownerRefused = subscriptionOwnerRefusal(env, access);
        if (ownerRefused) return ownerRefused;
        return apiAsk(req, env, ctx, { email: access.email, org: access.org, orgName: access.orgName }, 'learn', access.kind === 'canvas' ? canvasAskSeam(env, access) : undefined);
      }
    }
    if (path === '/api/learn/tts' && req.method === 'POST') {
      let body; try { body = await req.json(); } catch { return Response.json({ error: 'Invalid JSON' }, { status: 400 }); }
      if (!body?.text || typeof body.text !== 'string' || body.text.length > 4000) return Response.json({ error: 'Provide narration text under 4000 characters.' }, { status: 400 });
      const access = await authorizedBoardApp(req, env, body.app);
      if (access instanceof Response) return access;
      // The narrator is paid: only the learner's explicit confirmation starts it. One voice for every spoken path (narration-voice.js).
      const refused = paidRefusal(body); if (refused) return refused;
      if (!env.ELEVENLABS_API_KEY) return Response.json({ error: 'Narration audio is not configured on this environment.' }, { status: 503 });
      // Same 20 s limit as the Tutor's voice: a stuck provider ends in a clear error the learner can retry, never an endless wait.
      let upstream;
      try { upstream = await speakNarration(env, body.text, { fetch, signal: AbortSignal.timeout(20000) }); }
      catch (error) { return error?.name === 'TimeoutError' ? Response.json({ error: 'Narration audio timed out. Try again.' }, { status: 504 }) : Response.json({ error: 'Narration audio unavailable.' }, { status: 502 }); }
      if (isPaidSpendReply(upstream)) return upstream;
      if (!upstream.ok) return Response.json({ error: 'Narration audio unavailable.' }, { status: 502 });
      return new Response(upstream.body, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } });
    }
    // The learner can speak an answer instead of typing it; the transcript is
    // shown before anything is graded, so a misheard word can be corrected.
    if (path === '/api/learn/transcribe' && req.method === 'POST') {
      const form = await req.formData().catch(() => null);
      const clip = form?.get('audio');
      if (!clip || typeof clip === 'string') return Response.json({ error: 'Attach a recording to transcribe.' }, { status: 400 });
      if (clip.size > 20 * 1024 * 1024) return Response.json({ error: 'That recording is too long; keep it under two minutes.' }, { status: 400 });
      const access = await authorizedBoardApp(req, env, form.get('app'));
      if (access instanceof Response) return access;
      // Speak answer dictation is outside O-8 (resolved 2026-10-29 for Explain-back voice notes only, which transcribe through
      // learn-media.js openaiTranscriber at assessment): this route keeps answering not configured, whatever TRANSCRIBE_ENABLED says.
      return Response.json({ error: 'Speech to text is not configured on this environment.' }, { status: 503 });
    }
    // Voice Mode: the Scribe token and the Tutor's spoken words (docs/features/voice-tutor-mvp.md §5).
    if (path.startsWith('/api/learn/voice/')) { const voiced = await voiceRoute(path, req, env); if (voiced) return voiced; }
    if (path === '/api/learn/paper') return paperFetch(req, env);
    if (path === '/api/learn/media') return mediaFetch(req, env);
    if (path === '/api/learn/moment-feedback') return momentFeedback(req, env);
    if (path === '/api/learn/video-gone') return videoGone(req, env);
    if (path === '/api/learn/wiki') return wikiArticle(req, env);
    // Professor Next Steps on the learner's own canvas (learn-next-steps-routes.js): its own mount; null for any other path.
    { const steps = await ownedNextStepsRoute(path, req, env); if (steps) return steps; }
    // Submitted attempts and their assessments (learn-migrations/0026): the signed-in learner's own records only.
    if (path.startsWith('/api/learn/tutor/attempts')) { const attempted = await attemptRoute(path, req, env); if (attempted) return attempted; }
    // Card feedback (R1, learn-migrations/0036): the signed-in owner's private rating of a generated card.
    if (path === '/api/learn/card-feedback') { const rated = await cardFeedbackRoute(path, req, env); if (rated) return rated; }
    // The learner's Depth (per canvas) and Auto-suggest (learn-migrations/0037): their own settings only.
    if (path === '/api/learn/user-settings') return userSettingsRoute(path, req, env);
    // Personal Tutor controls and goals (learn-migrations/0025): the signed-in learner's own state only.
    if (path === '/api/learn/coaching') return coachingRoute(path, req, env);
    // The Tutor's codebase goals and source drift (learn-codebase-source-map.js): the learner's own canvas, no model, no execution.
    if (path === '/api/learn/codebase') return codebaseRoute(path, req, env);
    // Rehearsal of a connected repository (learn-rehearsal.js): the owner's own canvas; 404 where REPOSITORY_REHEARSALS is not bound (production).
    if (path === '/api/learn/rehearsal') return rehearsalRoute(path, req, env);
    // The Run card's sandbox session (learn-rehearsal.js runRoute): start, run a cell, poll, log, stop; same owner-only canvas, same 404 where unbound.
    if (path === '/api/learn/run') return runRoute(path, req, env);
    // Home answers, in place, from the signed-in user's own library (learn-home-ask.js); never the old apps agent.
    if (path === '/api/learn/home-ask') return homeAskFetch(req, env);
    // A learner's derived Progress for one goal (learn-progress.js): their own records only, no model call.
    if (path === '/api/learn/progress') return progressRoute(path, req, env);
    // Canvas comments (docs/features/canvas-comments.md): the member family and a publication's public family.
    if (path.startsWith('/api/learn/c/') || path.startsWith('/api/learn/comments/') || /^\/api\/learn\/boards\/shared\/[^/]+\/comments(\/|$)/.test(path)) { const comments = await canvasCommentsRoute(path, req, env); if (comments) return comments; }
    // Saved and shared canvas boards (docs/features/canvas-sharing.md). Before
    // the exact /api/learn/board route, which generates explanations.
    // The canvas header's repository and fork history for this viewer (learn-provenance.js).
    if (path.startsWith('/api/learn/provenance/')) { const provenance = await provenanceRoute(path, req, env); if (provenance) return provenance; }
    // Durable file-conversion jobs and the converter's callbacks (docs/features/canvas-file-imports.md section 5).
    if (path.startsWith('/api/learn/cad/')) return cadRoute(path, req, env);
    // /explain v2 jobs (explain-job.js): 404 unless EXPLAIN_V2_ENABLED is 'true'.
    if (path.startsWith('/api/learn/explain/')) { const explained = await explainRoute(path, req, env); if (explained) return explained; }
    // Tutor R4 roadmap (roadmap-routes.js): 404 unless ROADMAP_ENABLED is 'true'. The deps wire the injected interfaces (source read, planning kick, compose, source refs).
    if (path.startsWith('/api/learn/roadmap')) { const roadmap = await roadmapRoute(path, req, env, roadmapDeps(env, ctx)); if (roadmap) return roadmap; }
    // /animation jobs (animation-job.js, AN-05): 404 unless ANIMATION_ENABLED is 'true'.
    if (path.startsWith('/api/learn/animation/')) { const animated = await animationRoute(path, req, env); if (animated) return animated; }
    if (path.startsWith('/api/learn/whiteboard/')) { const drawn = await whiteboardRoute(path, req, env); if (drawn) return drawn; }
    // /motion Manim style jobs (manim-job.js; owner 2026-12-03): 404 unless MANIM_ENABLED is 'true'.
    if (path.startsWith('/api/learn/manim/')) { const manim = await manimRoute(path, req, env); if (manim) return manim; }
    if (path.startsWith('/api/learn/code-runs')) { const codeRun = await inlineCodeRoute(path, req, env); if (codeRun) return codeRun; }
    // IMG-01 durable image generation jobs (image-jobs.js): no new job unless IMAGE_GENERATE_ENABLED is 'true'.
    if (path.startsWith('/api/learn/image-jobs')) { const imageGen = await imageJobsRoute(path, req, env); if (imageGen) return imageGen; }
    if (path.startsWith('/api/learn/files/image-edits')) { const imageJobs = await inlineImageJobsRoute(path, req, env); if (imageJobs) return imageJobs; }
    if (path.startsWith('/api/learn/files/')) { const jobs = await fileJobsRoute(path, req, env); if (jobs) return jobs; }
    if (path.startsWith('/api/learn/boards/')) { const boards = await learnBoardsRoute(path, req, env); if (boards) return boards; }
    // Imported file sources (canvas-file-imports.md section 4.2); null for /api/learn/files paths it does not own (the JOBS routes).
    if (path.startsWith('/api/learn/files')) { const files = await filesFetch(req, env); if (files) return files; }
    // The owner's browser-extracted text of a source (learn-file-text.js; canvas-file-imports.md section 10).
    if (path.startsWith('/api/learn/cad/')) return cadRoute(path, req, env);
    if (path.startsWith('/api/learn/files/')) { const text = await fileTextFetch(req, env); if (text) return text; }
    // Canvas references: the picker and a canvas's links and backlinks (canvas-refs.js).
    if (canvasRefsRoute(path)) return canvasRefsFetch(req, env);
    // Public creator profiles, Explore's creator row and creator search (docs/features/creator-profile.md).
    if (path.startsWith('/api/learn/creators')) { const creators = await creatorsRoute(path, req, env); if (creators) return creators; }
    // Canvas Stars (docs/features/stars.md): remove my own star by canonical reference. Starring itself rides the link routes above.
    if (path === '/api/learn/stars' || path.startsWith('/api/learn/stars/')) { const stars = await starsRoute(path, req, env); if (stars) return stars; }
    if (path === '/api/learn/search') return canvasSearch(req, env);
    // The Learn canvas's bug / idea button (docs/features/learn-feedback.md).
    if (path === '/api/learn/feedback') return feedbackFetch(req, env);
    // Learn Artifact Generation v1: a / command's validated canvas block
    // (docs/features/learn-artifact-generation.md).
    // Both refuse a non-owner in subscription mode after their own authorization.
    if (path === '/api/learn/artifact') return artifactFetch(req, env);
    // The collapsed Explanation card's summary: one small model call (explanation-summary.js), authorized like the artifact route.
    if (path === '/api/learn/explanation-summary') return explanationSummaryRoute(path, req, env);
    // The card's spoken add-on (explanation-audio.js): its script right after the card is delivered, its voice on the first Play.
    if (audioRoute(path)) return explanationAudioRoute(path, req, env);
    // The inline AI editor (docs/features/inline-ai-editor.md): JEV routing, the streamed note or edit, and its telemetry.
    if (path === '/api/learn/inline/route') return inlineRouteFetch(req, env);
    if (path === '/api/learn/inline/decide') return inlineDecideFetch(req, env);
    // CR-1: the chat line's capability route decision, before the turn is sent (chat-capability-route.js).
    if (path === '/api/learn/chat/route') return chatRouteFetch(req, env);
    // Create as card (owner 2026-11-13): whether a finished reply is worth offering as a written /explain card (chat-keep-route.js).
    if (path === '/api/learn/chat/keep') return chatKeepFetch(req, env);
    if (path === '/api/learn/inline/evidence') return inlineEvidenceFetch(req, env);
    if (path === '/api/learn/inline/generate') return inlineGenerateFetch(req, env);
    if (path === '/api/learn/inline/telemetry') return inlineTelemetryFetch(req, env);
    if (path === '/api/learn/board') return boardFetch(req, env);
    if (path === '/aws') return Response.redirect(new URL('/apps', req.url), 302);
    if (path.startsWith('/api/byoc/')) return byocFetch(req, env, { apiCode, signerCode, permissionsCode, grantsCode });
    // /c/<board id> (a member's canvas) and /i (an invitation, its token only ever in the fragment): never cached, and
    // never a Referer (docs/features/canvas-comments.md C2).
    if (path === '/i' || /^\/c\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(path)) {
      return new Response(SHELL, { headers: { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
    }
    // /b/<token> is a shared board, /e/<token> a canvas published to Explore (docs/features/explore-publish.md): served to
    // anyone, the page decides what they may see. /@<handle> is a creator's public profile (docs/features/creator-profile.md).
    if (path === '/apps' || path === '/dash' || path === '/chat' || path === '/members' || path === '/library' || path === '/explore' || path === '/owner/telemetry' || path.startsWith('/apps/') || /^\/[be]\/[A-Za-z0-9_-]{20,64}$/.test(path) || EMBED_SHELL.test(path) || /^\/@[A-Za-z0-9_]{1,40}$/.test(path)) {
      return new Response(SHELL, {
        headers: { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
    if (path.startsWith('/static/') || path.startsWith('/audio/') || path.startsWith('/lesson-assets/') || path.startsWith('/mascot/') || path.startsWith('/landing/') || path === '/favicon.svg' || path.startsWith('/icon-') || path === '/apple-touch-icon.png') {
      return env.ASSETS.fetch(req);
    }
    // A page Landing does not have is its 404 page. The barrier allows no page besides /, which Landing
    // serves, so such a request never needs production.
    if (isPublicPageRequest(req)) {
      return new Response(req.method === 'HEAD' ? null : SUPPORT, {
        status: 404,
        headers: { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
      });
    }
    // Production small-cp gets only allowlisted reads and sign-in; everything else is a 403 here
    // (dev-forwarding.js, P0-B). The dev request URL is kept so sign-in links and cookies stay on the dev host.
    return forwardToProduction(req, env);
  },
};
