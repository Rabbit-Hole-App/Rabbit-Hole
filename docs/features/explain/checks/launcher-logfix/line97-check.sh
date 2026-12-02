#!/usr/bin/env bash
# Runs release-mvp.sh's line-97 banner check, old form and fixed form, 8 times each on the saved log of release run 45489959204 (release 170).
# LOG is built as the launcher builds it (the run log minus the echoed step scripts), under the launcher's own shell options.
set -uo pipefail
F=${1:-C:/s/same-json-run/run-45489959204.log}
BANNER='MVP MODE: broad CI and release gate BYPASSED by owner policy'
LOG=$(grep -v 'echo "' < "$F")
echo "log: $(wc -c < "$F") bytes on disk, ${#LOG} characters after the echo filter"
for form in old fixed; do
  c=0; w=0
  for i in 1 2 3 4 5 6 7 8; do
    if [ $form = old ]; then
      out=$(printf '%s' "$LOG" | grep -q "$BANNER" && echo "the release log confirms: $BANNER" || echo "WARNING: the MVP banner is not in the release log")
    else
      out=$(grep -q "$BANNER" <<<"$LOG" && echo "the release log confirms: $BANNER" || echo "WARNING: the MVP banner is not in the release log")
    fi
    case $out in "the release log confirms"*) c=$((c+1));; *) w=$((w+1));; esac
  done
  echo "$form form: 'the release log confirms' in $c of 8 runs, WARNING in $w of 8"
done
