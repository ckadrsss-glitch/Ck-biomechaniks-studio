"""TMJ LAB EP01 - clearance of the splint against teeth and mandible over the whole on-screen path (same formulas as src/film.js skull()).
    .venv-ck/bin/python tools/check_splint_path.py   -> outputs/tmj01/splint_path.json   (mm; negative = intersection)"""
import json, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).parent)); import vox
O = Path(__file__).resolve().parents[4] / "outputs/tmj01"; d = np.load(O / "atlas.npz"); J = np.load(O / "joint.npz"); s = np.load(O / "splint.npz"); G = json.load(open(O / "assets/geo.json")); C = json.load(open(O / "voice/cues.json"))
ORG, uS, n = np.array(G["org"]), G["uSplint"], np.array(G["occN"]); D = s["D"].astype("f4"); lo, h, R, og = s["lo"], float(s["h"]), s["R"], s["org"]
smooth = lambda x: (lambda q: q * q * (3 - 2 * q))(np.clip(x, 0, 1)); eio = lambda x: (lambda q: 4 * q ** 3 if q < .5 else 1 - (-2 * q + 2) ** 3 / 2)(np.clip(x, 0, 1)); ramp = lambda t, a, b, e: e((t - a) / (b - a))
def grp(g): return np.concatenate([d[k] for k in d.files if k.startswith(g + "|") and k.count("|") == 1]).astype(float) - ORG
U, L, M = grp("upper"), grp("lower"), grp("mandible"); s4 = C["l7"] - .25; s5 = C["l9"] - .1
def jaw(P, u): a = np.interp(u, J["uu"], J["ALPHA"]); y = np.interp(u, J["uu"], J["DY"][:, 0]) - J["DY"][0, 0]; z = np.interp(u, J["uu"], J["DZ"]) - J["DZ"][0]; return np.c_[P[:, 0], P[:, 1] * np.cos(a) - P[:, 2] * np.sin(a) + y, P[:, 1] * np.sin(a) + P[:, 2] * np.cos(a) + z]
def dist(P, off): q = (P - off + ORG - og) @ R.T; ok = (q > lo).all(1) & (q < lo + h * (np.array(D.shape) - 1)).all(1); return float(vox.sample(D, lo, h, q[ok]).min()) if ok.any() else 9.0
from film_path import splint_offset, jaw_u
rows = []
for t in np.arange(C["dazhe"] - .25, s5 + .3, 1 / 30):
    o = splint_offset(t, C, n, ramp, smooth, eio); u = jaw_u(t, C, s4, uS, ramp, eio); rows.append((round(float(t), 3), dist(U, o), dist(jaw(L, u), o), dist(jaw(M, u), o)))
r = np.array(rows); rep = {k: {"min_mm": round(float(r[:, i].min()), 3), "at_s": float(r[r[:, i].argmin(), 0])} for i, k in ((1, "upper_teeth"), (2, "lower_teeth"), (3, "mandible"))}; rep["frames"] = len(r); (O / "splint_path.json").write_text(json.dumps(rep, indent=1)); print(rep)
