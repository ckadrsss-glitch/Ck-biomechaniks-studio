#!/usr/bin/env bash
# Encode EP01 v3 deliverables from rendered frames (outputs/ep01v3/frames*/%05d.jpg) + audio/mix.wav.
#   bash tools/encode.sh            # animatic + 5 s opening tests A/B/C
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
O=outputs/ep01v3; mkdir -p $O/animatic $O/tests; T=$(mktemp -d)
enc() { # frames_dir start_frame n_frames out [audio]
  local a=(-f lavfi -i anullsrc=r=48000:cl=stereo)
  [ -n "${5:-}" ] && a=(-ss "$(echo "$2/30" | bc -l)" -i "$5")
  ffmpeg -loglevel error -y -framerate 30 -start_number "$2" -i "$1/%05d.jpg" -frames:v "$3" -c:v libx264 -preset slow -b:v 2600k -pix_fmt yuv420p -profile:v high -pass 1 -passlogfile $T/p -an -f mp4 /dev/null
  ffmpeg -loglevel error -y -framerate 30 -start_number "$2" -i "$1/%05d.jpg" "${a[@]}" -frames:v "$3" -c:v libx264 -preset slow -b:v 2600k -pass 2 -passlogfile $T/p \
    -pix_fmt yuv420p -profile:v high -c:a aac -b:a 160k -ar 48000 -shortest -movflags +faststart "$4"
}
N=$(ls $O/frames | wc -l)
enc $O/frames 0 "$N" $O/animatic/ep01v3_animatic.mp4 $O/audio/mix.wav
enc $O/frames 0 150 $O/tests/ep01v3_open_A_5s.mp4 $O/audio/mix.wav
for v in B C; do enc $O/frames_$v 0 150 $O/tests/ep01v3_open_${v}_5s.mp4 $O/audio/mix.wav; done
ls -la $O/animatic $O/tests
