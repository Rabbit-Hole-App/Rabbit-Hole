// Rabbit Hole production release job (docs/features/prod-release.md). Approved by hand, one exact commit at a time.
//   node scripts/prod-release.mjs prepare --sha <40-hex sha> --runs <file from verify-evidence.mjs runs>
//   node scripts/prod-release.mjs release --sha <sha> --build <hash> --approve "RELEASE <sha> <hash>"
// prepare builds locally and makes no network call. release deploys rabbit-hole-cp, then rabbit-hole-app.
// It never applies a migration: a pending one is a blocker.
// MVP fast path (owner policy 2026-11-03, CLAUDE.md#mvp-fast-path): `prepare --mvp` takes the MVP preview record that
// scripts/mvp-fast-path.mjs wrote in place of the dev deploy, the gate and the fast-e2e and verify runs. It is never implicit.
import { execFileSync, execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, appendFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOURCES, MASTER_SQL, expectedSchema, schemaDiff, schemaOf, mainMigrationDiff } from './schema-check.mjs';
import { notReusableBetween } from './dev-deploy.mjs';
import { runBlockers } from './verify-evidence.mjs';
import { ATTESTABLE, FAST, attestedRunBlockers } from './gate-attest.mjs';
import { MVP_BANNER, checkRecovery, mvpSummary, mvpVerdict } from './mvp-fast-path.mjs';

// Production hold (owner, 2026-10-07; lifted by the owner in Home's session 2026-10-09). While true, `release` exits
// here before any remote call. Setting it again is a reviewed change to this line, never an environment variable or a flag.
export const HOLD = false;

