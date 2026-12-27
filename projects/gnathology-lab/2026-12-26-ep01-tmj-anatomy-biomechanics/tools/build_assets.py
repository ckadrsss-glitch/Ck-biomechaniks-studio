"""CK GNATHOLOGY LAB EP01 - film + Blender data: outputs/gnath01/assets/{geo.bin, geo.json, cap_*.png} and outputs/gnath01/scene.npz

    .venv-ck/bin/python tools/build_assets.py <Models-of-human-anatomy>/ck-skeletal-patterns/assets/skull      (baked AO of the legacy export, read only)

Muscles: atlas meshes; per-vertex weight 0 = moves with the skull / hyoid, 1 = moves with the mandible, harmonic in between (linear skinning).
"""
import json, sys
from pathlib import Path
import numpy as np, pyvista as pv, scipy.sparse as sp
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree
from scipy import ndimage as nd
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent)); import vox
ROOT = Path(__file__).resolve().parents[4]; O = ROOT / "outputs/gnath01"; A = O / "assets"; A.mkdir(exist_ok=True)
d = dict(np.load(ROOT / "outputs/tmj01/atlas.npz")); d.update(np.load(O / "atlas_extra.npz")); J = np.load(O / "joint.npz"); SF = np.load(O / "soft.npz")
XS, C0, h, lo = float(J["XS"]), J["C0"], float(J["h"]), J["lo"]; ORG = np.array([XS, *C0]); NU = len(J["uu"])
buf, meta, off, SC = [], {"arrays": {}, "org": ORG.tolist()}, 0, {}
def put(name, a, dt):
    global off
    a = np.ascontiguousarray(a, dt); b = a.tobytes(); b += b"\0" * (-len(b) % 4); meta["arrays"][name] = {"o": off, "n": int(a.size), "t": np.dtype(dt).name, "s": list(a.shape)}; buf.append(b); off += len(b)
def vnorm(v, f):
    n = np.zeros_like(v, dtype=float); t = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for k in range(3): np.add.at(n, f[:, k], t)
    return n / np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
def mesh(name, v, f, n, c):
    put(name + ".p", v, "f4"); put(name + ".n", np.clip(n, -1, 1) * 127, "i1"); put(name + ".c", np.clip(c, 0, 1) * 255, "u1"); put(name + ".i", f, "u4"); SC[name + "|v"] = v.astype("f4"); SC[name + "|t"] = f.astype("i4"); SC[name + "|c"] = c.astype("f4"); print(f"{name:12s} {len(v):7d} {len(f):7d}")

# ---- smooth joint bones (closed solids of the voxel box) -------------------------------------------------------------------------------
def bone(name, D):
    D = D.astype("f4"); occ = nd.gaussian_filter((D < 0).astype("f4"), 2.4 / h); gr = [nd.gaussian_filter(g, .6) for g in np.gradient(nd.gaussian_filter(D, .8))]
    for ax in range(3): D[(slice(None),) * ax + (0,)] = D[(slice(None),) * ax + (-1,)] = 1.0
    m = vox.decimate(vox.iso(D, lo, h), 170000); v, f = np.asarray(m.vertices), np.asarray(m.faces); n = np.stack([vox.sample(g, lo, h, v) for g in gr], -1); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-6)[:, None]
    ao = 1 - np.clip(vox.sample(occ, lo, h, v + n * 1.6) * 1.9 - .15, 0, .85); mesh(name, v - ORG, f, n, np.c_[ao, ao * 0, ao * 0])
bone("jt", J["T"]); bone("jm", J["M"])

