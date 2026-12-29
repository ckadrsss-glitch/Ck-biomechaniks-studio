#!/usr/bin/env bash
# encode.sh <framesDir with %05d.jpg> <out.mp4> - H.264 High, 30 fps, two-pass, silent AAC track, <= 25 MB for 60 s
set -e; F=$1; O=$2; T=$(mktemp -d); V="-framerate 30 -i $F/%05d.jpg"; C="-c:v libx264 -preset slow -profile:v high -pix_fmt yuv420p -b:v 2900k -maxrate 6000k -bufsize 9000k -g 60 -passlogfile $T/p"
VF="scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p"; M="-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv"
ffmpeg -v error -y $V -vf "$VF" $C $M -pass 1 -an -f null /dev/null
ffmpeg -v error -y $V -f lavfi -i anullsrc=r=48000:cl=stereo -vf "$VF" $C $M -pass 2 -c:a aac -b:a 64k -t 60 -movflags +faststart "$O"
rm -r "$T"; ls -l "$O"