export const ACCOUNT = 'c08d3dbdc53a3afd3cb09a536ac42318';
const CONFIG = 'wrangler.rabbit-hole-prod.jsonc';
export const SECRETS = {
  // USAGE_PLATFORM_DAY_USD: the daily model spend cap. Spend is enforced on both workers (no SMALL_ENV there), and with
  // no cap every paid call is refused (cap_unset): Learn chat, the inline editor's routing and notes, voice and images.
  'rabbit-hole-cp': { required: ['MASTER_KEY', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET', 'RESEND_API_KEY', 'USAGE_PLATFORM_DAY_USD'] },
  'rabbit-hole-app': {
    // MOTION_ORCHESTRATOR_TOKEN: the bearer shared with rabbit-hole-motion-orchestrator, which also signs each job's hold (owner activation GO, 2026-10-21).
    required: ['ANTHROPIC_API_KEY', 'ANTHROPIC_WORKSPACE_ID', 'TYPESAFE_API_KEY', 'ELEVENLABS_API_KEY', 'SCENE_WORKER_TOKEN', 'USAGE_PLATFORM_DAY_USD', 'MOTION_ORCHESTRATOR_TOKEN'],
    forbidden: ['RESEND_API_KEY', 'GOOGLE_CLIENT_SECRET', 'GITHUB_CLIENT_SECRET', 'MASTER_KEY'],
  },
};
// The secret gaps that refuse a release, from one worker's secret names: a required one missing, a forbidden one set.
export const secretBlockers = (worker, names) => [
  ...SECRETS[worker].required.filter(n => !names.includes(n)).map(n => `${worker} is missing secret ${n}`),
  ...[...NEVER_ON_PRODUCTION, ...(SECRETS[worker].forbidden || [])].filter(n => names.includes(n)).map(n => `${worker} must not have secret ${n}`),
];
// Dev-only sign-in: the test bypass, the mock OAuth and the dev Access bridge (dev-access.js) must never be configured here.
export const NEVER_ON_PRODUCTION = ['REHEARSAL_PIN_COMMIT', 'TEST_BYPASS_SECRET', 'SMALL_TEST_BYPASS', 'OAUTH_MOCK', 'DEV_TEST_BYPASS', 'ACCESS_AUD', 'ACCESS_TEAM_DOMAIN', 'ACCESS_ALLOWED_EMAILS', 'ACCESS_HOST', 'ACCESS_SMOKE_CLIENT_ID'];
// The production build (rabbit-hole-production.md): never the dev/review tools or BYOC.
export const BUILD_ENV = {
  VITE_RABBIT_HOLE: 'true',
  // The rehearsal feature ships ON (Reviewer 2026-11-16 12:10): the Tutor flow, the Run card, the section rows and the Start-from-GitHub canvas destination
  // (start-run.js). The code-explain route follows the server's CODE_EXPLAIN_ENABLED. rehearsal-flag.js builds it in only for '1'.
  VITE_REHEARSAL_TRIGGER: '1',
  // /motion (owner activation GO, 2026-10-21): the production orchestrator and renderer serve it.
  VITE_MOTION: 'true',
  // Explain-back durable attempts, voice notes, Sketch panel and Tutor review (owner GO required to release; plan 2026-10-30).
  VITE_EXPLAIN_BACK: 'true',
  // /interactive's blueprint cards (owner production GO 2026-12-02): the browser side of INTERACT_BLUEPRINT_LIMITS=off (wrangler.rabbit-hole-prod.jsonc), so a card's Program of up to
  // 65,536 bytes opens and runs (packages/web/src/interact-blueprint-limits.js). It stays with the server setting: cards made with it are over 16,384 bytes.
  VITE_INTERACT_BLUEPRINT_LIMITS: 'off',
  VITE_NOTEBOOK_ORIGIN: 'https://rabbit-hole-canvas-notebook.tryrabbithole.workers.dev',
  VITE_LESSON_NOTEBOOK_ORIGIN: 'https://rabbit-hole-notebook.tryrabbithole.workers.dev',
  // Usage analytics (docs/features/usage-analytics.md, owner brief 2026-11-02): PostHog project "Rabbit Hole Project" (644462), US
  // ingestion. A project token is public and ingestion-only; a personal API key (phx_) never belongs in a build.
  VITE_POSTHOG_TOKEN: 'phc_ykxvTux7kQCENNHPpbW9NqErJc57DkcW3YNs3f9jwqN2',
  VITE_POSTHOG_HOST: 'https://us.i.posthog.com',
  VITE_ANALYTICS_ENV: 'production',
};
// Stripped from the shell before the production build: the dev and review tools. Production offers /motion through its own
// flag (VITE_MOTION, above), never the development ones.
export const DEV_ONLY_ENV = ['VITE_COACHING_DEV', 'VITE_BYOC_DEV', 'VITE_MOTION_DEV'];

const SHA = /^[0-9a-f]{40}$/;

export function parseArgs(argv) {
  const [command, ...rest] = argv;
  const opts = { command };
  for (let i = 0; i < rest.length; i += 2) {
    if (rest[i] === '--mvp') { opts.mvp = true; i--; continue; } // the one flag without a value
    if (!rest[i]?.startsWith('--') || rest[i + 1] === undefined) throw new Error(`bad argument ${rest[i]}`);
    opts[rest[i].slice(2)] = rest[i + 1];
  }
  return opts;
}

// A green dev deployment: a line in the dev-deploy record with this exact sha, gates and smoke both passed. Or (owner,
// 2026-10-09, option a) a reused gate: this sha's smoke passed, and its base G (app_gate_sha) has its own full-gate,
// smoke-passed line with the same page build and Worker bundle, and G is an ancestor of this sha. The byte-identical
// build is what makes G's gate cover what ships. Or (owner, 2026-10-21, "drop for UI only") the build differs and
// uiOnly(G, sha) finds every change since G UI-only (dev-deploy.mjs notReusable with the Worker graph), checked here
// again on the release tree rather than taken from the record.
// Provenance (r34 audit): every line used must name the commit's own tree, its page build and Worker bundle, the gate
// record it passed on (gate_digest), the run that deployed it and the dev version it became.
// Item 1: a row whose gate took stages from the exact-SHA fast-e2e run says so in `attested` ({ run, sha, stages }), and prepare
// accepts both paths. The attestation must name this commit, a numeric run, and only stages gate-attest.mjs lets fast-e2e cover
// (never the unit run, the bundle checks or any stack-app, journey or tutor stage); checkPrepare checks the run itself.
const attestedOk = r => r.attested === undefined || (SHA.test(r.attested?.sha || '') && r.attested.sha === r.sha && /^\d+$/.test(String(r.attested.run))
  && Array.isArray(r.attested.stages) && r.attested.stages.length > 0 && r.attested.stages.every(s => s in ATTESTABLE));
const proven = (r, treeOf) => SHA.test(r.tree || '') && r.tree === treeOf(r.sha) && /^[0-9a-f]{16}$/.test(r.gate_digest || '')
  && r.build && r.bundle && r.version && r.run && attestedOk(r);
export function greenDevDeploy(sha, recordText, { isAncestor = () => false, treeOf = () => null, uiOnly = () => false } = {}) {
  const rows = recordText.split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  const full = s => rows.findLast(r => r.sha === s && r.gates === 'pass' && r.smoke === 'pass' && proven(r, treeOf)) || null;
  if (full(sha)) return full(sha);
  const reused = rows.findLast(r => r.sha === sha && r.gates === 'reused' && r.smoke === 'pass' && SHA.test(r.app_gate_sha || '') && proven(r, treeOf));
  const g = reused && full(reused.app_gate_sha);
  return g && isAncestor(g.sha, sha) && ((reused.build === g.build && reused.bundle === g.bundle) || uiOnly(g.sha, sha)) ? reused : null;
}

const dirty = changes => `refused: the tracked tree has changes${changes ? `:\n${changes}` : ''}`;

// runs: verify-evidence.mjs runs output for this sha. OPS-04: a green dev deploy, gated or reused, is not enough on its own.
// mvp (prepare --mvp, owner policy 2026-11-03): the MVP preview record stands in for the dev deployment, the gate and the runs.
// Off by default. The commit, main, HEAD and clean-tree checks apply either way, and the owner must have allowed this exact
// commit (mvpAllowedSha: the repository variable MVP_ALLOWED_SHA in the workflow, set by the owner per release), and the record's
// recovery branch must still exist with a tip that contains the commit (recoveryCheck: checkRecovery over the local refs).
export function checkPrepare({ sha, onMain, devRecord, runs, head, clean, changes, isAncestor, treeOf, uiOnly, mvp = false, mvpAllowedSha, recoveryCheck }) {
  if (!SHA.test(sha || '')) return 'refused: --sha must be a full 40-character commit sha';
  if (!onMain) return `refused: ${sha} is not on origin/main (git fetch origin main first)`;
  if (mvp && mvpAllowedSha !== sha) return `refused: --mvp needs the owner's allowance for this exact commit: MVP_ALLOWED_SHA must equal ${sha} (the repository variable in the workflow; by hand pass --mvp-allowed-sha ${sha})`;
  const v = mvp && mvpVerdict(devRecord, sha, treeOf, recoveryCheck);
  if (v?.error) return `refused: ${sha} has no acceptable MVP preview record: ${v.error}`;
  if (!mvp && !greenDevDeploy(sha, devRecord, { isAncestor, treeOf, uiOnly })) return `refused: no green dev deployment with provenance (tree, build, bundle, gate digest, run, version) is recorded for ${sha}`;
  const ci = mvp ? [] : runBlockers(runs, sha);
  if (ci.length) return `refused: ${sha} needs a successful fast-e2e and verify run of this exact commit; a gate, its own or reused, never stands in for them:\n- ${ci.join('\n- ')}`;
  const green = !mvp && greenDevDeploy(sha, devRecord, { isAncestor, treeOf, uiOnly });
  const att = green?.attested && attestedRunBlockers([{ run: String(green.attested.run) }], runs?.runs?.[FAST], sha);
  if (att?.length) return `refused: the gate of ${sha} took stages from a fast-e2e run that does not stand: ${att.join('; ')}`;
  if (head !== sha) return `refused: HEAD is ${head}, check out ${sha} first`;
  if (!clean) return dirty(changes);
  return null;
}

export function checkRelease({ hold, sha, build, approve, prepared, head, clean, changes }) {
  if (hold) return 'HOLD: production release is disabled. Lifting the hold is a reviewed change to HOLD in scripts/prod-release.mjs.';
  if (!SHA.test(sha || '')) return 'refused: --sha must be a full 40-character commit sha';
  if (!build) return 'refused: --build is required';
  if (approve !== `RELEASE ${sha} ${build}`) return `refused: --approve must be exactly "RELEASE ${sha} ${build}"`;
  if (!prepared) return `refused: ${sha} was never prepared (run prepare first)`;
  if (prepared.sha !== sha || prepared.build !== build) return `refused: the prepared build for ${sha} is ${prepared.build}, not ${build}`;
  if (prepared.mvp && (prepared.mvp.broad_ci !== 'bypassed' || prepared.mvp.release_gate !== 'bypassed' || !prepared.mvp.recovery?.branch)) return 'refused: the prepared MVP record does not say broad CI and the release gate were bypassed, or names no recovery branch; prepare again';
  if (head !== sha) return `refused: HEAD is ${head}, not ${sha}`;
  if (!clean) return dirty(changes);
  return null;
}

// The schema preflight (r34 audit): both databases must hold exactly the schema the repository builds - every table,
// index and column, not "the first table of each migration" - and the main D1's d1_migrations must name exactly the
// repository's migration files. Learn migrations are untracked by wrangler; schema identity is their identity
// (scripts/schema-check.mjs). -> blocker lines, [] when ready.
export function schemaBlockers({ mainFiles, mainApplied, mainLive, learnLive, expected }) {
  const out = [];
  for (const d of mainMigrationDiff(mainFiles, mainApplied)) out.push(`rabbit-hole-prod migrations: ${d}`);
  for (const d of schemaDiff(expected.main, mainLive)) out.push(`rabbit-hole-prod schema: ${d}`);
  for (const d of schemaDiff(expected.learn, learnLive)) out.push(`rabbit-hole-learn-prod schema: ${d}`);
  if (out.length) out.push('each migration needs the owner\'s GO; this job never applies one');
  return out;
}

// What production serves: the newest deployment of a Worker, one version at 100%, and the release it carries. A
// deployment made by a secret change keeps the code of the one before it, so the release is read from there.
// -> { version, sha12 } | { error }.
export function servedRelease(deployments) {
  const top = deployments[0];
  if (!top) return { error: 'no deployment' };
  if (top.versions.length !== 1 || top.versions[0].percentage !== 100) return { error: 'a split rollout' };
  for (const d of deployments) {
    const sha12 = d.annotations?.['workers/message']?.match(/\brelease ([0-9a-f]{12})\b/)?.[1];
    if (sha12) return { version: top.versions[0].version_id, sha12 };
    if (d.annotations?.['workers/triggered_by'] !== 'secret') break;
  }
  return { version: top.versions[0].version_id, sha12: null };
}

// Release only the newest main commit, only forward, and only over one consistent cp/app pair (r34 audit: a stale
// candidate, a re-run of an old workflow, never overwrites a newer release). -> null | { noop } | refusal string.
// clientFeatures(sha) -> the Animation client features that tree declares (packages/web/src/animation3d/capabilities.js), or null when unreadable.
export function checkCandidate({ sha, mainTip, cp, app, isAncestor, clientFeatures = () => null }) {
  if (sha !== mainTip) return `refused: ${sha.slice(0, 12)} is stale: origin/main is now ${mainTip.slice(0, 12)}, whose own run releases it`;
  for (const [name, s] of [['rabbit-hole-cp', cp], ['rabbit-hole-app', app]]) if (s.error) return `refused: ${name}: ${s.error}; restore one released version pair first`;
  if (cp.sha12 !== app.sha12) return `refused: production is split (rabbit-hole-cp serves ${cp.sha12 ?? 'an unnamed version'}, rabbit-hole-app ${app.sha12 ?? 'an unnamed version'}); restore one released pair first`;
  if (!cp.sha12) return 'refused: production serves a version no release named (a hand deploy?); this job cannot tell forward from backwards. Restore a released pair with wrangler rollback first';
  if (cp.sha12 && sha.startsWith(cp.sha12)) return { noop: `${sha.slice(0, 12)} is already released` };
  if (cp.sha12 && !isAncestor(cp.sha12, sha)) return `refused: production serves ${cp.sha12}, which is not an ancestor of ${sha.slice(0, 12)} (never release backwards)`;
  // Animation tube scenes need the client and the server to agree (owner 2026-11-02): a release that stops declaring what production's build does would
  // leave every stored tube scene unreadable (the server answers 409 version_unavailable), going forward as much as a rollback would.
  const served = clientFeatures(cp.sha12), next = clientFeatures(sha), lost = (served ?? []).filter(f => !(next ?? []).includes(f));
  if (lost.length) return `refused: production serves ${cp.sha12}, whose Animation client declares ${lost.join(', ')}, and ${sha.slice(0, 12)} does not: stored scenes that use it would stop opening. Roll forward with the feature, never without it`;
  return null;
}

// The signed-out production smoke (docs/features/prod-release.md step 4). GET only, no session, no model call.
// The served page must name a module entry that exists in the build just deployed: the new version is the one serving.
export const SMOKE_ORIGIN = 'https://digrabbithole.com';
export async function smokeOnce(get, builtEntryExists) {
  const results = [];
  const home = await get('/');
  const entry = home.status === 200 ? home.body.match(/<script[^>]*type="module"[^>]*src="([^"]+\.js)"/)?.[1] : null;
  results.push({ check: 'GET / 200 and the new build\'s entry', ok: !!entry && builtEntryExists(entry), got: `${home.status} ${entry ?? 'no entry'}` });
  if (entry) { const s = (await get(entry)).status; results.push({ check: `GET ${entry} 200`, ok: s === 200, got: s }); }
  const login = await get('/login');
  results.push({ check: 'GET /login 302 to /sign-in', ok: login.status === 302 && login.location === `${SMOKE_ORIGIN}/sign-in`, got: `${login.status} ${login.location ?? ''}` });
  for (const [path, want] of [['/a/x', 404], ['/api/me', 401]]) { const s = (await get(path)).status; results.push({ check: `GET ${path} ${want}`, ok: s === want, got: s }); }
  return results;
}
// Bounded: a new version takes ~15-20s to serve everywhere; retry until every check passes or the deadline.
export async function smoke(get, builtEntryExists, { deadlineMs = 120_000, everyMs = 5_000, now = Date.now, sleep = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  const end = now() + deadlineMs;
  for (;;) {
    const results = await smokeOnce(get, builtEntryExists);
    if (results.every(r => r.ok) || now() >= end) return results;
    await sleep(everyMs);
  }
}

// Wrangler's README.md (a "generated at" timestamp) and source maps (sourceRoot names the outdir) differ on every dry
// run, so they are not the build: the same rule as dev-deploy.mjs's bundle hash (run 37966166779).
const NOT_BUILD = rel => rel === 'README.md' || rel.endsWith('.map');

export function hashDirs(dirs) {
  const h = createHash('sha256');
  for (const [label, dir] of dirs) {
    const walk = d => readdirSync(d).sort().flatMap(n => statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]);
    for (const f of walk(dir)) {
      const rel = relative(dir, f).replaceAll('\\', '/');
      if (!NOT_BUILD(rel)) h.update(`${label}/${rel}\0`).update(readFileSync(f)).update('\0');
    }
  }
  return h.digest('hex').slice(0, 16);
}

// ---- CLI ----
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const WEB = join(ROOT, 'packages', 'web'), CP = join(ROOT, 'packages', 'control-plane');
// npm and npx are .cmd files on Windows, which need a shell: there they run as one quoted command line.
const WIN = process.platform === 'win32';
const quote = a => /[\s"'&|<>^]/.test(a) ? `"${a.replaceAll('"', '\\"')}"` : a;
const run = (cmd, args, cwd = ROOT, env = process.env) => {
  const o = { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] };
  const out = WIN && cmd !== 'git' && cmd !== 'node' ? execSync([cmd, ...args].map(quote).join(' '), o) : execFileSync(cmd, args, o);
  return out.trim();
};
const git = (...a) => run('git', a);
const tryGit = (...a) => { try { git(...a); return true; } catch { return false; } };
const isAncestor = (a, b) => tryGit('merge-base', '--is-ancestor', a, b);
const treeOf = s => { try { return git('rev-parse', `${s}^{tree}`); } catch { return null; } };
const revOf = ref => { try { return git('rev-parse', '--verify', '-q', `${ref}^{commit}`); } catch { return null; } };
const clientFeatures = s => { try { return [...git('show', `${s}:packages/web/src/animation3d/capabilities.js`).matchAll(/ANIMATION_CLIENT_FEATURES\s*=\s*Object\.freeze\(\[([^\]]*)\]/g)].flatMap(m => [...m[1].matchAll(/'([a-z_]+)'/g)].map(x => x[1])); } catch { return null; } };
// An unreadable Worker graph (a non-literal dynamic import) is not UI-only.
const uiOnly = (g, s) => { try { return notReusableBetween(g, s, ROOT).outside.length === 0; } catch { return false; } };
// The owner's allowance for an MVP prepare. In the workflow only the repository variable counts (env MVP_ALLOWED_SHA); by hand
// the explicit --mvp-allowed-sha <sha> does too.
export const allowedMvpSha = (opts, env = process.env) => env.GITHUB_ACTIONS === 'true' ? env.MVP_ALLOWED_SHA : (opts['mvp-allowed-sha'] ?? env.MVP_ALLOWED_SHA);
// Shared by every worktree of this clone, never tracked or pushed.
const COMMON = () => resolve(ROOT, git('rev-parse', '--git-common-dir'));
const devRecordPath = opts => opts['dev-record'] || join(COMMON(), 'rabbit-hole-dev-deploys.jsonl');
const stateDir = sha => join(COMMON(), 'rabbit-hole-prod-release', sha);
// A refusal names the changed paths: on the Linux runner a bare "has changes" hid a file-mode change (run 37956890240).
const tree = () => { const changes = git('status', '--porcelain', '--untracked-files=no'); return { head: git('rev-parse', 'HEAD'), clean: changes === '', changes }; };

// Bundle both Workers locally (no upload) and hash them with the built pages.
function bundleHash(sha) {
  const out = stateDir(sha);
  for (const [name, cwd] of [['cp', CP], ['app', WEB]]) {
    rmSync(join(out, name), { recursive: true, force: true });
    run('npx', ['wrangler', 'deploy', '--dry-run', '--config', CONFIG, '--outdir', join(out, name)], cwd);
  }
  return hashDirs([['dist', join(WEB, 'dist')], ['dist-dev', join(WEB, 'dist-dev')], ['cp', join(out, 'cp')], ['app', join(out, 'app')]]);
}

function prepare(opts) {
  const { sha } = opts;
  const record = existsSync(devRecordPath(opts)) ? readFileSync(devRecordPath(opts), 'utf8') : '';
  const runs = (() => { try { return JSON.parse(readFileSync(opts.runs, 'utf8')); } catch { return null; } })();
  const err = checkPrepare({ sha, onMain: SHA.test(sha || '') && tryGit('merge-base', '--is-ancestor', sha, 'origin/main'), devRecord: record, runs, isAncestor, treeOf, uiOnly, mvp: opts.mvp === true, mvpAllowedSha: allowedMvpSha(opts), recoveryCheck: branch => checkRecovery(sha, branch, { rev: revOf, isAncestor }), ...tree() });
  if (err) return fail(err);
  const mvp = opts.mvp === true ? mvpSummary(mvpVerdict(record, sha, treeOf).record) : null;
  if (mvp) console.log(MVP_BANNER);
  const tldraw = process.env.VITE_TLDRAW_LICENSE_KEY
    || (existsSync(join(ROOT, '.env')) && readFileSync(join(ROOT, '.env'), 'utf8').match(/^VITE_TLDRAW_LICENSE_KEY=(.*)$/m)?.[1]?.trim());
  if (!tldraw) return fail('refused: VITE_TLDRAW_LICENSE_KEY is not in the environment or the repo-root .env');
  const env = { ...process.env, ...BUILD_ENV, VITE_TLDRAW_LICENSE_KEY: tldraw };
  for (const k of DEV_ONLY_ENV) delete env[k];
  run('npm', ['run', 'build'], WEB, env);
  run('npm', ['run', 'build', '--', '--outDir', 'dist-dev'], WEB, env);
  console.log(run('node', ['e2e/production-bundle-check.mjs'], WEB, { ...process.env, EXPECT_ANALYTICS: '1' }));
  const build = bundleHash(sha);
  const learn = SOURCES.learn();
  mkdirSync(stateDir(sha), { recursive: true });
  writeFileSync(join(stateDir(sha), 'prepared.json'), JSON.stringify({ sha, build, at: new Date().toISOString(), learn, ...(mvp && { mvp }) }, null, 1));
  console.log(`✓ prepared ${sha} build ${build}`);
  console.log(`  needs on production: main migrations through ${readdirSync(join(CP, 'migrations')).sort().at(-1)}, learn through ${learn.at(-1)}`);
  console.log(`  approval phrase: RELEASE ${sha} ${build}`);
}

async function release(opts) {
  if (HOLD) return fail(checkRelease({ hold: true }), 2);
  const { sha, build, approve } = opts;
  const file = SHA.test(sha || '') ? join(stateDir(sha), 'prepared.json') : '';
  const prepared = file && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  const err = checkRelease({ hold: HOLD, sha, build, approve, prepared, ...tree() });
  if (err) return fail(err);
  if (prepared.mvp) console.log(`${MVP_BANNER} (MVP preview record ${prepared.mvp.digest})`);
  if (bundleHash(sha) !== build) return fail(`refused: the local bundle no longer hashes to ${build}; prepare again`);
  if (process.env.CLOUDFLARE_ACCOUNT_ID !== ACCOUNT) return fail('refused: CLOUDFLARE_ACCOUNT_ID is not the rabbit-hole account');

  // Stale candidate: only the tip of origin/main, only forward, only over one consistent version pair.
  git('fetch', '-q', 'origin', 'main');
  const before = { cp: servedRelease(await deployments('rabbit-hole-cp')), app: servedRelease(await deployments('rabbit-hole-app')) };
  const stale = checkCandidate({ sha, mainTip: git('rev-parse', 'origin/main'), ...before, isAncestor, clientFeatures });
  if (stale?.noop) return console.log(`✓ ${stale.noop}; nothing deployed`);
  if (stale) return fail(stale);

  // Read-only preflight: secrets by name, then the complete schema. Any gap is a blocker; nothing is changed.
  const blockers = [];
  for (const [worker, cwd] of [['rabbit-hole-cp', CP], ['rabbit-hole-app', WEB]]) {
    const names = JSON.parse(run('npx', ['wrangler', 'secret', 'list', '--format', 'json', '--config', CONFIG], cwd)).map(s => s.name);
    blockers.push(...secretBlockers(worker, names));
  }
  const select = (db, sql) => JSON.parse(run('npx', ['wrangler', 'd1', 'execute', db, '--remote', '--json', '--config', CONFIG, '--command', sql], CP))[0].results;
  blockers.push(...schemaBlockers({
    mainFiles: SOURCES.main().filter(f => f.startsWith('migrations/')).map(f => f.slice('migrations/'.length)),
    mainApplied: select('rabbit-hole-prod', 'SELECT name FROM d1_migrations').map(r => r.name),
    mainLive: schemaOf(select('rabbit-hole-prod', MASTER_SQL)), learnLive: schemaOf(select('rabbit-hole-learn-prod', MASTER_SQL)),
    expected: { main: expectedSchema('main'), learn: expectedSchema('learn') },
  }));
  if (blockers.length) return fail(`blocked:\n- ${blockers.join('\n- ')}`);

  // The release receipt: what served before, the D1 Time Travel bookmarks to restore data to (a Worker rollback never
  // restores data), what was deployed, the smoke, and the outcome. Written whatever happens.
  const receipt = { sha, build, run: process.env.GITHUB_RUN_ID ? `${process.env.GITHUB_RUN_ID}.${process.env.GITHUB_RUN_ATTEMPT ?? 1}` : 'local',
    at: new Date().toISOString(), previous: { cp: before.cp.version, app: before.app.version, release: before.cp.sha12 }, bookmarks: {}, deployed: {}, smoke: [], outcome: 'started', ...(prepared.mvp && { mvp: { notice: MVP_BANNER, ...prepared.mvp } }) };
  const save = () => {
    const line = `${JSON.stringify(receipt)}\n`;
    appendFileSync(join(COMMON(), 'rabbit-hole-prod-releases.jsonl'), line);
    if (opts.receipt) writeFileSync(opts.receipt, JSON.stringify(receipt, null, 1));
    console.log(`release receipt: ${line.trim()}`);
  };
  try {
    for (const db of ['rabbit-hole-prod', 'rabbit-hole-learn-prod']) receipt.bookmarks[db] = await bookmark(db);
    const message = `release ${sha.slice(0, 12)} build ${build}`;
    // Matched recovery: whatever was uploaded is rolled back to the previous pair, app first, then the control plane.
    const rollback = async why => {
      receipt.outcome = 'rollback-failed';
      for (const [name, cwd] of [['rabbit-hole-app', WEB], ['rabbit-hole-cp', CP]]) {
        if (!receipt.deployed[name]) continue;
        run('npx', ['wrangler', 'rollback', receipt.previous[name === 'rabbit-hole-cp' ? 'cp' : 'app'], '--config', CONFIG, '--message', `rollback to release ${before.cp.sha12 ?? 'previous'}: ${why}`, '--yes'], cwd);
      }
      const after = { cp: servedRelease(await deployments('rabbit-hole-cp')), app: servedRelease(await deployments('rabbit-hole-app')) };
      receipt.rolled_back_to = { cp: after.cp.version, app: after.app.version };
      if (after.cp.version === before.cp.version && after.app.version === before.app.version) receipt.outcome = 'rolled-back';
      return fail(`✗ ${why}: ${receipt.outcome === 'rolled-back' ? `rolled back to the previous pair (cp ${before.cp.version}, app ${before.app.version})` : 'ROLLBACK DID NOT RESTORE THE PREVIOUS PAIR: see the receipt and docs/features/prod-release.md recovery'}`);
    };
    for (const [name, cwd] of [['rabbit-hole-cp', CP], ['rabbit-hole-app', WEB]]) {
      let out;
      try { out = run('npx', ['wrangler', 'deploy', '--config', CONFIG, '--message', message, '--var', `RELEASE_SHA:${sha}`], cwd); } // CF-1: the worker knows its release (archive records, telemetry); a var, so the bundle hash is untouched
      catch (e) { receipt.deployed[name] = 'unknown'; return await rollback(`${name} upload failed (${e.message.split('\n')[0]})`); }
      receipt.deployed[name] = out.match(/Current Version ID: (\S+)/)?.[1] ?? 'unknown';
    }
    const dist = join(WEB, 'dist-dev'); // what rabbit-hole-app serves (wrangler.rabbit-hole-prod.jsonc assets)
    receipt.smoke = await smoke(httpGet, entry => existsSync(join(dist, entry)));
    if (!receipt.smoke.every(r => r.ok)) return await rollback(`smoke failed: ${receipt.smoke.filter(r => !r.ok).map(r => `${r.check} (got ${r.got})`).join('; ')}`);
    receipt.outcome = 'released';
    console.log(`✓ released ${sha} build ${build}: rabbit-hole-cp ${receipt.deployed['rabbit-hole-cp']}, rabbit-hole-app ${receipt.deployed['rabbit-hole-app']}; smoke passed`);
  } finally { save(); }
}

// Cloudflare API reads (GET only) with the release token.
const cf = async path => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}${path}`, { headers: { Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}` } });
  const j = await r.json().catch(() => ({}));
  if (!j.success) throw new Error(`GET ${path}: ${r.status} ${JSON.stringify(j.errors ?? [])}`);
  return j.result;
};
const deployments = async worker => (await cf(`/workers/scripts/${worker}/deployments`)).deployments;
const bookmark = async name => {
  const [db] = await cf(`/d1/database?name=${name}`);
  return (await cf(`/d1/database/${db.uuid}/time_travel/bookmark`)).bookmark;
};
const httpGet = async path => {
  const r = await fetch(new URL(path, SMOKE_ORIGIN), { redirect: 'manual', headers: { 'User-Agent': 'rabbit-hole-prod-release' }, signal: AbortSignal.timeout(15_000) }).catch(e => ({ status: `error ${e.name}`, headers: new Headers(), text: async () => '' }));
  return { status: r.status, location: r.headers.get('location'), body: r.status === 200 ? await r.text() : '' };
};

function fail(message, code = 1) { console.error(message); process.exitCode = code; }

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let opts;
  try { opts = parseArgs(process.argv.slice(2)); } catch (e) { fail(e.message); }
  if (opts?.command === 'prepare') prepare(opts);
  else if (opts?.command === 'release') await release(opts);
  else if (opts) fail('usage: prod-release.mjs prepare --sha <sha> --runs <file> [--mvp [--mvp-allowed-sha <sha>]] | release --sha <sha> --build <hash> --approve "RELEASE <sha> <hash>" [--receipt <file>]');
}
