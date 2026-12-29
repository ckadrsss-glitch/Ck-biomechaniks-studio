#!/usr/bin/env bash
# render_plates.sh <outdir> <scale> <samples> <step> [jobs] - resumable: finished frames are skipped
cd "$(dirname "$0")/../../../.." || exit 1; F=$(ls -d projects/surgical-adjuncts/*corticotomy-vs-fiberotomy); O=$1; S=$2; N=$3; K=$4; J=${5:-4}
{ for p in "S1L 120" "S1R 120" "S2 345" "S3 225" "S4L 180" "S4R 180" "S5 300" "S6 360" "S7 105" "S8L 180" "S8R 180"; do set -- $p; for ((a=0;a<$2;a+=30)); do echo "$1 $a $((a+30))"; done; done; } |
  xargs -P "$J" -L 1 bash -c '.venv-blender/bin/python '"$F"'/src/film.py $0 '"$S $N"' $1 $(( $2 < 9999 ? $2 : 9999 )) '"$K $O"' 2>&1 | grep -E "^S[0-9]|Error"'
