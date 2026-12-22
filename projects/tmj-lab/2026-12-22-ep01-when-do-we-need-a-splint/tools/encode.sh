#!/usr/bin/env bash
# final frames + mix -> outputs/tmj01/CK_TMJ_LAB_EP01_SPLINT_INDICATIONS_FINAL.mp4 (two-pass H.264 High, AAC). Run from the studio root.
set -euo pipefail
O=outputs/tmj01; T=$(mktemp -d); B=${1:-3300k}; V=(-framerate 30 -i $O/frames/%05d.jpg)
X=(-c:v libx264 -preset slow -profile:v high -b:v $B -maxrate 8M -bufsize 12M -vf "scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -passlogfile $T/p)
ffmpeg -v error -y "${V[@]}" "${X[@]}" -pass 1 -an -f null /dev/null
ffmpeg -v error -y "${V[@]}" -i $O/audio/mix.wav "${X[@]}" -pass 2 -c:a aac -b:a 192k -ar 48000 -t 52.8 -movflags +faststart $O/CK_TMJ_LAB_EP01_SPLINT_INDICATIONS_FINAL.mp4
