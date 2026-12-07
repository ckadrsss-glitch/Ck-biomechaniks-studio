#!/usr/bin/env bash
# Encode EP03 ALT (alternative edit) from outputs/ep03_alt/frames/%05d.jpg + outputs/ep03_alt/audio/mix.wav.
#   bash tools/encode.sh            # 2-pass 2350k video + 160k AAC: < 25 MB for ~74 s
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
O=outputs/ep03_alt; mkdir -p $O/export; T=$(mktemp -d)
N=$(ls $O/frames | wc -l)
ffmpeg -loglevel error -y -framerate 30 -start_number 0 -i $O/frames/%05d.jpg -frames:v "$N" -c:v libx264 -preset slow -b:v 2350k -pix_fmt yuv420p -profile:v high -pass 1 -passlogfile $T/p -an -f mp4 /dev/null
ffmpeg -loglevel error -y -framerate 30 -start_number 0 -i $O/frames/%05d.jpg -i $O/audio/mix.wav -frames:v "$N" -c:v libx264 -preset slow -b:v 2350k -pass 2 -passlogfile $T/p \
  -pix_fmt yuv420p -profile:v high -c:a aac -b:a 160k -ar 48000 -shortest -movflags +faststart $O/export/ep03_staging_alternative_final.mp4
ls -la $O/export/ep03_staging_alternative_final.mp4
