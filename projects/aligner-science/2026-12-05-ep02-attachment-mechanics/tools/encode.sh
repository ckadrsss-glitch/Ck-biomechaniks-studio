#!/usr/bin/env bash
# Encode EP02 deliverables from rendered frames (outputs/ep02/frames*/%05d.jpg) + audio/mix.wav.
#   bash tools/encode.sh            # animatic (2-pass 2600k: < 25 MB for ~66 s)
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
O=outputs/ep02; mkdir -p $O/animatic $O/tests; T=$(mktemp -d)
enc() { # frames_dir start_frame n_frames out [audio]
  local a=(-f lavfi -i anullsrc=r=48000:cl=stereo)
  [ -n "${5:-}" ] && a=(-ss "$(echo "$2/30" | bc -l)" -i "$5")
  ffmpeg -loglevel error -y -framerate 30 -start_number "$2" -i "$1/%05d.jpg" -frames:v "$3" -c:v libx264 -preset slow -b:v 2600k -pix_fmt yuv420p -profile:v high -pass 1 -passlogfile $T/p -an -f mp4 /dev/null
  ffmpeg -loglevel error -y -framerate 30 -start_number "$2" -i "$1/%05d.jpg" "${a[@]}" -frames:v "$3" -c:v libx264 -preset slow -b:v 2600k -pass 2 -passlogfile $T/p \
    -pix_fmt yuv420p -profile:v high -c:a aac -b:a 160k -ar 48000 -shortest -movflags +faststart "$4"
}
N=$(ls $O/frames | wc -l)
enc $O/frames 0 "$N" $O/animatic/ep02_animatic.mp4 $O/audio/mix.wav
ls -la $O/animatic