# ---- cut faces in the section plane: cortical rim, trabecular core, articular fibrocartilage lining --------------------------------------
PX = 20; iy = (lo[1], lo[1] + h * (J["T"].shape[1] - 1)); iz = (lo[2], lo[2] + h * (J["T"].shape[2] - 1)); W, H_ = int((iz[1] - iz[0]) * PX), int((iy[1] - iy[0]) * PX)
Y, Z = np.meshgrid(iy[1] - (np.arange(H_) + .5) / PX, iz[0] + (np.arange(W) + .5) / PX, indexing="ij"); rng = np.random.default_rng(3)
def noise(sig): x = nd.gaussian_filter(rng.standard_normal((H_, W)).astype("f4"), sig, mode="wrap"); return x / x.std()
def cap(name, D, artic, cort):
    s = nd.map_coordinates(D[int(round((XS - lo[0]) / h))].astype("f4"), [(Y - lo[1]) / h, (Z - lo[2]) / h], order=3); dep = -s; rim = np.clip((dep - cort - .18 * noise(9)) / .35, 0, 1)
    por = np.clip((np.abs(noise(5)) * .9 + .25 * noise(2.2) - .28) / .5, 0, 1); cor = np.array([232, 218, 190.]) + noise(3)[..., None] * 3; tr = np.array([112, 52, 40.]) + (np.array([208, 176, 136.]) - [112, 52, 40]) * (1 - por * .85)[..., None]
    col = cor * (1 - rim[..., None]) + tr * rim[..., None]; lin = artic * np.clip((.42 - dep) / .12, 0, 1); col = col * (1 - lin[..., None]) + np.array([186, 206, 222.]) * lin[..., None]
    Image.fromarray(np.dstack([np.clip(col, 0, 255), np.clip(dep * PX * .8 + .5, 0, 1) * 255]).astype("u1"), "RGBA").save(A / f"cap_{name}.png")
ang = np.degrees(np.arctan2(Z - C0[1], Y - C0[0])); rr = np.hypot(Y - C0[0], Z - C0[1])
cap("temporal", J["T"], ((Z > 1.6) & (Z < 22) & (Y < 1583) & (Y > 1572)).astype("f4"), .75); cap("mandible", J["M"], np.clip((95 - np.abs(ang - 10)) / 12, 0, 1) * (rr < 8), .85)
meta["cap"] = {"y": [float(iy[0] - C0[0]), float(iy[1] - C0[0])], "z": [float(iz[0] - C0[1]), float(iz[1] - C0[1])]}

# ---- motion + soft tissue tables --------------------------------------------------------------------------------------------------------
for k, a in (("dy", J["DY"]), ("dz", J["DZ"]), ("al", J["ALPHA"]), ("op", J["op"]), ("phi", J["PHI"])): put("m." + k, a, "f4")
meta["nu"] = NU; meta["soft"] = [k for k in SF.files if "|" not in k and k != "ORG"]; meta["disc"] = {"nx": int(J["LL"].shape[1]), "ns": int(J["LL"].shape[2]), "sec": int(J["SEC"])}
for k in meta["soft"]: assert np.abs(SF[k]).max() < 32; put("s." + k + ".v", np.round(SF[k] * 1000), "i2"); put("s." + k + ".i", SF[k + "|t"], "u4")

# ---- whole skull -------------------------------------------------------------------------------------------------------------------------
hd = json.load(open(sys.argv[1] + ".json")); raw = open(sys.argv[1] + ".bin", "rb").read(); ch = {c["name"]: c for c in hd["chunks"]}; AO, EN = [np.frombuffer(raw, "u1", ch[k]["shape"][0], ch[k]["offset"]) / 255 for k in ("ao", "enamel")]; ob = {o[0]: (o[2], o[3]) for o in hd["objects"]}
K = lambda g: [k for k in d if k.startswith(g + "|") and k.count("|") == 1]
def group(name, keys):
    V, F, C_, k0 = [], [], [], 0
    for k in keys:
        v, f = d[k].astype(float), d[k + "|t"]; n = k.split("|")[1]; c = np.zeros((len(v), 3)); c[:, 0] = 1; m2 = n[:-1] + ("r" if n[-1] == "l" else "l")
        if n in ob and ob[n][1] == len(v): s = slice(ob[n][0], ob[n][0] + len(v)); c[:, 0], c[:, 1] = AO[s], EN[s]
        if n[-2:] in (".l", ".r") and m2 in ob and ob[m2][1] == len(v): b = AO[ob[m2][0]:ob[m2][0] + len(v)]; c[:, 0] = b if b.mean() > c[:, 0].mean() else c[:, 0]     # mirrored objects: AO baked on inverted normals
        V.append(v); F.append(f + k0); C_.append(c); k0 += len(v)
    V, F, C_ = map(np.concatenate, (V, F, C_)); mesh(name, V - ORG, F, vnorm(V, F), C_); return V
