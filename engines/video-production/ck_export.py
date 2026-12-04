"""CK export + technical QC (ffmpeg / ffprobe).

Presets (config/brand.json "export"): master (high quality, no size cap), reels (H.264 + AAC, <= 25 MB),
compact (<= 10 MB). Two-pass bitrate targeting is used when a size cap applies.

    python3 ck_export.py encode <frames_dir> <out.mp4> [--audio a.wav] [--preset reels]
    python3 ck_export.py probe <file.mp4>        # Technical QC report (JSON)
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "common"))
import ck_common as C  # noqa: E402

EXP = C.brand()["export"]


def _run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(" ".join(cmd) + "\n" + r.stderr[-2000:])
    return r


def encode(frames_dir: Path, out: Path, audio: Path | None = None, preset: str = "reels", fps: int | None = None) -> dict:
    fps = fps or EXP["fps"]
    out = Path(out); out.parent.mkdir(parents=True, exist_ok=True)
    pattern = str(Path(frames_dir) / "%05d.png")
    n = len(list(Path(frames_dir).glob("*.png")))
    dur = n / fps
    base = ["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps), "-i", pattern]
    if audio:
        base += ["-i", str(audio)]
    else:   # Reels standard requires an AAC track: add digital silence
        base += ["-f", "lavfi", "-t", f"{dur:.3f}", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000"]
    vf = ["-vf", f"scale={EXP['width']}:{EXP['height']}:flags=lanczos,format=yuv420p"]
    common = ["-c:v", "libx264", "-profile:v", "high", "-pix_fmt", "yuv420p", "-r", str(fps), "-movflags", "+faststart"]
    aud = ["-c:a", "aac", "-b:a", "160k" if audio else "64k", "-ar", "48000", "-shortest"]
    if preset == "master":
        _run(base + vf + common + ["-crf", "14", "-preset", "slow"] + aud + [str(out)])
    else:
        cap_mb = EXP["max_mb"] if preset == "reels" else EXP["compact_max_mb"]
        audio_kbps = 160 if audio else 64
        v_kbps = int(min(12000, (cap_mb * 8192 * 0.94) / max(dur, 1) - audio_kbps))
        log = str(out.with_suffix(".2pass"))
        _run(base + vf + common + ["-b:v", f"{v_kbps}k", "-preset", "medium", "-pass", "1", "-passlogfile", log, "-an", "-f", "mp4", "/dev/null"])
        _run(base + vf + common + ["-b:v", f"{v_kbps}k", "-maxrate", f"{int(v_kbps*1.5)}k", "-bufsize", f"{v_kbps*2}k",
                                   "-preset", "medium", "-pass", "2", "-passlogfile", log] + aud + [str(out)])
        for f in out.parent.glob(out.stem + ".2pass*"):
            f.unlink()
    return probe(out)


def probe(path: Path) -> dict:
    r = _run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)])
    j = json.loads(r.stdout)
    v = next((s for s in j["streams"] if s["codec_type"] == "video"), {})
    a = next((s for s in j["streams"] if s["codec_type"] == "audio"), None)
    num, den = (v.get("r_frame_rate", "0/1").split("/") + ["1"])[:2]
    size_mb = int(j["format"]["size"]) / 1048576
    rep = {
        "file": str(path), "size_mb": round(size_mb, 2), "duration_s": round(float(j["format"]["duration"]), 3),
        "width": v.get("width"), "height": v.get("height"), "fps": round(int(num) / int(den), 3),
        "video_codec": v.get("codec_name"), "pix_fmt": v.get("pix_fmt"), "profile": v.get("profile"),
        "audio_codec": a.get("codec_name") if a else None, "audio_rate": a.get("sample_rate") if a else None,
        "faststart": None,
    }
    checks = {
        "resolution_1080x1920": rep["width"] == EXP["width"] and rep["height"] == EXP["height"],
        "fps_30": abs(rep["fps"] - EXP["fps"]) < 0.01,
        "h264": rep["video_codec"] == "h264",
        "yuv420p": rep["pix_fmt"] == "yuv420p",
        "aac_or_silent": rep["audio_codec"] in ("aac", None),
        "size_le_25mb": size_mb <= EXP["max_mb"],
    }
    rep["checks"] = checks
    rep["pass"] = all(checks.values())
    return rep


if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "probe":
        print(json.dumps(probe(Path(sys.argv[2])), indent=1))
    elif cmd == "encode":
        a = sys.argv
        audio = Path(a[a.index("--audio") + 1]) if "--audio" in a else None
        preset = a[a.index("--preset") + 1] if "--preset" in a else "reels"
        print(json.dumps(encode(Path(a[2]), Path(a[3]), audio, preset), indent=1))
