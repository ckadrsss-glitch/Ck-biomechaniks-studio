#!/usr/bin/env bash
# CK BIOMECHANICS STUDIO — the only way to a FINAL render of a new film. Refuses before any frame is rendered unless the
# core preflight passes: science, biomechanics, anatomy, appliance geometry, retention and EVERY confirmed author rule whose
# tags match the film (ticked in docs/QA.md, or "N/A: <biomechanical reason>" outside the rule's scope).
#   bash scripts/final_render.sh projects/<series>/<date>-<slug> <frames_dir> <out.mp4> <audio.m4a> [workers]
# Run only after the author approved the final render. Existing films are not re-rendered by this script.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FILM="${1:?film folder}"; FRAMES="${2:?frames dir}"; OUT="${3:?out.mp4}"; AUDIO="${4:?audio (m4a/wav)}"; WORKERS="${5:-4}"
CORE="$ROOT/legacy/ck-biomechanics-3d"
[ -f "$FILM/film.json" ] || { echo "REFUSED: $FILM/film.json missing (create the film with scripts/ck_project.py new)"; exit 2; }
echo "== 1/4 preflight (pre) — confirmed author rules included"
python3 -I "$ROOT/scripts/ck_project.py" preflight "$FILM" || { echo "REFUSED: preflight FAIL — nothing rendered"; exit 1; }
echo "== 2/4 frames"
node "$CORE/ck-core/tools/render.cjs" "$FILM" "$FRAMES" "$WORKERS" --root "$ROOT"
echo "== 3/4 encode"
N=$(ls "$FRAMES" | grep -c '\.jpg$'); DUR=$(python3 -c "print(round($N/30, 3))")
bash "$CORE/ck-core/tools/encode.sh" "$FRAMES" "$OUT" "$AUDIO" "$DUR"
echo "== 4/4 preflight (post)"
python3 -I "$ROOT/scripts/ck_project.py" preflight "$FILM" --stage post --mp4 "$OUT"
