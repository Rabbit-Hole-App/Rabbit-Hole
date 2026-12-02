#!/usr/bin/env bash
# Offline ENFORCED-isolation harness for the release 108 launchers (release-108-prepare.sh, release-mvp-108.sh, preview-108-interact-i1.mjs).
# Each launcher runs under `env -i` (no credentials, HOME is an empty temp dir) with a PATH that holds ONLY stubs:
#   git  = recording shim over the real git binary, GIT_ALLOW_PROTOCOL=file, and the "rabbit-hole" remote is a LOCAL bare repo (no network route)
#   gh, node, curl = pure stubs (record every call, answer from the scenario); sleep = no-op;
#   sed grep cut date seq dirname tr head tail mkdir cat = pass-through wrappers of harmless text tools.
# The real pins are never read (the scripts are copied next to a test pin file); nothing reaches GitHub, Cloudflare or production.
# Usage: bash release-108.test.sh
set -uo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir -p "$T/bin" "$T/rq" "$T/home"
pass=0; fail=0
ok()  { pass=$((pass+1)); echo "  PASS $1"; }
bad() { fail=$((fail+1)); echo "  FAIL $1"; }
REAL_GIT=$(command -v git); BASHX=$(command -v bash); REALNODE=$(command -v node)

# ---- fixture repo (setup only; real git, temp dirs only) ----
exec 3>&2 2>/dev/null
git init -q "$T/w" && cd "$T/w" || exit 2
git config user.name harness; git config user.email harness@example.test; git config core.autocrlf true
mkdir -p packages/cad-execute/sandbox
CAD="packages/cad-execute/entrypoint packages/cad-execute/sandbox/cad-sandbox packages/cad-execute/sandbox/sandbox-init"
for f in $CAD; do printf '#!/bin/sh\necho %s\n' "$f" > $f; done
echo base > README.md; git add -A; git commit -q -m base; BASE=$(git rev-parse HEAD)
git branch -M main
echo i1 > i1.txt; echo changed >> README.md; git add -A; git commit -q -m "candidate"; SHA=$(git rev-parse HEAD)
git clone -q --bare "$T/w" "$T/remote.git"
git remote add rabbit-hole "$T/remote.git"
for b in main dev; do git -C "$T/remote.git" update-ref refs/heads/$b "$BASE"; done
git -C "$T/remote.git" update-ref -d refs/heads/master 2>/dev/null
git checkout -q --detach "$SHA"
rm -f $CAD; git checkout -q -- $CAD  # autocrlf=true rewrites them with CRLF: the Windows checkout
git update-index -q --refresh
[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "fixture is not clean"; exit 2; }
crs() { cat "$@" | od -An -c | grep -o '\\r' | wc -l; }  # carriage returns in the files (MSYS grep hides them)
[ "$(crs packages/cad-execute/entrypoint)" -gt 0 ] || { echo "fixture has no CRLF"; exit 2; }
cd "$HERE"; exec 2>&3 3>&-

# ---- stubs ----
cat > "$T/bin/git" <<'STUB'
#!/usr/bin/bash
echo "git $*" >> "$STUB_DIR/calls.log"
export GIT_ALLOW_PROTOCOL=file GIT_TERMINAL_PROMPT=0 GIT_CONFIG_NOSYSTEM=1
# git's own helpers (sh, git-upload-pack) are needed for local-path transport; only the git process sees this PATH, never the launcher
export PATH="$(/usr/bin/cygpath -u "$("$REAL_GIT" --exec-path)"):/mingw64/bin:/usr/bin:$PATH"
exec "$REAL_GIT" "$@"
STUB
cat > "$T/bin/gh" <<'STUB'
#!/usr/bin/bash
echo "gh $*" >> "$STUB_DIR/calls.log"
case "$*" in
  "variable get MVP_ALLOWED_SHA"*) if [ -n "${GH_VAR+x}" ]; then echo "$GH_VAR"; exit 0; else exit 1; fi ;;
  "run list"*) echo 4242 ;;
  "run view 4242"*"--log"*) if [ -n "${GH_LOGMODE:-}" ]; then cat "$STUB_DIR/log-$GH_LOGMODE"; else echo "MVP MODE: broad CI and release gate BYPASSED by owner policy"; fi ;;
  "run view 4242"*"status,conclusion"*) echo success ;;
  "run view 4242"*"--json status"*) echo completed ;;
  "run view 4242"*"--json conclusion"*) echo success ;;
  *) echo "gh stub: unexpected call: $*" >&2; exit 9 ;;
