#!/usr/bin/env bash
# Encode out/frames/*.jpg + assets/audio/mix.m4a → master (high quality) + Instagram (≤ 25 MB)
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=out/final; mkdir -p "$OUT"
NAME=CK_Model-Analysis_Space-Bolton_RU_1080x1920
ffmpeg -y -v error -framerate 30 -i out/frames/f%05d.jpg -i assets/audio/mix.m4a \
  -c:v libx264 -preset slow -crf 14 -profile:v high -pix_fmt yuv420p -r 30 -g 60 -bf 2 \
  -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart "$OUT/${NAME}_master.mp4"
# Instagram: 2-pass, target ~22 MB for 75 s (video ≈ 2.2 Mb/s + AAC 128k)
DUR=75; TARGET_KBIT=$(( 22 * 8192 / DUR - 128 ))
ffmpeg -y -v error -framerate 30 -i out/frames/f%05d.jpg -c:v libx264 -preset slow -b:v ${TARGET_KBIT}k -pass 1 -passlogfile /tmp/ckpass -pix_fmt yuv420p -r 30 -an -f mp4 /dev/null
ffmpeg -y -v error -framerate 30 -i out/frames/f%05d.jpg -i assets/audio/mix.m4a -c:v libx264 -preset slow -b:v ${TARGET_KBIT}k -maxrate $((TARGET_KBIT*2))k -bufsize $((TARGET_KBIT*2))k -pass 2 -passlogfile /tmp/ckpass \
  -profile:v high -pix_fmt yuv420p -r 30 -c:a aac -b:a 128k -ar 48000 -shortest -movflags +faststart "$OUT/${NAME}_instagram.mp4"
ls -la "$OUT"
