#!/usr/bin/env bash
# MVP release launcher for ONE pinned candidate (owner-run; the only step that pushes main for an MVP candidate).
# A NEW file: release.sh and every other owner script are untouched. Owner policy 2026-11-03 (CLAUDE.md#mvp-fast-path).
#
# README
#   Usage   bash release-mvp.sh <name> [--check]        (or release-mvp.cmd <name> [--check])
#   Pins    <name>.pins, as for release.sh: SHA (the previewed commit), MAIN_PREV (the main it fast-forwards from, one or
#           more shas), W (its worktree), LABEL. GATE is not read: an MVP release has no gate run.
#   Before  1. scripts/mvp-fast-path.mjs preview --mvp ... --recovery <branch> ran in W at SHA and wrote the MVP record (the
#              isolated clone was deployed and real acceptance happened there). The recovery branch is the lane's pre-cut
#              forward-recovery branch, already pushed to rabbit-hole, its tip a strict descendant of SHA.
#           2. YOU allow this exact commit, once per release (this script only reads the variable, it never sets it):
#                gh variable set MVP_ALLOWED_SHA --body <SHA> -R Rabbit-Hole-App/Rabbit-Hole
#   --check Verifies everything below and pushes nothing (exit 0 = ready).
#   Refuses unless: the pins hold a full SHA; W is at SHA with no tracked changes; main is MAIN_PREV or already SHA and an
#           ancestor of SHA (fast-forward only); dev is an ancestor of SHA; the MVP record for SHA passes
#           `scripts/mvp-fast-path.mjs verify --fetch` (every required check exit 0, same commit and tree, broad CI and the
#           gate recorded as bypassed, intact digest, and the recorded recovery branch still on rabbit-hole with a tip that is a
#           strict descendant of SHA: the script fetches that one branch); vars.MVP_ALLOWED_SHA equals SHA.
#           It does NOT ask for the gate run or for verify or fast-e2e successes: that is the policy.
#   Then    publishes the record as the refs/notes/dev-deploys note of SHA (merged with the remote notes, never forced),
#           pushes main (fast-forward only), waits for the release run, confirms its log says MVP MODE (or stops loudly if
#           the workflow IGNORED the record), and probes the public site. dev is not pushed: the MVP flow deploys the
#           isolated clone, and a push to dev would only start deploy-dev.yml, which wants a gate note.
#   After   remove the allowance:  gh variable delete MVP_ALLOWED_SHA -R Rabbit-Hole-App/Rabbit-Hole
#   Never   force-pushes, sets variables, touches dev, other branches or other pins. Reruns resume (a published note and a
#           main already at SHA are skipped; a failed release run is re-run once).
set -uo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); N=${1:?name}; . "$HERE/$N.pins"
R=Rabbit-Hole-App/Rabbit-Hole
CHECK=0; [ "${2:-}" = "--check" ] && CHECK=1
BANNER='MVP MODE: broad CI and release gate BYPASSED by owner policy'
pt() { TZ='PST8PDT,M3.2.0,M11.1.0' date '+%I:%M %p PT'; }
die() { echo "RELEASE STOP ($N): $* ($(pt))"; exit 1; }
for t in git gh node; do command -v $t >/dev/null || die "$t is not on PATH"; done
[[ "${SHA:-}" =~ ^[0-9a-f]{40}$ ]] || die "SHA in $N.pins is not a full 40-character commit"
echo "================ $BANNER ================"
echo "=== MVP release $N: $LABEL; candidate ${SHA:0:8}, main must be ${MAIN_PREV:0:8} ($(pt)) $( [ $CHECK = 1 ] && echo CHECK || echo RUN ) ==="
[ "$(git -C $W rev-parse HEAD)" = "$SHA" ] || die "$W is at $(git -C $W rev-parse --short=8 HEAD), not the pinned ${SHA:0:8}"
[ -z "$(git -C $W status --porcelain --untracked-files=no)" ] || die "$W has uncommitted tracked changes"
git -C $W fetch -q rabbit-hole main dev || die "fetch failed"
MAIN=$(git -C $W rev-parse rabbit-hole/main); DEV=$(git -C $W rev-parse rabbit-hole/dev)
git -C $W merge-base --is-ancestor "$MAIN" "$SHA" || die "main ${MAIN:0:8} is not an ancestor of the candidate: fast-forward only (an earlier release must land first, or re-pin)"
ok=0; [ "$MAIN" = "$SHA" ] && ok=1; for p in $MAIN_PREV; do [ "$MAIN" = "$p" ] && ok=1; done
[ $ok = 1 ] || die "main is ${MAIN:0:8}, not one of the expected predecessors ($MAIN_PREV): release the earlier candidate first, or re-pin"
git -C $W merge-base --is-ancestor "$DEV" "$SHA" || die "dev ${DEV:0:8} is not an ancestor of the candidate: forward-only refuses"
# The record is read and judged by the repository's own verifier, never re-implemented here.
LINE=$(node "$W/scripts/mvp-fast-path.mjs" verify --sha "$SHA" --json --fetch) || die "no acceptable MVP record for ${SHA:0:8} (the reason is printed above): run scripts/mvp-fast-path.mjs preview --mvp in $W first"
DIGEST=$(printf '%s' "$LINE" | sed -n 's/.*"digest":"\([0-9a-f]*\)".*/\1/p')
RECOVERY=$(printf '%s' "$LINE" | sed -n 's/.*"recovery":{"branch":"\([^"]*\)".*/\1/p')
[ -n "$DIGEST" ] || die "the MVP record has no readable digest"
node "$W/scripts/mvp-fast-path.mjs" verify --sha "$SHA" || die "the MVP record changed while it was read"
ALLOWED=$(gh variable get MVP_ALLOWED_SHA -R $R 2>/dev/null) || ALLOWED=""
[ "$ALLOWED" = "$SHA" ] || die "vars.MVP_ALLOWED_SHA is '${ALLOWED:-unset}', not $SHA. Allow this commit yourself: gh variable set MVP_ALLOWED_SHA --body $SHA -R $R"
echo "checks ok: worktree at ${SHA:0:8}, main ${MAIN:0:8} fast-forwards to it, dev ${DEV:0:8} is an ancestor, MVP record $DIGEST verified, recovery branch ${RECOVERY:-?} on rabbit-hole contains it, vars.MVP_ALLOWED_SHA allows it. No gate, verify or fast-e2e was asked for."
# The provider smoke (owner 2026-12-02, after the Fireworks step answered 404 for weeks unnoticed): one real author request per step of the CANDIDATE's
# chain (its own scripts/explain-provider-smoke.mjs, about US$0.01), in the check step only, so a dead provider step stops the release before any push.
# Keys are read by name from small-deploy/.env (MVP_KEYS_FILE overrides the path) into that one command's environment, never printed or sourced.
# MVP_SKIP_PROVIDER_SMOKE=1 (set in the .cmd) releases without it, and says so.
if [ $CHECK = 1 ]; then
  if [ "${MVP_SKIP_PROVIDER_SMOKE:-}" = 1 ]; then
    echo "provider smoke SKIPPED (MVP_SKIP_PROVIDER_SMOKE=1 in the .cmd): the Explain chain's providers were not checked for this release"
  else
    [ -f "$W/scripts/explain-provider-smoke.mjs" ] || die "the candidate has no scripts/explain-provider-smoke.mjs: set MVP_SKIP_PROVIDER_SMOKE=1 in the .cmd to release without the provider smoke"
    KEYF=${MVP_KEYS_FILE:-C:/Users/cyudhist/Desktop/workspace/small-deploy/.env}
    keyof() { sed -n "s/^[[:space:]]*\(export[[:space:]]\{1,\}\)\{0,1\}$1[[:space:]]*=[[:space:]]*//p" "$KEYF" 2>/dev/null | head -1 | tr -d '\r' | sed "s/^[\"']//; s/[\"']\$//"; }
    FK=$(keyof FIREWORKS_API_KEY); GK=$(keyof GEMINI_API_KEY)
    if [ -z "$FK" ] || [ -z "$GK" ]; then unset FK GK; die "FIREWORKS_API_KEY or GEMINI_API_KEY is not in $KEYF (read by name), so the provider smoke cannot run: set MVP_SKIP_PROVIDER_SMOKE=1 in the .cmd to release without it"; fi
    echo "provider smoke: one author request per step of the candidate's chain, from $W (about US\$0.01)"
    (cd "$W" && EXPLAIN_PROVIDER_SMOKE=yes-spend-approved FIREWORKS_API_KEY="$FK" GEMINI_API_KEY="$GK" node scripts/explain-provider-smoke.mjs); SMOKE_RC=$?
    unset FK GK
    [ $SMOKE_RC = 0 ] || die "the provider smoke failed (exit $SMOKE_RC; its FAIL line is above): nothing was pushed. To release anyway, set MVP_SKIP_PROVIDER_SMOKE=1 in the .cmd"
  fi