esac
STUB
cat > "$T/bin/node" <<'STUB'
#!/usr/bin/bash
echo "node $*" >> "$STUB_DIR/calls.log"
case "$*" in
  *preview-108-interact-i1.mjs*) echo "node stub: preview ran"; exit "${NODE_PREVIEW_RC:-0}" ;;
  *explain-provider-smoke.mjs*) # records whether the approval word and both keys arrived (never their values); SMOKE_MODE picks the answer
    [ "${EXPLAIN_PROVIDER_SMOKE:-}" = yes-spend-approved ] && [ -n "${FIREWORKS_API_KEY:-}" ] && [ -n "${GEMINI_API_KEY:-}" ] && echo "smoke env: approval word and both keys present" >> "$STUB_DIR/calls.log"
    if [ "${SMOKE_MODE:-pass}" = pass ]; then echo "PASS fireworks stub-model: HTTP 200"; echo "PASS google stub-model: HTTP 200"; exit 0; fi
    echo "FAIL fireworks stub-model: HTTP 404 in 12 ms: Model not found, inaccessible, and/or not deployed"; exit 1 ;;
  *"verify"*"--json"*) echo '{"mvp":true,"digest":"abc123def456","recovery":{"branch":"release/interact-i1-108-rollback","tip":"x"}}'; exit 0 ;;
  *"verify"*) exit 0 ;;
  *) echo "node stub: unexpected call: $*" >&2; exit 9 ;;
esac
STUB
printf '#!/usr/bin/bash\necho "curl $*" >> "$STUB_DIR/calls.log"\necho 200\n' > "$T/bin/curl"
printf '#!/usr/bin/bash\nexit 0\n' > "$T/bin/sleep"
for t in sed grep cut date seq dirname tr head tail mkdir cat; do printf '#!/usr/bin/bash\nexec %s "$@"\n' "$(command -v $t)" > "$T/bin/$t"; done
chmod +x "$T/bin/"*
cp "$HERE/release-108-prepare.sh" "$HERE/release-mvp-108.sh" "$T/rq/"
sed 's|^const ENV_FILE = .*|const ENV_FILE = "NO-SUCH-FILE";|' "$HERE/preview-108-interact-i1.mjs" > "$T/rq/preview-108-interact-i1.mjs"
grep -q 'NO-SUCH-FILE' "$T/rq/preview-108-interact-i1.mjs" || { echo "could not neutralize ENV_FILE"; exit 2; }

