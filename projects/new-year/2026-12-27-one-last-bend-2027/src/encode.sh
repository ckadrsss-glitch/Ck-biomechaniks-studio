#!/usr/bin/env bash
# Composite 3D frames + typography -> H.264.  encode.sh FRAMES_DIR TEXT_DIR OUT.mp4 [input_fps=30] [height=1920]
set -euo pipefail
F=$1; X=$2; OUT=$3; FPS=${4:-30}; HGT=${5:-1920}
# numbered links: also works for drafts rendered with a frame step
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; i=0
for p in "$F"/*.png; do n=$(printf %04d $i); ln -s "$(realpath "$p")" "$T/a$n.png"; ln -s "$(realpath "$X/$(basename "$p")")" "$T/b$n.png"; i=$((i+1)); done
D=$(python3 -c "print($i/$FPS)")
# light optical halation of the brightest points only (3D layer, not the text); two passes aimed at < 25 MB
K=$(python3 -c "print(round(min(13000, 23.3*8192/$D-140)))"); G=$(python3 -c "print(round($HGT/150,1))")
VF="[0]format=gbrp,split[a][h];[h]lutrgb=r='clip((val-150)*2.4,0,255)':g='clip((val-150)*2.4,0,255)':b='clip((val-150)*2.4,0,255)',gblur=sigma=$G:steps=3[g];[a][g]blend=all_mode=screen:all_opacity=0.34[s];[1]scale=-2:$HGT:flags=area[t];[s][t]overlay=format=gbrp,crop=trunc(iw/2)*2:trunc(ih/2)*2,tpad=stop_mode=clone:stop=1,fps=30,trim=duration=$D,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]"
C=(-c:v libx264 -profile:v high -level 4.2 -preset slower -b:v "${K}k" -maxrate 20M -bufsize 30M -g 60 -aq-mode 3 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv -passlogfile "$T/p")
I=(-loglevel error -y -framerate "$FPS" -i "$T/a%04d.png" -framerate "$FPS" -i "$T/b%04d.png")
ffmpeg "${I[@]}" -filter_complex "$VF" -map "[v]" "${C[@]}" -pass 1 -an -f null /dev/null
ffmpeg "${I[@]}" -f lavfi -t "$D" -i anullsrc=r=48000:cl=stereo -filter_complex "$VF" -map "[v]" -map 2:a "${C[@]}" -pass 2 -c:a aac -b:a 128k -movflags +faststart "$OUT"
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,pix_fmt:format=duration,size -of compact "$OUT"
