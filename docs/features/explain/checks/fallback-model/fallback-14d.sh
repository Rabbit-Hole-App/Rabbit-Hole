#!/usr/bin/env bash
# READ-ONLY production count for the fallback-model question (owner order 2026-12-02, Task 2 item 4). Prints numbers only.
# For the last 14 days of production: Explain asks in total, asks that moved to the second provider (Fireworks), and of those how many delivered a card.
# Source: the usage ledger in the PRODUCTION Learn D1 rabbit-hole-learn-prod (binding LEARN_DB, packages/web/wrangler.rabbit-hole-prod.jsonc:72):
#   usage_actions (one row per ask; feature 'artifact' = POST /api/learn/artifact, learn-usage.js:47) and usage_attempts (one row per provider step,
#   with provider and model, written at each fast-chain step's reservation, learn-spend-ledger.js:46). Schema: learn-migrations/0022-usage-accounting.sql.
# An Explain ask = an 'artifact' action with an attempt on google or fireworks (the fast chain; production's profile google-low is Gemini, then Fireworks).
# Delivered = the action ended 'completed' with result 'full' (learn-artifact.js:494 writes 'none' only for a validation error): a proxy, not the card itself.
# Every statement passes a guard that refuses anything that is not a single SELECT. No user id, email or content is selected; only counts and model names.
# Credentials are read by NAME from small-deploy/.env and never printed. Output: console and C:/s/spec/logs/fallback-14d.txt (overwritten).
set -uo pipefail
export PATH="/usr/bin:/bin:/mingw64/bin:/c/Users/cyudhist/AppData/Local/Programs/Git/cmd:/c/Program Files/nodejs:$PATH"
ENVF=C:/Users/cyudhist/Desktop/workspace/small-deploy/.env
DB=rabbit-hole-learn-prod
DB_ID=f28417c4-d8ce-448e-8687-cc7bc2edf3a8
LOG=C:/s/spec/logs/fallback-14d.txt
FMT=C:/s/spec/logs/.fallback-14d.fmt.js
OUT=C:/s/spec/logs/.fallback-14d.last.json
mkdir -p C:/s/spec/logs
exec > >(tee "$LOG") 2>&1

CONFIG=""
for WT in C:/s/explain-8878 C:/s/r171-int; do
  [ -f "$WT/packages/web/wrangler.rabbit-hole-prod.jsonc" ] && [ -e "$WT/node_modules/.bin/wrangler" ] && { CONFIG="$WT/packages/web/wrangler.rabbit-hole-prod.jsonc"; WEB="$WT/packages/web"; break; }
done
[ -n "$CONFIG" ] || { echo "RESULT FAIL no worktree with packages/web/wrangler.rabbit-hole-prod.jsonc and node_modules"; exit 2; }
grep -q "\"binding\": \"LEARN_DB\", \"database_name\": \"$DB\", \"database_id\": \"$DB_ID\"" "$CONFIG" || { echo "RESULT FAIL $CONFIG does not bind LEARN_DB to $DB ($DB_ID)"; exit 2; }
[ -f "$ENVF" ] || { echo "RESULT FAIL missing $ENVF"; exit 2; }
val(){ grep -E "^$1=" "$ENVF" | head -1 | cut -d= -f2- | tr -d '\r' | sed -e 's/^"//' -e 's/"$//'; }
export CLOUDFLARE_API_TOKEN="$(val CLOUDFLARE_API_TOKEN)" CLOUDFLARE_ACCOUNT_ID="$(val CLOUDFLARE_ACCOUNT_ID)"
[ -n "$CLOUDFLARE_API_TOKEN" ] && [ -n "$CLOUDFLARE_ACCOUNT_ID" ] || { echo "RESULT FAIL missing Cloudflare key names in $ENVF"; exit 2; }
cd "$WEB" || { echo "RESULT FAIL missing $WEB"; exit 2; }

cat > "$FMT" <<'JS'
const fs = require('fs');
const text = fs.readFileSync(process.argv[2], 'utf8').split(/\r?\n/);
const start = text.findIndex(l => l.startsWith('['));
if (start < 0) { console.log('  (no JSON in the answer) ' + text.join(' ').slice(0, 400)); process.exit(1); }
let sets; try { sets = JSON.parse(text.slice(start).join('\n')); } catch (e) { console.log('  (unreadable JSON) ' + e.message); process.exit(1); }
const rows = sets.flatMap(s => s.results || []);
if (!rows.length) console.log('  (no rows)');
rows.forEach(r => console.log('  ' + Object.entries(r).map(([k, v]) => `${k} ${v}`).join(' | ')));
JS

