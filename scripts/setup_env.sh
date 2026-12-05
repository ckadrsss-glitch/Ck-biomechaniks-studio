#!/usr/bin/env bash
# CK BIOMECHANICS STUDIO — reproducible environment setup (idempotent; safe to re-run every cloud session).
#   bash scripts/setup_env.sh            # everything
#   bash scripts/setup_env.sh --no-blender
# Installs only pinned, free, open-source components listed in config/dependencies.lock.json.
# Nothing paid, no API keys, no system-wide changes (venvs live inside the repo and are git-ignored).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
NO_BLENDER=0; [ "${1:-}" = "--no-blender" ] && NO_BLENDER=1
say() { printf '\n== %s\n' "$*"; }

say "1/6 git submodules (legacy core is private: needs access to ckadrsss-glitch/CK-BIOMECHANICS-3D)"
git submodule sync --quiet
git submodule update --init --depth 1 legacy/ck-biomechanics-3d || echo "WARN: legacy submodule unavailable — engines that need ck-assets will refuse to run"
git submodule update --init --depth 1 integrations/remotion-skills || echo "WARN: remotion-skills unavailable (optional)"

say "2/6 Python tools venv (.venv-ck)"
PY="${PYTHON:-python3}"
[ -x .venv-ck/bin/python ] || "$PY" -m venv .venv-ck
.venv-ck/bin/pip install -q --disable-pip-version-check -r requirements-tools.txt

if [ "$NO_BLENDER" = 0 ]; then
  say "3/6 Blender 4.2 as a Python module (.venv-blender, Python 3.11, ~350 MB)"
  PY311="$(command -v python3.11 || true)"
  if [ -z "$PY311" ] && command -v uv >/dev/null; then uv python install 3.11 >/dev/null && PY311="$(uv python find 3.11)"; fi
  if [ -n "$PY311" ]; then
    [ -x .venv-blender/bin/python ] || "$PY311" -m venv .venv-blender
    .venv-blender/bin/pip install -q --disable-pip-version-check -r requirements-blender.txt
  else
    echo "WARN: no Python 3.11 — Blender renderer unavailable (bpy 4.2 needs 3.11)"
  fi
else
  say "3/6 Blender skipped"
fi

say "4/6 Node tools (tools/node: glTF decoder)"
(cd tools/node && npm ci --no-audit --no-fund --silent)
node -e "require('playwright')" 2>/dev/null && echo "playwright: available" || echo "WARN: playwright not found (cloud image ships it; locally: npm i -g playwright@1.63.0 && npx playwright install chromium)"

say "5/6 third-party anatomy assets (pinned commits)"
bash scripts/fetch_assets.sh

say "6/6 environment check"
.venv-ck/bin/python scripts/check_env.py
