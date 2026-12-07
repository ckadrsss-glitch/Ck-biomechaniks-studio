"""EP03 v2 (original) vs EP03 ALT (alternative edit): internal difference report (not a model of any platform's matching).

    .venv-ck/bin/python projects/aligner-science/2026-12-07-ep03-staging-alt/tools/compare.py
    -> outputs/ep03_alt/compare/{report.json, phash_ssim.csv, pairs.jpg}

Metrics (own implementations, numpy/scipy only):
  * pHash: 32x32 grey -> 2-D DCT -> top-left 8x8 (minus DC) vs median -> 64 bits; Hamming distance 0..64.
  * SSIM: Wang et al. 2004, Gaussian window sigma 1.5, on 270x480 grey frames at equal timestamps (1 per second).
  * Edit sequence: cut times from ffmpeg scene score (> 0.30) for both files; matched within +-0.25 s.
  * Audio: VO stem identical by design; compare the music bed and SFX stems and the full mixes
    (Pearson on 16 kHz mono; cosine similarity of 1/3-octave band energy envelopes; chroma similarity of the beds).
"""
import json, subprocess, re
from pathlib import Path
import numpy as np
from scipy.fft import dctn
from scipy.ndimage import gaussian_filter
from scipy.io import wavfile
from scipy.signal import stft
from PIL import Image

ROOT = Path(__file__).resolve().parents[4]
A = ROOT / "outputs/ep03/export/ep03_instagram_final_v2.mp4"
B = ROOT / "outputs/ep03_alt/export/ep03_staging_alternative_final.mp4"
O = ROOT / "outputs/ep03_alt/compare"; O.mkdir(parents=True, exist_ok=True)

def frames(path, fps=1, size=(270, 480)):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-vf", f"fps={fps},scale={size[0]}:{size[1]},format=gray", "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, size[1], size[0]).astype(np.float64)

def phash(img):
    s = np.asarray(Image.fromarray(img.astype(np.uint8)).resize((32, 32), Image.LANCZOS), np.float64)
    d = dctn(s, norm="ortho")[:8, :8].flatten()[1:]
    return d > np.median(d)

def ssim(x, y, L=255.0):
    C1, C2 = (0.01 * L) ** 2, (0.03 * L) ** 2
    mx, my = gaussian_filter(x, 1.5), gaussian_filter(y, 1.5)
    sxx, syy, sxy = gaussian_filter(x * x, 1.5) - mx ** 2, gaussian_filter(y * y, 1.5) - my ** 2, gaussian_filter(x * y, 1.5) - mx * my
    return float((((2 * mx * my + C1) * (2 * sxy + C2)) / ((mx ** 2 + my ** 2 + C1) * (sxx + syy + C2))).mean())

def cuts(path, th=0.30):
    r = subprocess.run(["ffmpeg", "-v", "info", "-i", str(path), "-vf", f"select='gt(scene,{th})',showinfo", "-an", "-f", "null", "-"], capture_output=True, text=True)
    return [round(float(m), 2) for m in re.findall(r"pts_time:([0-9.]+)", r.stderr)]

def audio(path_or_wav, sr=16000):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path_or_wav), "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float64) / 32768

def bands(x, sr=16000):
    f, _, Z = stft(x, sr, nperseg=1024, noverlap=512); P = np.abs(Z) ** 2
    edges = 62.5 * 2 ** (np.arange(0, 22) / 3); E = []
    for lo, hi in zip(edges[:-1], edges[1:]):
        m = (f >= lo) & (f < hi)
        if m.any(): E.append(np.log10(P[m].sum(0) + 1e-10))
    return np.array(E)

def chroma(x, sr=16000):
    f, _, Z = stft(x, sr, nperseg=4096, noverlap=2048); P = np.abs(Z) ** 2; m = (f > 60) & (f < 2000)
    pc = np.round(12 * np.log2(f[m] / 440.0)).astype(int) % 12; C = np.zeros((12, P.shape[1]))
    for k in range(12): C[k] = P[m][pc == k].sum(0)
    return C / (C.sum(0, keepdims=True) + 1e-12)

