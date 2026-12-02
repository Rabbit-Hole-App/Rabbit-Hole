#!/usr/bin/env bash
# Offline dry run of C:/s/spec/release-queue/fallback-14d.sh: npx is replaced by an exported function that runs each --command against an
# in-memory SQLite built from learn-migrations/0022-usage-accounting.sql (main) plus a fixture, and prints it in wrangler's --json shape.
# Nothing reaches Cloudflare. Expected on the fixture: explain_asks 4, moved 2, moved_and_delivered 1, fireworks_step_answered 1.
set -uo pipefail
SCHEMA=$(mktemp); git -C C:/Users/cyudhist/Desktop/workspace/small-parallel show rabbit-hole/main:packages/control-plane/learn-migrations/0022-usage-accounting.sql > "$SCHEMA"
export FB_SCHEMA=$(cygpath -m "$SCHEMA") FB_CALLS=$(cygpath -m "$(mktemp)")
cat > /tmp/fb-sqlite.js <<'JS'
const { DatabaseSync } = require('node:sqlite'); const fs = require('fs');
const db = new DatabaseSync(':memory:'); db.exec(fs.readFileSync(process.env.FB_SCHEMA, 'utf8'));
const now = Math.floor(Date.now() / 1000), d = 86400;
const act = db.prepare("INSERT INTO usage_actions (action_id, user_id, payer, payer_reason, feature, charge_class, period, status, result, started_at) VALUES (?, 'u', 'user', 'signed_in', ?, 'would_charge', '2026-12', ?, ?, ?)");
const att = db.prepare("INSERT INTO usage_attempts (attempt_id, action_id, kind, provider, model, cost_state, status, started_at) VALUES (?, ?, 'generation', ?, ?, 'settled', ?, ?)");
const G = 'gemini-3.5-flash-lite', F = 'accounts/fireworks/models/gpt-oss-120b';
// a1: Gemini answered. a2: Gemini failed, Fireworks answered, card. a3: Gemini failed, Fireworks failed. a4: Gemini answered, validation error.
// a5: 20 days old (outside). a6: an 'artifact' action with only an anthropic step (not the fast chain). a7: a summary with a Fireworks step (other feature).
act.run('a1', 'artifact', 'completed', 'full', now - d); att.run('t1', 'a1', 'google', G, 'settled', now - d);
act.run('a2', 'artifact', 'completed', 'full', now - 2 * d); att.run('t2', 'a2', 'google', G, 'failed', now - 2 * d); att.run('t3', 'a2', 'fireworks', F, 'settled', now - 2 * d);
act.run('a3', 'artifact', 'failed', null, now - 3 * d); att.run('t4', 'a3', 'google', G, 'failed', now - 3 * d); att.run('t5', 'a3', 'fireworks', F, 'failed', now - 3 * d);
act.run('a4', 'artifact', 'completed', 'none', now - 4 * d); att.run('t6', 'a4', 'google', G, 'settled', now - 4 * d);
act.run('a5', 'artifact', 'completed', 'full', now - 20 * d); att.run('t7', 'a5', 'google', G, 'failed', now - 20 * d); att.run('t8', 'a5', 'fireworks', F, 'settled', now - 20 * d);
act.run('a6', 'artifact', 'completed', 'full', now - d); att.run('t9', 'a6', 'anthropic', 'claude', 'settled', now - d);
act.run('a7', 'explanation_summary', 'completed', 'full', now - d); att.run('t10', 'a7', 'fireworks', F, 'failed', now - d);
const sql = process.argv[2]; fs.appendFileSync(process.env.FB_CALLS, sql + '\n');
console.log(JSON.stringify([{ results: db.prepare(sql).all(), success: true }]));
JS
npx() { local sql=""; while [ $# -gt 0 ]; do [ "$1" = --command ] && { sql=$2; shift; }; shift; done; node /tmp/fb-sqlite.js "$sql"; }
export -f npx
bash C:/s/spec/release-queue/fallback-14d.sh; rc=$?
echo "launcher exit $rc; statements run: $(wc -l < "$FB_CALLS")"
rm -f "$SCHEMA" "$FB_CALLS" C:/s/spec/logs/fallback-14d.txt C:/s/spec/logs/.fallback-14d.last.json C:/s/spec/logs/.fallback-14d.fmt.js
