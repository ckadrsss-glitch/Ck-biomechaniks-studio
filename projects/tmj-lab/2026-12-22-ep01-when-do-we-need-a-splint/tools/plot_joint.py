"""Contact sheet of the section poses (QA): python tools/plot_joint.py out.png"""
import sys; from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent)); import vox, numpy as np, matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
R = Path(__file__).resolve().parents[4] / "outputs/tmj01"; d = np.load(R / "joint.npz"); XS, SEC, C0, h, lo = float(d["XS"]), int(d["SEC"]), d["C0"], float(d["h"]), d["lo"]
T, M = d["T"][int(round((XS - lo[0]) / h))].astype(float), d["M"][int(round((XS - lo[0]) / h))].astype(float)
y = lo[1] + h * np.arange(T.shape[0]); z = lo[2] + h * np.arange(T.shape[1]); f, ax = plt.subplots(2, 5, figsize=(26, 11)); plt.figure(98); cs = plt.contour(z, y, M, [0]).allsegs[0]
NU, NK = len(d["uu"]), len(d["kk"])
for r, seq in enumerate(([(0, 1), (.2, 1), (.42, 1), (.42, .5), (.42, 0)], [(0, 0), (.2, 0), (.6, 0), (.8, 0), (1, 0)])):
    for a, (u, k) in zip(ax[r], seq):
        i, j = int(round(u * (NU - 1))), int(round(k * (NK - 1))); al, dy, dz = d["ALPHA"][i], d["DY"][i, j], d["DZ"][i]
        a.contourf(z, y, T, [-99, 0], colors="#bbb"); L, U = d["LL"][i, j, SEC] + C0 + [dy, dz], d["UU"][i, j, SEC] + C0 + [dy, dz]
        for c in cs:
            w = c[:, ::-1] - C0; yy = w[:, 0] * np.cos(al) - w[:, 1] * np.sin(al); zz = w[:, 0] * np.sin(al) + w[:, 1] * np.cos(al); a.fill(zz + C0[1] + dz, yy + C0[0] + dy, color="#88a")
        a.fill(np.r_[L[:, 1], U[::-1, 1]], np.r_[L[:, 0], U[::-1, 0]], color="r"); a.set_xlim(-6, 34); a.set_ylim(1552, 1590); a.set_aspect("equal"); a.set_title(f"u={u} k={k} dy={dy:.2f} contact={np.degrees(d['PHI'][i]):.0f}")
f.tight_layout(); f.savefig(sys.argv[1], dpi=45)