CR = group("cranium", K("cranium")); MD = group("mandible", K("mandible")); UP = group("upper", K("upper")); LW = group("lower", K("lower")); HY = group("hyoid", K("hyoid"))

# ---- muscles -------------------------------------------------------------------------------------------------------------------------------
def dense(k): v, f = d[k].astype(float), d[k + "|t"]; t = v[f]; return np.concatenate([v] + [np.einsum("k,nkj->nj", np.array(b), t) for b in ((1/3, 1/3, 1/3), (.5, .5, 0), (0, .5, .5), (.5, 0, .5), (.66, .17, .17), (.17, .66, .17), (.17, .17, .66))])
tC, tM, tH = cKDTree(np.concatenate([dense(k) for k in K("cranium")])), cKDTree(dense("mandible|Mandible")), cKDTree(dense("hyoid|Hyoid bone"))
def weights(v, f, hyo):
    a, b = (tH if hyo else tC).query(v)[0], tM.query(v)[0]; F0, F1 = (a < 1.8) & (b > a + 2.0), (b < 1.8) & (a > b + 1.0)
    if hyo: F0 |= tC.query(v)[0] < 1.5
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); n = len(v); W = sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr(); W = ((W + W.T) > 0).astype(float); lab = sp.csgraph.connected_components(W)[1]
    w = np.clip(a / (a + b), 0, 1); w = w * w * (3 - 2 * w)
    for c in np.unique(lab):
        q = np.where(lab == c)[0]; fx = F0[q] | F1[q]
        if not F0[q].any(): F0[q[a[q].argsort()[:max(3, len(q) // 40)]]] = True
        if not F1[q].any(): F1[q[b[q].argsort()[:max(3, len(q) // 40)]]] = True
        fx = F0[q] | F1[q]; L = sp.csr_matrix(sp.diags(np.asarray(W[q][:, q].sum(1)).ravel()) - W[q][:, q]); fr = np.where(~fx)[0]; bd = np.where(fx)[0]; vb = (F1[q] & ~F0[q])[bd].astype(float); w[q[bd]] = vb
        if len(fr): w[q[fr]] = spsolve(L[fr][:, fr].tocsc(), -L[fr][:, bd] @ vb)
    return np.clip(w, 0, 1)
def axial(v):                                       # lateral pterygoid: linear from the skull origin (medial) to the condylar neck (lateral)
    q = np.abs(v[:, 0]); a, b = v[q <= np.quantile(q, .08)].mean(0), v[q >= np.quantile(q, .92)].mean(0); s = (v - a) @ (b - a) / ((b - a) @ (b - a)); return np.clip((s - .05) / .85, 0, 1)
def smooth(v, f, c, n):
    m = vox.pd(v, f); m["c"] = c; m = m.clean(tolerance=1e-6).triangulate(); m = m.subdivide(n, "loop") if (n and m.is_manifold) else (m.subdivide(n, "linear") if n else m); return np.asarray(m.points, float), m.faces.reshape(-1, 4)[:, 1:], np.asarray(m["c"])
def muscle(name, keys, n, mode="jaw"):
    V, F, C_, k0 = [], [], [], 0
    for k in keys:
        v, f = d[k].astype(float), d[k + "|t"]; mi = [i for i, m in enumerate(d[k + "|n"]) if m == "Tendon"]; w = np.zeros(len(v)); cnt = np.zeros(len(v)); np.add.at(cnt, f.ravel(), 1); np.add.at(w, f[np.isin(d[k + "|m"], mi)].ravel(), 1); c = np.ones((len(v), 3)); c[:, 1] = w / np.maximum(cnt, 1)
        v, f, c = smooth(v, f, c, n); c[:, 2] = 0 if mode == "fixed" or "Posterior belly" in k or "Intermediate" in k else axial(v) if name.startswith("lpt") else weights(v, f, mode == "hyoid"); V.append(v); F.append(f + k0); C_.append(c); k0 += len(v)
    V, F, C_ = map(np.concatenate, (V, F, C_)); mesh(name, V - ORG, F, vnorm(V, F), C_); return V, C_[:, 2]
MU = {"temporalis": muscle("temporalis", K("temporalis"), 0), "masseter": muscle("masseter", K("masseter"), 1), "mpt": muscle("mpt", K("mpt"), 2), "lpt_sup": muscle("lpt_sup", K("lpt_sup"), 2), "lpt_inf": muscle("lpt_inf", K("lpt_inf"), 2),
      "digastric": muscle("digastric", K("digastric"), 1, "hyoid"), "mylohyoid": muscle("mylohyoid", K("mylohyoid"), 1, "hyoid"), "geniohyoid": muscle("geniohyoid", K("geniohyoid"), 1, "hyoid"), "stylohyoid": muscle("stylohyoid", K("stylohyoid"), 1, "fixed")}
meta["muscles"] = list(MU)
(A / "geo.bin").write_bytes(b"".join(buf)); (A / "geo.json").write_text(json.dumps(meta)); np.savez_compressed(O / "scene.npz", **SC); print("bytes", off)

# ---- checks: teeth during opening, muscles against bone ---------------------------------------------------------------------------------------
def jaw(a, p): c, s = np.cos(J["ALPHA"][a]), np.sin(J["ALPHA"][a]); q = p - ORG; return np.c_[q[:, 0], q[:, 1] * c - q[:, 2] * s + J["DY"][a], q[:, 1] * s + q[:, 2] * c + J["DZ"][a]] + ORG
g = lambda k: (d[k], d[k + "|t"]); l2, h2 = np.array([-40., 1505, 15]), np.array([40., 1550, 100]); DU = vox.sdf(vox.solid([g(k) for k in K("upper")], l2, h2, .3), .3); R = [float(vox.sample(DU, l2, .3, jaw(a, LW)).min()) for a in range(NU)]; print("lower teeth in upper teeth, SDF mm by pose", np.round(R[:10], 2), "min later", round(min(R[10:]), 2))
l3, h3 = np.array([-70., 1480, -60]), np.array([70., 1640, 110]); DC, DM = [vox.sdf(vox.solid([g(k) for k in K(n)], l3, h3, .8), .8) for n in ("cranium", "mandible")]; rep = {}
for n, (v, w) in MU.items():
    r = []
    for a in (0, 16, 32): p = v + (jaw(a, v) - v) * w[:, None]; q = p - ORG - [0, J["DY"][a], J["DZ"][a]]; c, s = np.cos(J["ALPHA"][a]), np.sin(J["ALPHA"][a]); q = np.c_[q[:, 0], q[:, 1] * c + q[:, 2] * s, -q[:, 1] * s + q[:, 2] * c] + ORG; A_, B_ = vox.sample(DC, l3, .8, p), vox.sample(DM, l3, .8, q); r.append([round(float((A_ < -1).mean() * 100), 1), round(float((B_ < -1).mean() * 100), 1)])
    rep[n] = r; print(f"{n:11s} % of vertices deeper than 1 mm in cranium/mandible: closed {r[0]} mid {r[1]} open {r[2]}  mean weight {w.mean():.2f}")
json.dump({"teeth_sdf": R, "muscles": rep}, open(O / "motion_check.json", "w"))