guard(){
  local s; s=$(printf '%s' "$1" | tr 'A-Z' 'a-z' | tr '\n\r\t' '   ')
  [[ "$s" =~ ^[[:space:]]*select[[:space:]] ]] || { echo "REFUSED (not a SELECT): $1"; return 1; }
  [[ "$s" == *';'* ]] && { echo "REFUSED (semicolon): $1"; return 1; }
  [[ "$s" == *'--'* || "$s" == *'/*'* ]] && { echo "REFUSED (comment): $1"; return 1; }
  if printf '%s' "$s" | grep -qE '(^|[^a-z0-9_])(insert|update|delete|drop|alter|create|replace|pragma|attach|detach|vacuum|reindex|begin|commit|rollback|savepoint|release|truncate|upsert)([^a-z0-9_]|$)'; then echo "REFUSED (write keyword): $1"; return 1; fi
  return 0
}
FAILED=0
q(){ # $1 title, $2 sql
  echo; echo "== $1"
  guard "$2" || { FAILED=$((FAILED + 1)); return; }
  npx wrangler d1 execute "$DB" --remote --config "$CONFIG" --json --command "$2" > "$OUT" 2>&1
  local code=$?
  if [ $code -ne 0 ]; then echo "  QUERY FAILED (exit $code)"; head -c 600 "$OUT" | sed 's/^/  /'; echo; FAILED=$((FAILED + 1)); return; fi
  node "$FMT" "$OUT" || FAILED=$((FAILED + 1))
}

FROM="(CAST(strftime('%s','now') AS INTEGER) - 1209600)"
EXPLAIN="a.feature = 'artifact' AND a.started_at >= $FROM AND EXISTS (SELECT 1 FROM usage_attempts g WHERE g.action_id = a.action_id AND g.provider IN ('google', 'fireworks'))"
MOVED="$EXPLAIN AND EXISTS (SELECT 1 FROM usage_attempts f WHERE f.action_id = a.action_id AND f.provider = 'fireworks')"

echo "== $(TZ='PST8PDT,M3.2.0,M11.1.0' date '+%Y-%m-%d %I:%M %p PT') read-only count on $DB (remote, PRODUCTION; SELECT only; numbers only)"
q "1 the window (UTC)" "SELECT datetime($FROM, 'unixepoch') AS from_utc, datetime('now') AS to_utc"
q "2 Explain asks in the last 14 days, asks that moved to the second provider (Fireworks), and of those the ones that delivered a card" \
  "SELECT (SELECT COUNT(*) FROM usage_actions a WHERE $EXPLAIN) AS explain_asks, (SELECT COUNT(*) FROM usage_actions a WHERE $MOVED) AS moved_to_second_provider, (SELECT COUNT(*) FROM usage_actions a WHERE $MOVED AND a.status = 'completed' AND a.result = 'full') AS moved_and_delivered, (SELECT COUNT(*) FROM usage_actions a WHERE $MOVED AND EXISTS (SELECT 1 FROM usage_attempts s WHERE s.action_id = a.action_id AND s.provider = 'fireworks' AND s.status = 'settled')) AS fireworks_step_answered"
q "3 how the Explain asks ended (status, result: count)" "SELECT a.status, COALESCE(a.result, '-') AS result, COUNT(*) AS asks FROM usage_actions a WHERE $EXPLAIN GROUP BY a.status, a.result ORDER BY asks DESC"
q "4 their provider steps (provider, model, step status: count)" "SELECT t.provider, t.model, t.status, COUNT(*) AS steps FROM usage_attempts t JOIN usage_actions a ON a.action_id = t.action_id WHERE $EXPLAIN GROUP BY t.provider, t.model, t.status ORDER BY steps DESC"
echo
[ $FAILED -eq 0 ] && echo "RESULT OK: paste the numbers above to Claude" || { echo "RESULT FAIL $FAILED queries failed"; exit 1; }