def pear(a, b): n = min(len(a), len(b)); return float(np.corrcoef(a[:n], b[:n])[0, 1])
def cosenv(a, b):
    n = min(a.shape[1], b.shape[1]); a, b = a[:, :n].flatten(), b[:, :n].flatten(); a, b = a - a.mean(), b - b.mean()
    return float(a @ b / (np.linalg.norm(a) * np.linalg.norm(b)))

fa, fb = frames(A), frames(B); n = min(len(fa), len(fb))
rows = [(i, int((phash(fa[i]) != phash(fb[i])).sum()), ssim(fa[i], fb[i])) for i in range(n)]
self_rows = [int((phash(fa[i]) != phash(fa[min(n - 1, i + 1)])).sum()) for i in range(n - 1)]   # reference: original vs itself +1 s
(O / "phash_ssim.csv").write_text("t_s,phash_hamming,ssim\n" + "\n".join(f"{i},{h},{s:.4f}" for i, h, s in rows))
ham = np.array([r[1] for r in rows]); ss = np.array([r[2] for r in rows])
first = {"t0_phash": rows[0][1], "t0_ssim": round(rows[0][2], 4), "first5s_mean_ssim": round(float(ss[:6].mean()), 4), "first5s_mean_phash": round(float(ham[:6].mean()), 1)}
ca, cb = cuts(A), cuts(B); matched = sum(any(abs(x - y) <= 0.25 for y in ca) for x in cb)
xa, xb = audio(A), audio(B)
st_a = audio(ROOT / "outputs/ep03/audio/bed.wav") , audio(ROOT / "outputs/ep03_alt/audio/bed.wav")
sf_a = audio(ROOT / "outputs/ep03/audio/sfx_v2.wav"), audio(ROOT / "outputs/ep03_alt/audio/sfx_alt.wav")
ch = [chroma(s) for s in st_a]; nch = min(ch[0].shape[1], ch[1].shape[1])
rep = {
  "files": {"original": str(A.relative_to(ROOT)), "alternative": str(B.relative_to(ROOT))},
  "note": "internal difference metrics only; they do not reproduce or predict any platform's duplicate-detection algorithm",
  "frames_compared": n,
  "phash_hamming": {"mean": round(float(ham.mean()), 1), "median": float(np.median(ham)), "min": int(ham.min()), "share_ge_10": round(float((ham >= 10).mean()), 3),
                    "reference_original_vs_itself_shifted_1s_mean": round(float(np.mean(self_rows)), 1)},
  "ssim": {"mean": round(float(ss.mean()), 4), "median": round(float(np.median(ss)), 4), "max": round(float(ss.max()), 4), "share_gt_0_8": round(float((ss > 0.8).mean()), 3)},
  "opening": first,
  "edit_sequence": {"cuts_original": ca, "cuts_alternative": cb, "n_original": len(ca), "n_alternative": len(cb), "alt_cuts_matching_original_pm0_25s": matched},
  "audio": {"mix_pearson": round(pear(xa, xb), 4), "mix_band_envelope_cosine": round(cosenv(bands(xa), bands(xb)), 4),
            "bed_pearson": round(pear(*st_a), 4), "bed_chroma_cosine": round(float(np.mean(np.sum(ch[0][:, :nch] * ch[1][:, :nch], 0) / (np.linalg.norm(ch[0][:, :nch], axis=0) * np.linalg.norm(ch[1][:, :nch], axis=0) + 1e-12))), 4),
            "sfx_pearson": round(pear(*sf_a), 4), "vo": "identical by design (same Prince Nuri take)"},
}
(O / "report.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1))
# side-by-side pairs at 6 timestamps for the QC sheet
idx = [0, 3, 12, 30, 48, 66]; W, H = 270, 480; sheet = Image.new("L", (W * len(idx), H * 2))
for j, i in enumerate(i for i in idx if i < n):
    sheet.paste(Image.fromarray(fa[i].astype(np.uint8)), (j * W, 0)); sheet.paste(Image.fromarray(fb[i].astype(np.uint8)), (j * W, H))
sheet.save(O / "pairs.jpg", quality=85)
print(json.dumps({k: rep[k] for k in ("phash_hamming", "ssim", "opening", "audio")}, ensure_ascii=False, indent=1))
print("cuts", len(ca), len(cb), "matched", matched)
