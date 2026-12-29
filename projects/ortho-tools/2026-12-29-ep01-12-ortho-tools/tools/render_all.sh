#!/usr/bin/env bash
# render_all.sh <outdir> <scale%> <samples> <step>  — resumable: 4 single-thread workers over 10-frame chunks (existing frames are skipped)
cd "$(dirname "$0")/.."; export PY=../../../.venv-blender/bin/python O=$1 SC=$2 SP=$3 CKT_THREADS=1; ST=${4:-1}; mkdir -p "$O"
for b in build/S*.blend; do s=$(basename $b .blend); n=60; case $s in S00*) n=20;; S13*) n=120;; esac
 for ((i=0;i<n;i+=30)); do f=""; for ((j=i;j<i+30&&j<n;j+=ST)); do f="$f+$j"; done; echo "$s:${f#+}"; done; done | xargs -P4 -I{} sh -c '$PY tools/render.py $O $SC $SP {} 2>&1 | grep "FRAME\|Error" >> $O/log.txt'
