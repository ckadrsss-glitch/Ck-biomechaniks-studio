#!/usr/bin/env bash
# Composite 3D frames + typography -> H.264.  encode.sh FRAMES_DIR TEXT_DIR OUT.mp4 [input_fps=30] [height=1920]
set -euo pipefail
F=$1; X=$2; OUT=$3; FPS=${4:-30}; HGT=${5:-1920}
# numbered links: also works for drafts rendered with a frame step
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; i=0
for p in "$F"/*.png; do n=$(printf %04d $i); ln -s "$(realpath "$p")" "$T/a$n.png"; ln -s "$(realpath "$X/$(basename "$p")")" "$T/b$n.png"; i=$((i+1)); done
D=$(python3 -c "print($i/$FPS)")
ffmpeg -loglevel error -y -framerate "$FPS" -i "$T/a%04d.png" -framerate "$FPS" -i "$T/b%04d.png" -f lavfi -t "$D" -i anullsrc=r=48000:cl=stereo \
 -filter_complex "[1]scale=-2:$HGT:flags=area[t];[0][t]overlay=format=rgb,crop=trunc(iw/2)*2:trunc(ih/2)*2,fps=30,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]" -map "[v]" -map 2:a \
 -c:v libx264 -profile:v high -level 4.2 -preset slow -crf 14 -maxrate 12M -bufsize 20M -g 60 \
 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv -c:a aac -b:a 128k -movflags +faststart "$OUT"
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,pix_fmt:format=duration,size -of compact "$OUT"
