#!/usr/bin/env bash
# Fetch third-party anatomy assets at the commits pinned in config/dependencies.lock.json,
# then decode meshopt-compressed glTF so Python (trimesh) and Blender can read them.
# Output goes to assets/third_party/ (git-ignored; reproducible from the lock file).
#   bash scripts/fetch_assets.sh            # all sources
#   bash scripts/fetch_assets.sh dental-scope
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOCK="$ROOT/config/dependencies.lock.json"
OUT="$ROOT/assets/third_party"
mkdir -p "$OUT"
want="${1:-all}"

pin() { python3 -I -c "import json,sys;d=json.load(open(sys.argv[1]));print(d['asset_sources'][sys.argv[2]][sys.argv[3]])" "$LOCK" "$1" "$2"; }

fetch_sparse() {  # name url commit subdir
  local name="$1" url="$2" commit="$3" sub="$4" dst="$OUT/$1/src"
  if [ -d "$dst/.git" ] && [ "$(git -C "$dst" rev-parse HEAD)" = "$commit" ]; then echo "[$name] already at $commit"; return; fi
  rm -rf "$dst"; mkdir -p "$dst"
  git -C "$dst" init -q
  git -C "$dst" remote add origin "$url"
  git -C "$dst" config core.sparseCheckout true
  printf '%s\n' "$sub" LICENSE CREDITS.md docs/assets.md > "$dst/.git/info/sparse-checkout"
  GIT_LFS_SKIP_SMUDGE=1 git -C "$dst" fetch -q --depth 1 --filter=blob:none origin "$commit"
  git -C "$dst" checkout -q FETCH_HEAD
  echo "[$name] fetched $commit"
}

decode_dir() {  # in out
  local in="$1" out="$2" gt="$ROOT/tools/node/node_modules/.bin/gltf-transform"
  [ -x "$gt" ] || (cd "$ROOT/tools/node" && npm ci --no-audit --no-fund >/dev/null)
  mkdir -p "$out"
  find "$in" -name '*.glb' | while read -r f; do
    rel="${f#$in/}"; mkdir -p "$out/$(dirname "$rel")"
    [ -f "$out/$rel" ] || "$gt" dequantize "$f" "$out/$rel" >/dev/null   # reads meshopt, removes KHR_mesh_quantization (trimesh ignores normalized accessors)
  done
  echo "decoded $(find "$out" -name '*.glb' | wc -l) GLB files -> ${out#$ROOT/}"
}

if [ "$want" = all ] || [ "$want" = dental-scope ]; then
  fetch_sparse dental-scope "$(pin dental-scope url)" "$(pin dental-scope commit)" public/models
  decode_dir "$OUT/dental-scope/src/public/models" "$OUT/dental-scope/decoded"
fi
