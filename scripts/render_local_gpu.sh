#!/usr/bin/env bash
# CK BIOMECHANICS STUDIO — run Phase 1 renders on a LOCAL machine with a GPU (Phase 1 §13).
# The cloud session has no GPU (Cycles CPU); this wrapper is for the owner's workstation.
#
#   bash scripts/setup_env.sh                       # once (creates .venv-ck and .venv-blender with bpy 4.2)
#   bash scripts/render_local_gpu.sh statics master # V2-A..H at MASTER (256 samples)
#   bash scripts/render_local_gpu.sh seating hq     # V2-I quality version (1080x1920 plates)
#   bash scripts/render_local_gpu.sh type           # V2-J / V2-K from the V2-I hq plates
#
# CK_GPU=1 makes every Blender call add --gpu: ck_blender_render.py then tries OPTIX, CUDA, METAL, HIP, ONEAPI in
# that order and falls back to CPU if none has a device (the log line "device" in the report shows which ran).
# Render times are written to outputs/benchmarks_v2/report.json and V2-I/V2-I_<quality>.json.
set -euo pipefail
cd "$(dirname "$0")/.."
export CK_GPU=1
PY=.venv-ck/bin/python
case "${1:-}" in
  statics) $PY scripts/bench_v2.py A B C D E F G H --quality "${2:-master}" ;;
  seating) $PY scripts/bench_v2_seating.py --quality "${2:-hq}" ;;
  type)    $PY scripts/bench_v2_type.py J K --plates "${2:-hq}" ;;
  *) echo "usage: $0 statics [preview|review|master] | seating [preview|hq] | type [preview|hq]"; exit 2 ;;
esac
