#!/usr/bin/env bash
# stills.sh <outdir> <scale> <samples> SHOT:frames ... — build shots and render, 4 independent single-thread jobs
cd "$(dirname "$0")/.."; PY=../../../.venv-blender/bin/python; O=$1; SC=$2; SP=$3; shift 3
mkdir -p "$O"; export CKT_THREADS=1 PY O SC SP
printf '%s\n' "$@" | xargs -P4 -I{} sh -c 'j={}; s=${j%%:*}; [ -n "$NOBUILD" ] || $PY tools/scenes.py $s 2>&1 | grep -A9 "Error\|Traceback" ; $PY tools/render.py $O $SC $SP $j 2>&1 | grep -A9 "Error\|Traceback\|FRAME" >> $O/log.txt'
