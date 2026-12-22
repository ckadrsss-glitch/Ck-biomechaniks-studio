"""TMJ LAB EP01 - pack everything the Three.js film loads: outputs/tmj01/assets/{geo.bin, geo.json, cap_temporal.png, cap_mandible.png}.

    .venv-ck/bin/python tools/build_assets.py <Models-of-human-anatomy>/ck-skeletal-patterns/assets/skull   (AO of the legacy skull export)
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0, str(Path(__file__).parent)); import vox
O = Path(__file__).resolve().parents[4] / "outputs/tmj01"; A = O / "assets"; A.mkdir(exist_ok=True)
d = np.load(O / "atlas.npz"); J = np.load(O / "joint.npz"); XS, SEC, C0, h, lo = float(J["XS"]), int(J["SEC"]), J["C0"], float(J["h"]), J["lo"]
ORG = np.array([XS, *C0])                       # joint frame origin = condyle centre in the section plane
buf, meta, off = [], {"arrays": {}, "org": ORG.tolist()}, 0
def put(name, a, dt):
    global off
    a = np.ascontiguousarray(a, dt); b = a.tobytes(); b += b"\0" * (-len(b) % 4)
    meta["arrays"][name] = {"o": off, "n": int(a.size), "t": np.dtype(dt).name, "s": list(a.shape)}; buf.append(b); off += len(b)
def mesh(name, v, f, n, c):                    # c = rgb-ish vertex data 0..1 (ao, mask1, mask2)
    put(name + ".p", v, "f4"); put(name + ".n", np.clip(n, -1, 1) * 127, "i1"); put(name + ".c", np.clip(c, 0, 1) * 255, "u1"); put(name + ".i", f, "u4"); print(name, len(v), len(f))
def vnorm(v, f):
    n = np.zeros_like(v, dtype=float); t = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for k in range(3): np.add.at(n, f[:, k], t)
    return n / np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
pad4 = lambda n: n

# --- section halves -----------------------------------------------------------------------------------------------------
xs = lo[0] + h * np.arange(J["T"].shape[0])
def half(name, D):
    D = D.astype("f4"); occb = nd.gaussian_filter((D < 0).astype("f4"), 2.4 / h); gr = np.stack(np.gradient(nd.gaussian_filter(D, 1.0)), -1)
    H = np.maximum(D, (xs - XS)[:, None, None]).astype("f4"); m = vox.decimate(vox.iso(H, lo, h), 150000); v, f = np.asarray(m.vertices), np.asarray(m.faces)
    keep = v[f].mean(1)[:, 0] < XS - .02; f = f[keep]                              # the flat cut face is drawn by the textured cap
    u, inv = np.unique(f, return_inverse=True); v = v[u]; f = inv.reshape(-1, 3)
    n = np.stack([vox.sample(gr[..., k], lo, h, v) for k in range(3)], -1); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-6)[:, None]
    ao = 1 - np.clip(vox.sample(occb, lo, h, v + n * 1.6) * 1.9 - .15, 0, .85); mesh(name, v - ORG, f, n, np.c_[ao, ao * 0, ao * 0])
half("jt", J["T"]); half("jm", J["M"])

# --- cut faces: cortical rim, trabecular core, articular fibrocartilage lining -------------------------------------------------
PX = 20; iy = (lo[1], lo[1] + h * (J["T"].shape[1] - 1)); iz = (lo[2], lo[2] + h * (J["T"].shape[2] - 1)); W, H_ = int((iz[1] - iz[0]) * PX), int((iy[1] - iy[0]) * PX)
Y, Z = np.meshgrid(iy[1] - (np.arange(H_) + .5) / PX, iz[0] + (np.arange(W) + .5) / PX, indexing="ij"); rng = np.random.default_rng(3)
def noise(sig): x = nd.gaussian_filter(rng.standard_normal((H_, W)).astype("f4"), sig, mode="wrap"); return x / x.std()
def cap(name, D, artic, cort):
    s = nd.map_coordinates(D[int(round((XS - lo[0]) / h))].astype("f4"), [(Y - lo[1]) / h, (Z - lo[2]) / h], order=3); dep = -s
    rim = np.clip((dep - cort - .18 * noise(9)) / .35, 0, 1); n1, n2 = noise(5), noise(2.2)
    por = np.clip((np.abs(n1) * .9 + .25 * n2 - .28) / .5, 0, 1)                         # trabecular walls = |noise| ridge inverse
    cor = np.array([226, 210, 180.]) + noise(3)[..., None] * 3; bone = np.array([205, 172, 132.]); mar = np.array([112, 52, 40.])
    tr = mar + (bone - mar) * (1 - por * .85)[..., None]; col = cor * (1 - rim[..., None]) + tr * rim[..., None]
    lin = artic * np.clip((.42 - dep) / .12, 0, 1); col = col * (1 - lin[..., None]) + np.array([186, 206, 222.]) * lin[..., None]
    a = np.clip(dep * PX * .8 + .5, 0, 1); hgt = np.dstack([np.clip(col, 0, 255), a * 255]).astype("u1"); Image.fromarray(hgt, "RGBA").save(A / f"cap_{name}.png")
cy, cz = C0
ang = np.degrees(np.arctan2(Z - cz, Y - cy)); rr = np.hypot(Y - cy, Z - cz)
cap("temporal", J["T"], ((Z > 1.6) & (Z < 20) & (Y < 1583) & (Y > 1572)).astype("f4"), .75)
cap("mandible", J["M"], np.clip((95 - np.abs(ang - 10)) / 12, 0, 1) * (rr < 8), .85)
meta["cap"] = {"y": [float(iy[0] - cy), float(iy[1] - cy)], "z": [float(iz[0] - cz), float(iz[1] - cz)]}

# --- disc table + posterior attachment ----------------------------------------------------------------------------------------
use = np.where(J["X"] <= XS + .01)[0]; put("disc.L", J["LL"][:, :, use] * 1000, "i2"); put("disc.U", J["UU"][:, :, use] * 1000, "i2"); put("disc.x", J["X"][use] - XS, "f4")
put("disc.dy", J["DY"], "f4"); put("disc.dz", J["DZ"], "f4"); put("disc.a", J["ALPHA"], "f4"); meta["disc"] = {"nu": len(J["uu"]), "nk": len(J["kk"]), "nx": len(use), "ns": J["LL"].shape[3]}
T = J["T"].astype("f4"); TH, RHO = J["TH"], J["RHO"][SEC]; NR = 28; r = np.arange(3.0, 14, .1); RI = np.zeros((*J["DY"].shape, NR, 2)); RO = RI.copy()
for a in range(len(J["uu"])):
    for b in range(len(J["kk"])):
        c = C0 + [J["DY"][a, b], J["DZ"][a]]; e = (J["LL"][a, b, SEC, 3] + J["UU"][a, b, SEC, 3]) / 2; t0 = np.arctan2(e[1], e[0]); t1 = np.radians(-128); t = np.linspace(t0, t1, NR)
        ri = np.interp(t - J["ALPHA"][a], TH, RHO) - .8; Q = np.stack([np.full((NR, len(r)), XS), c[0] + r * np.cos(t)[:, None], c[1] + r * np.sin(t)[:, None]], -1)
        v = vox.sample(T, lo, h, Q.reshape(-1, 3)).reshape(NR, -1); hit = v < 0; ro = np.where(hit.any(1), r[hit.argmax(1)], 13.9) + .5
        w = np.clip((t - t1) / np.radians(45), 0, 1); ro = np.minimum(nd.gaussian_filter1d(ro, 1.2, mode="nearest"), ri + .8 + 9.5 * w ** .7); p0 = J["UU"][a, b, SEC, 3]; ro[0] = np.hypot(*p0); ro[1] = max(ro[1] * .5 + ro[0] * .5, ro[0])
        RI[a, b] = np.c_[ri * np.cos(t), ri * np.sin(t)]; RO[a, b] = np.c_[ro * np.cos(t), ro * np.sin(t)]
put("ret.I", RI * 1000, "i2"); put("ret.O", RO * 1000, "i2"); meta["ret"] = NR
s2 = T[int(round((XS - lo[0]) / h))]; zz = 21.5; col = s2[:, int(round((zz - lo[2]) / h))]; ye = lo[1] + h * np.where(col < 0)[0][lo[1] + h * np.where(col < 0)[0] > 1565][0]; meta["antT"] = [float(ye - cy), float(zz - cz)]
t = np.radians(125); meta["antM"] = [float(np.interp(t, TH, RHO) * np.cos(t)), float(np.interp(t, TH, RHO) * np.sin(t))]

# --- whole skull (atlas meshes, legacy baked AO) -------------------------------------------------------------------------------
hd = json.load(open(sys.argv[1] + ".json")); raw = open(sys.argv[1] + ".bin", "rb").read(); ch = {c["name"]: c for c in hd["chunks"]}; AO = np.frombuffer(raw, "u1", ch["ao"]["shape"][0], ch["ao"]["offset"]) / 255; ob = {o[0]: (o[2], o[3]) for o in hd["objects"]}
EN = np.frombuffer(raw, "u1", ch["enamel"]["shape"][0], ch["enamel"]["offset"])
def group(name, keys, smooth=False, tendon=False, ao=False, tgt=None):
    V, F, C_, k0 = [], [], [], 0
    for k in keys:
        v, f = d[k].astype(float), d[k + "|t"]; n = k.split("|")[1]; c = np.zeros((len(v), 3)); c[:, 0] = 1
        if ao and n in ob and ob[n][1] == len(v): c[:, 0] = AO[ob[n][0]:ob[n][0] + len(v)]; c[:, 1] = EN[ob[n][0]:ob[n][0] + len(v)]
        m2 = n[:-1] + ("r" if n[-1] == "l" else "l")                # the legacy AO of mirrored objects was baked on inverted normals: take the brighter twin
        if ao and n[-2:] in (".l", ".r") and m2 in ob and ob[m2][1] == len(v): b = AO[ob[m2][0]:ob[m2][0] + len(v)]; c[:, 0] = b if b.mean() > c[:, 0].mean() else c[:, 0]
        elif ao: print("no AO", n)
        if tendon:
            mi = [i for i, m in enumerate(d[k + "|n"]) if m == "Tendon"]; w = np.zeros(len(v)); cnt = np.zeros(len(v)); np.add.at(cnt, f.ravel(), 1); np.add.at(w, f[np.isin(d[k + "|m"], mi)].ravel(), 1); c[:, 1] = w / np.maximum(cnt, 1)
        if smooth:
            import pyvista as pv
            m = vox.pd(v, f); m["c"] = c; m = m.clean(tolerance=1e-6).triangulate(); m = m.subdivide(1, "loop") if m.is_manifold else m.subdivide(1, "linear"); v, f, c = np.asarray(m.points), m.faces.reshape(-1, 4)[:, 1:], np.asarray(m["c"])
        V.append(v); F.append(f + k0); C_.append(c); k0 += len(v)
    V, F, C_ = np.concatenate(V), np.concatenate(F), np.concatenate(C_)
    mesh(name, V - ORG, F, vnorm(V, F), C_)
K = lambda g: [k for k in d.files if k.startswith(g + "|") and k.count("|") == 1]
group("cranium", K("cranium"), ao=True); group("mandible", K("mandible"), ao=True); group("upper", K("upper"), ao=True); group("lower", K("lower"), ao=True)
group("temporalis", K("temporalis"), tendon=True); group("masseter", K("masseter"), smooth=True, tendon=True); group("brain", K("brain")); group("nerve", K("nerve"))
s = np.load(O / "splint.npz"); mesh("splint", s["v"] - ORG, s["f"], vnorm(s["v"], s["f"]), np.ones((len(s["v"]), 3))); meta["occN"] = s["R"][1].tolist()

# --- jaw closed on the splint: smallest opening u at which the lower teeth clear the splint (0.03 mm) ----------------------------------
Lw = np.concatenate([d[k] for k in K("lower")]).astype(float); D = s["D"].astype("f4"); sl, sh, R, og = s["lo"], float(s["h"]), s["R"], s["org"]
def low(u):
    a = np.interp(u, J["uu"], J["ALPHA"]); dy = np.interp(u, J["uu"], J["DY"][:, 0]) - J["DY"][0, 0]; dz = np.interp(u, J["uu"], J["DZ"]) - J["DZ"][0]; w = Lw - ORG
    return np.c_[w[:, 0], w[:, 1] * np.cos(a) - w[:, 2] * np.sin(a) + dy, w[:, 1] * np.sin(a) + w[:, 2] * np.cos(a) + dz] + ORG
def clr(u): q = (low(u) - og) @ R.T; ok = (q > sl).all(1) & (q < sl + sh * (np.array(D.shape) - 1)).all(1); return vox.sample(D, sl, sh, q[ok]).min() if ok.any() else 9
us = np.linspace(0, .6, 121); cl = np.array([clr(u) for u in us]); i = np.where(cl < .03)[0]; us_ = us[i[-1] + 1] if len(i) else 0; meta["uSplint"] = float(us_); print("u at splint contact", us_, "clearance", clr(us_))
(A / "geo.bin").write_bytes(b"".join(buf)); (A / "geo.json").write_text(json.dumps(meta)); print("bytes", off)
