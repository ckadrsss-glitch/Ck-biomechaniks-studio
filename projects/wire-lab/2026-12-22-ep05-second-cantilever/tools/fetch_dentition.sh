#!/usr/bin/env bash
# Copies the Z-Anatomy dentition of the original Double Cantilever film (Models-of-human-anatomy,
# claude/molar-uprighting-animation-y3vmj2 @ 8d22a90, ck-molar-uprighting/assets/dentition.*) into assets/.
# The files are CC BY-SA 4.0 (Z-Anatomy / BodyParts3D) and stay out of git (6.3 MB binary).
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
MHA="${MHA:-$HERE/../../../../Models-of-human-anatomy}"
REV=8d22a90
for f in dentition.json dentition.bin; do
  git -C "$MHA" show "$REV:ck-molar-uprighting/assets/$f" > "$HERE/assets/$f"
done
ls -l "$HERE/assets"/dentition.*
