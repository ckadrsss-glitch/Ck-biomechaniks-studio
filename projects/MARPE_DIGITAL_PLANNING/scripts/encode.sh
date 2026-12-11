#!/usr/bin/env bash
# Two-pass H.264 (yuv420p, high) + AAC 48 kHz, faststart -> outputs/marpe/CK_MARPE_DIGITAL_PLANNING_FINAL.mp4 (<= 25 MB)
set -euo pipefail
cd "$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
O=outputs/marpe; A=projects/MARPE_DIGITAL_PLANNING/case_local/audio/mix.wav; T=$(mktemp -d); BR=${BR:-2600k}
N=$(ls $O/frames | wc -l)
ffmpeg -loglevel error -y -framerate 30 -i $O/frames/%05d.jpg -frames:v "$N" -c:v libx264 -preset slow -b:v $BR -pix_fmt yuv420p -profile:v high -pass 1 -passlogfile $T/p -an -f mp4 /dev/null
ffmpeg -loglevel error -y -framerate 30 -i $O/frames/%05d.jpg -i $A -frames:v "$N" -c:v libx264 -preset slow -b:v $BR -pass 2 -passlogfile $T/p \
  -pix_fmt yuv420p -profile:v high -c:a aac -b:a 160k -ar 48000 -ac 2 -map 0:v -map 1:a -movflags +faststart $O/CK_MARPE_DIGITAL_PLANNING_FINAL.mp4
ls -la $O/CK_MARPE_DIGITAL_PLANNING_FINAL.mp4