pins() { # <sha> <worktree> <base> [recovery]
  cat > "$T/rq/108-interact-i1.pins" <<PINS
LABEL="harness candidate"
SHA=$1
W=$2
BASE=$3
RECOVERY=${4:-release/interact-i1-108-rollback}
WORKER=rabbit-hole-web-dev-harness
PINS
}
good_pins() { pins "$SHA" "$T/w" "$BASE"; }
# launch <script.sh> [args] -- [env assignments]: sets OUT and RC
launch() {
  local s=$1; shift; local args=(); while [ $# -gt 0 ] && [ "$1" != "--" ]; do args+=("$1"); shift; done; shift
  : > "$T/calls.log"
  OUT=$(cd "$T/rq" && env -i PATH="$T/bin" HOME="$T/home" SYSTEMROOT="${SYSTEMROOT:-}" TEMP="${TEMP:-/tmp}" TMP="${TMP:-/tmp}" STUB_DIR="$T" REAL_GIT="$REAL_GIT" "$@" "$BASHX" "$s" "${args[@]}" 2>&1); RC=$?
}
stop() { # <label> <substring>
  if [ $RC -eq 1 ] && printf '%s' "$OUT" | grep -qF -- "$2"; then ok "$1"; else bad "$1 (rc=$RC; wanted: $2)"; printf '%s\n' "$OUT" | tail -4; fi
}
calls() { grep -c -- "$1" "$T/calls.log"; }
remote() { git -C "$T/remote.git" "$@"; }
REC=release/interact-i1-108-rollback
forced() { grep " push " "$T/calls.log" | grep -qE -- "--force| -f |:[+]|[+]refs"; }

echo "== prepare: refusals"
pins PLACEHOLDER_FILL_40_HEX_CANDIDATE_SHA "$T/w" "$BASE"; launch release-108-prepare.sh --; stop "placeholder SHA refused" "is not a full 40-character commit"
pins "$SHA" "" "$BASE"; launch release-108-prepare.sh --; stop "W missing refused" "W (the candidate worktree) is missing"
pins "$SHA" "$T/nope" "$BASE"; launch release-108-prepare.sh --; stop "W not a directory refused" "does not exist"
pins "$BASE" "$T/w" "$BASE"; launch release-108-prepare.sh --; stop "worktree HEAD is not the pinned SHA refused" "not the pinned"
good_pins; remote update-ref refs/heads/main "$SHA"; launch release-108-prepare.sh --; stop "main moved away from BASE refused" "not the pinned BASE"
remote update-ref refs/heads/main "$BASE"
if [ "$(calls ' push ')" = 0 ] && ! grep -q '^node' "$T/calls.log"; then ok "last refusal pushed nothing and ran no preview"; else bad "a refusal pushed or previewed"; fi

echo "== prepare: full run"
good_pins; launch release-108-prepare.sh --
if [ $RC -eq 0 ] && printf '%s' "$OUT" | grep -q 'PREPARE DONE'; then ok "full run completes"; else bad "full run (rc=$RC)"; printf '%s\n' "$OUT" | tail -6; fi
RTIP=$(remote rev-parse "refs/heads/$REC" 2>/dev/null)
if [ -n "$RTIP" ] && [ "$(remote rev-parse "$RTIP^{tree}")" = "$(remote rev-parse "$BASE^{tree}")" ] && [ "$RTIP" != "$SHA" ] && remote merge-base --is-ancestor "$SHA" "$RTIP"; then ok "recovery branch is a strict descendant of SHA with BASE's tree"; else bad "recovery branch wrong ($RTIP)"; fi
if [ "$(calls ' push ')" = 1 ] && grep ' push ' "$T/calls.log" | grep -q ":refs/heads/$REC\$"; then ok "exactly one push, of the recovery branch only"; else bad "push calls"; grep ' push ' "$T/calls.log"; fi
forced && bad "forced push" || ok "no forced push"
if [ "$(remote rev-parse refs/heads/main)" = "$BASE" ] && [ "$(remote rev-parse refs/heads/dev)" = "$BASE" ]; then ok "main and dev untouched"; else bad "main/dev moved"; fi
[ "$(calls '^gh ')" = 0 ] && ok "prepare never calls gh (no variable read or set)" || bad "gh called"
[ "$(calls 'node .*preview-108-interact-i1.mjs')" = 1 ] && ok "preview script started once" || bad "preview calls"
if [ "$(crs $(for f in $CAD; do echo "$T/w/$f"; done))" = 0 ] && [ -z "$(git -C "$T/w" status --porcelain --untracked-files=no)" ] && [ "$(git -C "$T/w" ls-files -v | grep -c '^S')" = 3 ]; then ok "cad-execute scripts are LF, 3 paths skip-worktree, tracked tree clean"; else bad "line-ending fix"; fi
if printf '%s' "$OUT" | grep -q 'gh variable set MVP_ALLOWED_SHA --body '"$SHA" && printf '%s' "$OUT" | grep -q 'release-108-mvp.cmd --check'; then ok "next owner steps printed"; else bad "next steps"; fi

echo "== prepare: resume and refusals"
launch release-108-prepare.sh --
if [ $RC -eq 0 ] && [ "$(calls ' push ')" = 0 ] && printf '%s' "$OUT" | grep -q 'already on rabbit-hole and correct'; then ok "rerun reuses the recovery branch, pushes nothing"; else bad "rerun (rc=$RC)"; printf '%s\n' "$OUT" | tail -3; fi
remote update-ref "refs/heads/release/wrong" "$BASE"; pins "$SHA" "$T/w" "$BASE" release/wrong; launch release-108-prepare.sh --; stop "an existing wrong recovery branch is refused, not overwritten" "not a strict descendant"
[ "$(remote rev-parse refs/heads/release/wrong)" = "$BASE" ] && ok "the wrong branch was left untouched" || bad "wrong branch changed"
good_pins; launch release-108-prepare.sh -- NODE_PREVIEW_RC=7
[ $RC -eq 7 ] && ok "a failing preview propagates its exit code (7)" || bad "preview rc=$RC"

echo "== release: refusals"
pins PLACEHOLDER_FILL_40_HEX_CANDIDATE_SHA "$T/w" "$BASE"; launch release-mvp-108.sh --check -- GH_VAR="$SHA"; stop "placeholder SHA refused" "is not a full 40-character commit"
pins "$SHA" "" "$BASE"; launch release-mvp-108.sh --check -- GH_VAR="$SHA"; stop "W missing refused" "W in 108-interact-i1.pins is missing"
pins "$BASE" "$T/w" "$BASE"; launch release-mvp-108.sh --check -- GH_VAR="$SHA"; stop "worktree HEAD is not the pinned SHA refused" "not the pinned"
good_pins
SIDE=$(git -C "$T/w" commit-tree -m side "$BASE^{tree}" -p "$BASE"); git -C "$T/w" push -q rabbit-hole "$SIDE:refs/heads/side"
remote update-ref refs/heads/main "$SIDE"; launch release-mvp-108.sh --check -- GH_VAR="$SHA"; stop "main is not an ancestor of the candidate refused" "is not an ancestor of the candidate: fast-forward only"
remote update-ref refs/heads/main "$BASE"
launch release-mvp-108.sh --check --; stop "variable unset refused (--check)" "vars.MVP_ALLOWED_SHA is 'unset', not $SHA"
launch release-mvp-108.sh --; stop "variable unset refused in a real run too" "vars.MVP_ALLOWED_SHA is 'unset'"
if [ "$(calls ' push ')" = 0 ] && [ "$(calls 'notes')" = 0 ]; then ok "unset variable: no push and no note written"; else bad "mutation despite unset variable"; fi
launch release-mvp-108.sh --check -- GH_VAR="${SHA:0:12}"; stop "variable holding another value refused" "vars.MVP_ALLOWED_SHA is '${SHA:0:12}'"
grep -q 'variable set\|variable delete' "$T/calls.log" && bad "script set or deleted the variable" || ok "the script never sets or deletes the variable"

echo "== release: --check"
launch release-mvp-108.sh --check -- GH_VAR="$SHA"
if [ $RC -eq 0 ] && printf '%s' "$OUT" | grep -q 'CHECK COMPLETE: nothing was pushed'; then ok "--check passes"; else bad "--check (rc=$RC)"; printf '%s\n' "$OUT" | tail -4; fi
if grep -E ' push | notes |^gh run|^curl' "$T/calls.log" >/dev/null; then bad "--check made a mutating call"; grep -E ' push | notes |^gh run|^curl' "$T/calls.log"; else ok "--check made no push, note, run or curl call (gh only read the variable)"; fi
[ "$(remote rev-parse refs/heads/main)" = "$BASE" ] && ok "--check left remote main unchanged" || bad "main changed"

echo "== release: full run"
launch release-mvp-108.sh -- GH_VAR="$SHA"
if [ $RC -eq 0 ] && printf '%s' "$OUT" | grep -q 'RELEASE DONE' && printf '%s' "$OUT" | grep -q 'the release log confirms: MVP MODE'; then ok "full run completes and confirms MVP MODE"; else bad "full run (rc=$RC)"; printf '%s\n' "$OUT" | tail -6; fi
NOTE=$(grep -n 'push -q rabbit-hole refs/notes/dev-deploys' "$T/calls.log" | head -1 | cut -d: -f1)
MAINP=$(grep -n 'push -q rabbit-hole .*:refs/heads/main' "$T/calls.log" | head -1 | cut -d: -f1)
WATCH=$(grep -n '^gh run list' "$T/calls.log" | head -1 | cut -d: -f1)
if [ -n "$NOTE" ] && [ -n "$MAINP" ] && [ -n "$WATCH" ] && [ "$NOTE" -lt "$MAINP" ] && [ "$MAINP" -lt "$WATCH" ]; then ok "order: note publish (call $NOTE) then main push (call $MAINP) then run watch (call $WATCH)"; else bad "order note=$NOTE main=$MAINP watch=$WATCH"; fi
[ "$(grep -c 'push -q rabbit-hole .*:refs/heads/main' "$T/calls.log")" = 1 ] && ok "main pushed exactly once" || bad "main push count"
[ "$(remote rev-parse refs/heads/main)" = "$SHA" ] && ok "remote main fast-forwarded to the candidate" || bad "remote main is $(remote rev-parse refs/heads/main)"
remote notes --ref=dev-deploys show "$SHA" 2>/dev/null | grep -qF '"mvp":true' && ok "the MVP record is the dev-deploys note on the remote" || bad "no note on remote"
[ "$(remote rev-parse refs/heads/dev)" = "$BASE" ] && ok "dev was not pushed" || bad "dev moved"
forced && bad "forced push" || ok "no forced push"
grep -qE 'variable set|variable delete' "$T/calls.log" && bad "variable written" || ok "no variable set or delete"

echo "== release-mvp.sh: a release log of 300 KB or more (printf | grep -q under pipefail died of SIGPIPE, exit 141, on a log that large)"
# The generic launcher (release-171 and later use it, not release-mvp-108.sh). Main already holds the candidate, so the push steps are skipped and only the log reading runs.
cp "$HERE/release-mvp.sh" "$T/rq/"
cat > "$T/rq/mvp-log.pins" <<PINS
LABEL="log harness"
SHA=$SHA
MAIN_PREV=$BASE
W=$T/w
PINS
for i in $(seq 1 1500); do printf 'release\tdeploy\t2026-12-02T01:23:45.1234567Z   line %05d of the step output, padded to a realistic width of about one hundred and thirty columns xxxxxxxxxxxxxxx\n' "$i"; done > "$T/filler"
{ cat "$T/filler"; echo 'release	deploy	2026-12-02T01:23:46.0000000Z   MVP MODE: broad CI and release gate BYPASSED by owner policy'; cat "$T/filler"; } > "$T/log-banner-mid"
{ cat "$T/filler"; echo 'release	deploy	2026-12-02T01:23:46.0000000Z   MVP record IGNORED: variable did not match'; cat "$T/filler"; } > "$T/log-ignored-mid"
{ cat "$T/filler"; cat "$T/filler"; } > "$T/log-neither"
for f in banner-mid ignored-mid neither; do [ "$(wc -c < "$T/log-$f")" -ge 307200 ] || { echo "fixture log $f is under 300 KB"; exit 2; }; done
remote update-ref refs/heads/main "$SHA"
launch release-mvp.sh mvp-log -- GH_VAR="$SHA" GH_LOGMODE=banner-mid
if [ $RC -eq 0 ] && printf '%s' "$OUT" | grep -q 'the release log confirms: MVP MODE' && ! printf '%s' "$OUT" | grep -q WARNING && [ "$(calls 'run view 4242 .*--log')" = 1 ]; then ok "300 KB log, banner in the middle: confirmed, and the wait loop broke on its first pass (1 log read)"; else bad "300 KB log with the banner (rc=$RC, log reads $(calls 'run view 4242 .*--log'))"; printf '%s\n' "$OUT" | tail -4; fi
launch release-mvp.sh mvp-log -- GH_VAR="$SHA" GH_LOGMODE=ignored-mid
if [ $RC -eq 1 ] && printf '%s' "$OUT" | grep -q 'the workflow IGNORED the MVP record' && [ "$(calls 'run view 4242 .*--log')" = 1 ]; then ok "300 KB log, MVP record IGNORED in the middle: the script dies, on the first log read"; else bad "300 KB log with IGNORED (rc=$RC, log reads $(calls 'run view 4242 .*--log'))"; printf '%s\n' "$OUT" | tail -4; fi
launch release-mvp.sh mvp-log -- GH_VAR="$SHA" GH_LOGMODE=neither
if [ $RC -eq 0 ] && printf '%s' "$OUT" | grep -q 'WARNING: the MVP banner is not in the release log'; then ok "300 KB log with neither line: the WARNING is printed"; else bad "300 KB log with neither (rc=$RC)"; printf '%s\n' "$OUT" | tail -4; fi

echo "== release-mvp.sh --check: the provider smoke (stubbed node; main already holds the candidate, as above)"
printf 'OTHER=1\nFIREWORKS_API_KEY=fk-harness-111\nexport GEMINI_API_KEY="gk-harness-222"\r\n' > "$T/keys.env"
mkdir -p "$T/w/scripts"; echo '// stub' > "$T/w/scripts/explain-provider-smoke.mjs"  # untracked: the check ignores untracked files
nokey() { ! printf '%s' "$OUT" | grep -q 'fk-harness-111\|gk-harness-222'; }
launch release-mvp.sh mvp-log --check -- GH_VAR="$SHA" MVP_KEYS_FILE="$T/keys.env" SMOKE_MODE=pass
if [ $RC -eq 0 ] && printf '%s' "$OUT" | grep -q 'PASS fireworks stub-model' && printf '%s' "$OUT" | grep -q 'CHECK COMPLETE: nothing was pushed' && [ "$(calls 'explain-provider-smoke.mjs')" = 1 ] && [ "$(calls 'smoke env: approval word and both keys present')" = 1 ] && nokey; then ok "smoke pass: one smoke call with the approval word and both keys (values never printed), then CHECK COMPLETE"; else bad "smoke pass (rc=$RC, smoke calls $(calls 'explain-provider-smoke.mjs'))"; printf '%s\n' "$OUT" | tail -5; fi
launch release-mvp.sh mvp-log --check -- GH_VAR="$SHA" MVP_KEYS_FILE="$T/keys.env" SMOKE_MODE=fail
if [ $RC -eq 1 ] && printf '%s' "$OUT" | grep -q 'RELEASE STOP (mvp-log): the provider smoke failed (exit 1' && printf '%s' "$OUT" | grep -q 'FAIL fireworks stub-model: HTTP 404' && ! printf '%s' "$OUT" | grep -q 'CHECK COMPLETE' && ! grep -qE ' push | notes ' "$T/calls.log" && nokey; then ok "smoke fail: the check dies with the FAIL line shown, nothing pushed or noted"; else bad "smoke fail (rc=$RC)"; printf '%s\n' "$OUT" | tail -5; fi
launch release-mvp.sh mvp-log --check -- GH_VAR="$SHA" MVP_KEYS_FILE="$T/keys.env" SMOKE_MODE=fail MVP_SKIP_PROVIDER_SMOKE=1
if [ $RC -eq 0 ] && printf '%s' "$OUT" | grep -q 'provider smoke SKIPPED (MVP_SKIP_PROVIDER_SMOKE=1 in the .cmd)' && printf '%s' "$OUT" | grep -q 'CHECK COMPLETE' && [ "$(calls 'explain-provider-smoke.mjs')" = 0 ]; then ok "smoke skip: the skip line is printed, no smoke call, CHECK COMPLETE"; else bad "smoke skip (rc=$RC)"; printf '%s\n' "$OUT" | tail -5; fi
launch release-mvp.sh mvp-log --check -- GH_VAR="$SHA" MVP_KEYS_FILE="$T/no-such.env" SMOKE_MODE=pass
if [ $RC -eq 1 ] && printf '%s' "$OUT" | grep -q 'is not in .*(read by name), so the provider smoke cannot run' && [ "$(calls 'explain-provider-smoke.mjs')" = 0 ]; then ok "smoke keys missing: the check dies before any smoke call"; else bad "smoke keys missing (rc=$RC)"; printf '%s\n' "$OUT" | tail -5; fi
launch release-mvp.sh mvp-log -- GH_VAR="$SHA" MVP_KEYS_FILE="$T/keys.env" SMOKE_MODE=fail
if [ $RC -eq 0 ] && [ "$(calls 'explain-provider-smoke.mjs')" = 0 ]; then ok "the release run (no --check) does not run the smoke again"; else bad "release run smoke (rc=$RC, smoke calls $(calls 'explain-provider-smoke.mjs'))"; printf '%s\n' "$OUT" | tail -5; fi

echo "== preview script (real node, refusals only, before any .env read: ENV_FILE is pointed at a missing file in the copy)"
WW=$(cygpath -m "$T/w")
pv() { OUT=$(cd "$T/rq" && env -i PATH="$T/bin" SYSTEMROOT="${SYSTEMROOT:-}" TEMP="${TEMP:-/tmp}" TMP="${TMP:-/tmp}" "$REALNODE" preview-108-interact-i1.mjs 2>&1); RC=$?; }
pins PLACEHOLDER_FILL_40_HEX_CANDIDATE_SHA "$WW" "$BASE"; pv; if [ $RC = 2 ] && printf '%s' "$OUT" | grep -q 'is not a full 40-hex commit'; then ok "placeholder SHA refused (exit 2)"; else bad "preview placeholder (rc=$RC)"; echo "$OUT" | head -3; fi
pins "$SHA" "" "$BASE"; pv; if [ $RC = 2 ] && printf '%s' "$OUT" | grep -q 'W (the candidate worktree) is missing'; then ok "W missing refused (exit 2)"; else bad "preview W (rc=$RC)"; echo "$OUT" | head -3; fi
pins "$SHA" "$WW" "$BASE" main; pv; if [ $RC = 2 ] && printf '%s' "$OUT" | grep -q 'RECOVERY must name'; then ok "RECOVERY=main refused"; else bad "preview recovery (rc=$RC)"; echo "$OUT" | head -3; fi
pins "$SHA" "$WW" "$BASE" release/x; sed -i 's/^WORKER=.*/WORKER=rabbit-hole-web-dev-small-parallel/' "$T/rq/108-interact-i1.pins"; pv; if [ $RC = 2 ] && printf '%s' "$OUT" | grep -q 'isolated rabbit-hole-web-dev'; then ok "stable preview worker refused"; else bad "preview worker (rc=$RC)"; echo "$OUT" | head -3; fi
echo "== total: $pass passed, $fail failed"
[ $fail -eq 0 ]
