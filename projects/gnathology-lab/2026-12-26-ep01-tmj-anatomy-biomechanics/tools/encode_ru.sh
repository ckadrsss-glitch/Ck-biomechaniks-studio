#!/usr/bin/env bash
# final frames + Russian mix -> outputs/gnath01/EP01_FINAL_RU.mp4 (two-pass H.264 High + AAC, under 25 MB). Run from the studio root.
set -euo pipefail
O=outputs/gnath01; T=$(mktemp -d); V=(-framerate 30 -i $O/f_final/%05d.jpg)
X=(-c:v libx264 -preset slow -profile:v high -b:v ${1:-2030k} -maxrate 8M -bufsize 12M -vf "scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -passlogfile $T/p)
ffmpeg -v error -y "${V[@]}" "${X[@]}" -pass 1 -an -f null /dev/null
ffmpeg -v error -y "${V[@]}" -i $O/audio/mix.wav "${X[@]}" -pass 2 -c:a aac -b:a 160k -ar 48000 -t 88 -movflags +faststart $O/EP01_FINAL_RU.mp4