fi
[ $CHECK = 1 ] && { echo "CHECK COMPLETE: nothing was pushed ($(pt))"; exit 0; }

# 1. The record travels as the dev-deploys note of the commit: deploy-prod.yml reads it, and ignores it without the variable.
if [ "$MAIN" != "$SHA" ]; then
  git -C $W fetch -q rabbit-hole '+refs/notes/dev-deploys:refs/notes/remote-dev-deploys' 2>/dev/null || true
  if git -C $W notes --ref=remote-dev-deploys show "$SHA" 2>/dev/null | grep -qF "\"digest\":\"$DIGEST\""; then
    echo "the MVP record is already published as the dev-deploys note"
  else
    git -C $W notes --ref=dev-deploys show "$SHA" 2>/dev/null | grep -qF "\"digest\":\"$DIGEST\"" || { NOTEF=$(mktemp); printf '%s
' "$LINE" > "$NOTEF"; git -C $W notes --ref=dev-deploys append -F "$NOTEF" "$SHA"; RCN=$?; rm -f "$NOTEF"; [ $RCN = 0 ]; } || die "could not attach the MVP record as a note"
    if git -C $W rev-parse -q --verify refs/notes/remote-dev-deploys >/dev/null; then
      git -C $W notes --ref=dev-deploys merge -s cat_sort_uniq refs/notes/remote-dev-deploys >/dev/null 2>&1 || die "could not merge the remote dev-deploys notes"
    fi
    git -C $W push -q rabbit-hole refs/notes/dev-deploys:refs/notes/dev-deploys || die "the notes push was refused (never forced): fetch the remote notes and re-run"
    echo "published the MVP record as the dev-deploys note of ${SHA:0:8}"
  fi
  # 2. main, fast-forward only: git itself refuses anything else.
  git -C $W push -q rabbit-hole "$SHA:refs/heads/main" || die "the main push was refused (never forced): main moved, re-run --check"
  echo "main ${MAIN:0:8}..${SHA:0:8} pushed ($(pt))"
else
  echo "main is already the candidate: skipping the pushes"
fi

# 3. The release run of this commit, and whether it really ran in MVP mode.
P=; for i in $(seq 1 60); do
  P=$(gh run list -R $R --branch main --event push --limit 10 --json databaseId,headSha,workflowName --jq "[.[] | select(.headSha==\"$SHA\") | select(.workflowName | test(\"release\";\"i\"))] | first | .databaseId // empty")
  [ -n "$P" ] && break; sleep 5
done
[ -n "$P" ] || die "no release run found for ${SHA:0:8} on main"
state() { gh run view $P -R $R --json status,conclusion --jq 'if .status=="completed" then .conclusion else "running" end'; }
c=$(state)
if [ "$c" != running ] && [ "$c" != success ]; then
  echo "release run $P was $c: re-running its failed job once ($(pt))"
  gh run rerun $P -R $R --failed || die "could not re-run release run $P"; sleep 15
fi
until [ "$(gh run view $P -R $R --json status --jq .status)" = completed ]; do sleep 20; done
c=$(gh run view $P -R $R --json conclusion --jq .conclusion); echo "release run $P: $c ($(pt))"
# The log also prints each step's script; keep only its output. Right after a run completes the log can still be empty: wait for it.
LOG=; for i in $(seq 1 24); do LOG=$(gh run view $P -R $R --log 2>/dev/null | grep -v 'echo "'); grep -q "$BANNER\|MVP record IGNORED" <<<"$LOG" && break; sleep 5; done
[ -n "$LOG" ] || die "the log of release run $P could not be read after 2 minutes: open the run and check for MVP MODE before trusting it"
if grep -q 'MVP record IGNORED' <<<"$LOG"; then die "the workflow IGNORED the MVP record (the variable did not match at run time), so the ORDINARY rules applied; run $P is $c. Check vars.MVP_ALLOWED_SHA"; fi
grep -q "$BANNER" <<<"$LOG" && echo "the release log confirms: $BANNER" || echo "WARNING: the MVP banner is not in the release log of run $P: read it before trusting this release"
printf '%s' "$LOG" | grep -E "✓ released|released [0-9a-f]{40}" | tail -2 | cut -c1-400
[ "$c" = success ] || die "release run $P failed: production stays on, or was rolled back to, the previous pair; paste this line to Claude"
for u in https://digrabbithole.com/ https://digrabbithole.com/sign-in; do printf '%s ' "$(curl -s -o /dev/null -w '%{http_code}' "$u")"; done; echo
echo "================ $BANNER ================"
echo "RELEASE DONE ($N): ${SHA:0:8} is on main ($(pt)). Now remove the allowance: gh variable delete MVP_ALLOWED_SHA -R $R"
