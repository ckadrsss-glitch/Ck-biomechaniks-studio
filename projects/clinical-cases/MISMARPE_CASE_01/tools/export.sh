#!/usr/bin/env bash
# MISMARPE_CASE_01 deliverables from outputs/mismarpe01/frames + audio mixes.
#   bash tools/export.sh     # -> outputs/mismarpe01/final/CK_MISMARPE_REAL_CASE_PART01_{FINAL,NOVOICE}.mp4, _COVER.png, _SUBTITLES.srt
# Two-pass H.264 High, 2900k video + AAC 160k: ~22 MB for 59 s (limit 25 MB). Frames are 1080x1920 @30.
set -euo pipefail
cd "$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
O=outputs/mismarpe01; F=$O/final; mkdir -p $F; T=$(mktemp -d); N=$(ls $O/frames | wc -l)
NAME=CK_MISMARPE_REAL_CASE_PART01
enc() { # audio out
  ffmpeg -loglevel error -y -framerate 30 -i $O/frames/%05d.jpg -frames:v $N -c:v libx264 -preset slow -b:v 2900k -pix_fmt yuv420p -profile:v high \
    -pass 1 -passlogfile $T/p -an -f mp4 /dev/null
  ffmpeg -loglevel error -y -framerate 30 -i $O/frames/%05d.jpg -i "$1" -frames:v $N -c:v libx264 -preset slow -b:v 2900k -pass 2 -passlogfile $T/p \
    -pix_fmt yuv420p -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 160k -ar 48000 -shortest -movflags +faststart "$2"
}
enc $O/audio/mix_voice.wav $F/${NAME}_FINAL.mp4
enc $O/audio/mix_novoice.wav $F/${NAME}_NOVOICE.mp4
python3 -I - "$O" "$F/${NAME}_SUBTITLES.srt" <<'PY'
import json, sys
o, out = sys.argv[1], sys.argv[2]
subs = json.load(open(f"{o}/voice/cues.json"))["subs"]
ts = lambda s: f"{int(s // 3600):02d}:{int(s % 3600 // 60):02d}:{int(s % 60):02d},{int(round(s % 1 * 1000)) % 1000:03d}"
with open(out, "w", encoding="utf-8") as f:
    for i, s in enumerate(subs, 1):
        f.write(f"{i}\n{ts(s['t0'])} --> {ts(s['t1'] + 0.2)}\n{s['text']}\n\n")
PY
echo done; ls -la $F
