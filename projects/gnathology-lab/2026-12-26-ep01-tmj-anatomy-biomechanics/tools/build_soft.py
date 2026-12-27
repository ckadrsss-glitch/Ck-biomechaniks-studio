"""CK GNATHOLOGY LAB EP01 - soft tissue of the left TMJ as closed meshes, one vertex table per opening pose -> outputs/gnath01/soft.npz

    .venv-ck/bin/python tools/build_soft.py          (needs joint.npz)

MODELLED (no source mesh exists or the atlas one is too coarse): retrodiscal tissue, joint capsule, anterior disc attachment, medial / lateral
discal attachments, temporomandibular ligament, superior / inferior joint compartments. Attachment SITES follow de Oliveira 2023 and Gharavi 2022;
thickness, bulge and outline are educational. All coordinates: joint frame (origin ORG), mm. Bone-side ends stay on the bone in every pose.
"""
from pathlib import Path
import sys
import numpy as np
from scipy.ndimage import gaussian_filter1d, gaussian_filter
sys.path.insert(0, str(Path(__file__).parent)); import vox
O = Path(__file__).resolve().parents[4] / "outputs/gnath01"; J = np.load(O / "joint.npz")
T, M, lo, h, X, C, C0, RHO, TH = J["T"].astype("f4"), J["M"].astype("f4"), J["lo"], float(J["h"]), J["X"], J["C"], J["C0"], J["RHO"], J["TH"]
ORG = np.array([float(J["XS"]), *C0]); AL, DY, DZ, LL, UU = J["ALPHA"], J["DY"], J["DZ"], J["LL"], J["UU"]; NU, NX, NS = LL.shape[:3]; SEC = int(J["SEC"])
gT, gM = [np.stack(np.gradient(gaussian_filter(D, .8)), 0) for D in (T, M)]
sd = lambda D, p: vox.sample(D, lo, h, p.reshape(-1, 3) + ORG).reshape(p.shape[:-1])
def nr(G, p): n = np.stack([sd(G[k], p) for k in range(3)], -1); return n / np.maximum(np.linalg.norm(n, axis=-1), 1e-6)[..., None]
def toJaw(a, p): q = p - [0, DY[a], DZ[a]]; c, s = np.cos(AL[a]), np.sin(AL[a]); return np.stack([q[..., 0], q[..., 1] * c + q[..., 2] * s, -q[..., 1] * s + q[..., 2] * c], -1)
def toWorld(a, p): c, s = np.cos(AL[a]), np.sin(AL[a]); return np.stack([p[..., 0], p[..., 1] * c - p[..., 2] * s + DY[a], p[..., 1] * s + p[..., 2] * c + DZ[a]], -1)
def push(a, p, need, bone="TM", it=5):              # move points out of bone to at least `need`
    for _ in range(it):
        if "T" in bone: v = sd(T, p); p = p + nr(gT, p) * np.clip(need - v, 0, 2)[..., None]
        if "M" in bone: q = toJaw(a, p); v = sd(M, q); q = q + nr(gM, q) * np.clip(need - v, 0, 2)[..., None]; p = toWorld(a, q)
    return p
def onto(D, G, p, off, it=12):
    for _ in range(it): p = p - nr(G, p) * (sd(D, p) - off)[..., None]
    return p
def solid(A, B, wrap=False):                        # two [NU, p, q, 3] sheets -> closed mesh table + faces (wrap: q is a ring)
    nu, p, q = A.shape[:3]; n = p * q; V = np.concatenate([A.reshape(nu, n, 3), B.reshape(nu, n, 3)], 1); F = []; Q = q if wrap else q - 1; id = lambda i, j: i * q + j % q
    for i in range(p - 1):
        for j in range(Q): a, b, c, d = id(i, j), id(i + 1, j), id(i, j + 1), id(i + 1, j + 1); F += [(a, b, c), (b, d, c), (n + a, n + c, n + b), (n + b, n + c, n + d)]
    def wall(L):
        for a, b in zip(L[:-1], L[1:]): F.extend([(a, b, n + a), (b, n + b, n + a)])
    wall([id(0, j) for j in range(Q + 1)]); wall([id(p - 1, j) for j in range(Q + 1)][::-1])
    if not wrap: wall([id(i, 0) for i in range(p)][::-1]); wall([id(i, q - 1) for i in range(p)])
    F = np.array(F); v = V[0]; vol = np.einsum("ij,ij->i", v[F[:, 0]], np.cross(v[F[:, 1]], v[F[:, 2]])).sum(); return V, (F if vol > 0 else F[:, ::-1])
out = {}
def save(k, A, B, wrap=False): V, F = solid(A, B, wrap); out[k] = V.astype("f4"); out[k + "|t"] = F.astype("i4"); return V
XJ = X - ORG[0]; shift = np.stack([DY, DZ], -1)[:, None, None]
P3 = lambda yz: np.concatenate([np.broadcast_to(XJ[None, :, None, None], yz.shape[:3] + (1,)), yz], -1)
Lw, Uw = P3(LL + shift), P3(UU + shift); save("Articular_disc", Lw, Uw)

# ---- joint compartments (space between the disc surface and the bone, limited to 1 mm) -----------------------------------------
sup0, sup1, inf0, inf1 = [np.zeros((NU, NX, NS - 6, 3)) for _ in range(4)]
for a in range(NU):
    u = Uw[a, :, 4:-2]; l = Lw[a, :, 4:-2]; n = u - l; n /= np.linalg.norm(n, axis=-1)[..., None]
    g = gaussian_filter(np.clip(sd(T, u + n * .3) + .3 - .05, .05, 1.0), .8); sup0[a], sup1[a] = u + n * .02, u + n * np.maximum(g, .05)[..., None]
    g = gaussian_filter(np.clip(sd(M, toJaw(a, l)) - .04, .05, .8), .8); inf0[a], inf1[a] = l - n * .02, l - n * np.maximum(g, .05)[..., None]
save("Superior_joint_compartment", sup0, sup1); save("Inferior_joint_compartment", inf1, inf0)

# ---- medial / lateral discal attachments: disc edge -> condylar poles (tight, so the disc can rotate on the condyle) -----------------------------
js = np.arange(8, 38, 2); COLL = []
for nm, i, sg in (("Discal_attachment_medial", 0, -1), ("Discal_attachment_lateral", NX - 1, 1)):
    e0 = toJaw(0, (Lw[0, i, js] + Uw[0, i, js]) / 2); c = np.array([XJ[i], *(C[i] - C0)]); b = c + (e0 - c) * .55 + np.array([sg * .6, -2.6, 0]); b = onto(M, gM, b, .12); print(nm, "pole points SDF", sd(M, b).round(2).max())
    I0, I1 = np.zeros((NU, len(js), 8, 3)), np.zeros((NU, len(js), 8, 3)); s_ = np.linspace(0, 1, 8)[None, :, None]
    for a in range(NU):
        e = (Lw[a, i, js] + Uw[a, i, js]) / 2; bw = toWorld(a, b); m = (e + bw) / 2 + [sg * .7, 0, 0]; g = (1 - s_) ** 2 * e[:, None] + 2 * s_ * (1 - s_) * m[:, None] + s_ ** 2 * bw[:, None]; I0[a] = push(a, push(a, g, .1, 'T', 2), .1, 'M'); I1[a] = push(a, I0[a] + [sg * .4, 0, 0], .1, "T", 2)
    save(nm, I0, I1); COLL.append(I1)

# ---- capsule: temporal rim (fixed) -> condylar neck (moves with the jaw) --------------------------------------------------------------
tb = np.linspace(np.radians(-125), np.radians(-20), 20)
def cenA(i, a): w = C[i] - C0; return np.array([w[0] * np.cos(AL[a]) - w[1] * np.sin(AL[a]) + DY[a], w[0] * np.sin(AL[a]) + w[1] * np.cos(AL[a]) + DZ[a]])
NP, NV = 72, 16; psi = np.linspace(0, 2 * np.pi, NP, endpoint=False); cx, cz, ax, az = -1.0, 5.6, 9.6, 12.2; top = np.zeros((NP, 3))
for k, p in enumerate(psi):
    for f in np.arange(1, .5, -.02):
        x, z = cx + ax * f * np.cos(p), cz + az * f * np.sin(p); y = np.arange(-3, 13, .1); v = sd(T, np.stack([np.full(len(y), x), y, np.full(len(y), z)], -1))
        if v[0] > .3 and (v < .1).any(): top[k] = x, y[(v < .1).argmax()], z; break
    else: print("capsule rim: no bone at", np.degrees(p))
top = gaussian_filter1d(top, 1.5, axis=0, mode="wrap"); top = onto(T, gT, top, .12)
yb = -11.0; gx, gz = np.meshgrid(np.arange(-12, 10, .25), np.arange(-9, 14, .25)); q = np.stack([gx, np.full(gx.shape, yb), gz], -1); ins = sd(M, q) < 0; nc = q[ins].mean(0); print("neck centre", nc.round(1)); rr = np.arange(.5, 16, .1); bot = np.zeros((NP, 3))
for k, p in enumerate(psi): q = nc + np.stack([rr * np.cos(p), rr * 0, rr * np.sin(p)], -1); v = sd(M, q) > 0; bot[k] = q[v.argmax() if v.any() else -1]
bot = gaussian_filter1d(bot, 1.5, axis=0, mode="wrap"); bot = onto(M, gM, bot, .12); s = np.linspace(0, 1, NV)[:, None, None]; CI, CO = np.zeros((NU, NV, NP, 3)), np.zeros((NU, NV, NP, 3))
rad = np.stack([np.cos(psi), 0 * psi, np.sin(psi)], -1)
for a in range(NU):
    b = toWorld(a, bot); mid = (top + b) / 2 + rad * 2.2; mid[:, 1] -= .5; W = (1 - s) ** 2 * top + 2 * s * (1 - s) * mid + s ** 2 * b
    D = np.r_[COLL[0][a].reshape(-1, 3), COLL[1][a].reshape(-1, 3), Lw[a, :, ::4].reshape(-1, 3), Uw[a, :, ::4].reshape(-1, 3), np.concatenate([np.c_[np.full(20, XJ[i]), cenA(i, a) + (np.interp(tb - AL[a], TH, RHO[i]) + .3)[:, None] * np.c_[np.cos(tb), np.sin(tb)]] for i in range(NX)])]                              # keep the disc and the back of the condyle inside: radial support function
    ctr = (top.mean(0) + b.mean(0)) / 2
    for v_ in range(1, NV - 1):
        y0 = W[v_, :, 1]
        for k in range(NP):
            near = D[np.abs(D[:, 1] - y0[k]) < 1.6]
            if len(near): w = near - ctr; u_ = w @ rad[k]; t_ = np.abs(w @ np.array([-rad[k, 2], 0, rad[k, 0]])) < 1.3; need = (u_[t_ & (u_ > 0)].max() + .8) if (t_ & (u_ > 0)).any() else -9; cur = (W[v_, k] - ctr) @ rad[k]; W[v_, k] += rad[k] * max(0, need - cur)
    W[1:-1] = gaussian_filter1d(gaussian_filter1d(W, 1.2, axis=0, mode="nearest"), 1.5, axis=1, mode="wrap")[1:-1]; W[1:-1] = push(a, W[1:-1], .2); CI[a] = W; th = .45 * np.sin(np.pi * np.clip(s, .08, .92)); CO[a] = push(a, W + rad * th, .1, it=2)
save("Joint_capsule", CI, CO, True)
# ---- retrodiscal tissue: upper lamina -> temporal bone in front of the ear canal, lower lamina -> back of the condyle -------------------
NR, K = 26, 4; r = np.arange(2.5, 22, .1); RI, RO = np.zeros((NU, NX, NR, 3)), np.zeros((NU, NX, NR, 3)); t1 = np.radians(-122); post = np.where(np.sin(psi) < .05)[0]
for a in range(NU):
    for i in range(NX):
        w = C[i] - C0; c = np.array([w[0] * np.cos(AL[a]) - w[1] * np.sin(AL[a]) + DY[a], w[0] * np.sin(AL[a]) + w[1] * np.cos(AL[a]) + DZ[a]])
        tail = [Uw[a, i, 4 - j, 1:] for j in range(K)] + [Lw[a, i, 0, 1:]]; e0 = tail[-1] - c; t0 = np.arctan2(e0[1], e0[0]); ts = tail[0] - c; tS = np.arctan2(ts[1], ts[0])
        tt = np.linspace(t0, t1, NR - K); rin = np.interp(tt - AL[a], TH, RHO[i]) + .15; rin[0] = np.hypot(*e0); inn = np.r_[np.array(tail[:-1]), c + np.c_[rin * np.cos(tt), rin * np.sin(tt)]]
        to = np.linspace(tS, t1, NR); q = np.stack([np.full((NR, len(r)), XJ[i]), c[0] + r * np.cos(to)[:, None], c[1] + r * np.sin(to)[:, None]], -1); v = sd(T, q); W = CI[a][:, post]; j_ = np.abs(W[..., 0] - np.clip(XJ[i], W[..., 0].min(1)[:, None], W[..., 0].max(1)[:, None])).argmin(1); w3 = W[np.arange(NV), j_]; w3 = w3[w3[:, 1].argsort()]; hit = (v < .1) | (q[..., 2] < np.interp(q[..., 1], w3[:, 1], w3[:, 2]) + .15)
        ro = np.where(hit.any(1), r[hit.argmax(1)], r[-1]); w_ = np.clip((to - t1) / np.radians(50), 0, 1); wi = np.interp(to - AL[a], TH, RHO[i]) + .15; s = np.linspace(0, 1, NR)
        edge = np.clip(min(i + 1, NX - i) / 4, 0, 1); cap_ = wi + .5 + (1.6 + 15.0 * edge) * w_ ** .55; ro = np.minimum(ro, cap_); r0 = np.hypot(*ts); ro = np.minimum(ro, r0 + s * 30); ro[0] = r0
        ro = np.minimum(np.r_[r0, gaussian_filter1d(ro, 1.5, mode="nearest")[1:]], np.where(hit.any(1), r[hit.argmax(1)], 99)); RI[a, i] = np.c_[np.full(NR, XJ[i]), inn]; RO[a, i] = np.c_[np.full(NR, XJ[i]), c[0] + ro * np.cos(to), c[1] + ro * np.sin(to)]
    for i in range(NX): RO[a, i, :, 1:] = np.where((np.linalg.norm(RO[a, i, :, 1:] - RI[a, i, :, 1:], axis=1) < .1)[:, None], RI[a, i, :, 1:] * 1.001, RO[a, i, :, 1:])
RO[:, :, 1:, 1:] = gaussian_filter1d(gaussian_filter1d(RO, 1.0, axis=1, mode="nearest"), 1.0, axis=0, mode="nearest")[:, :, 1:, 1:]
for a in range(NU): RO[a] = push(a, RO[a], .1, "T", 3)          # bounded by the bone and by the posterior capsule wall
save("Retrodiscal_tissue", RI, RO)

# ---- anterior attachment of the disc (variable disc-capsular complex): disc front edge -> anterior capsule wall --------------------------
A0, A1 = np.zeros((NU, NX, 8, 3)), np.zeros((NU, NX, 8, 3)); ant = np.where(np.sin(psi) > .25)[0]
for a in range(NU):
    e = (Lw[a, :, -1] + Uw[a, :, -1]) / 2; wall = CI[a, 4:12, ant].reshape(-1, 3)
    for i in range(NX):
        q = wall[np.abs(wall[:, 0] - e[i, 0]) < 1.4]; q = q if len(q) else wall; q = q[q[:, 2] > e[i, 2] - .5] if (q[:, 2] > e[i, 2] - .5).any() else q; j = np.abs(q[:, 1] - (e[i, 1] - .4)).argmin(); s_ = np.linspace(0, 1, 8)[:, None]; g = e[i] + (q[j] - [0, 0, .1] - e[i]) * s_; g[:, 1] += np.sin(np.pi * s_[:, 0]) * -.5; A0[a, i] = g
    A0[a, :, 1:] = gaussian_filter1d(A0[a], 1.5, axis=0, mode="nearest")[:, 1:]; A0[a] = push(a, A0[a], .1); w = (.12 + .25 * np.linspace(0, 1, 8))[None, :, None]; A1[a] = push(a, A0[a] + np.array([0, 1, 0]) * w, .05, "T", 2); A0[a] = push(a, A0[a] - np.array([0, 1, 0]) * w, .05, "M", 2)
for G in (A0, A1): G[:, :, 1:] = gaussian_filter1d(G, 1.6, axis=0, mode="nearest")[:, :, 1:]
save("Anterior_disc_attachment", A0, A1)

# ---- temporomandibular (lateral) ligament: zygomatic process / articular tubercle -> lateral-posterior condylar neck --------------------------------
def cast(D, y, z): x = np.arange(20.5, -14, -.1); v = sd(D, np.stack([x, np.full(len(x), y), np.full(len(x), z)], -1)); return np.array([x[(v < .1).argmax()], y, z]) if (v < .1).any() else None
def edge(D, G, Y, Z): P = [cast(D, y, z) for y, z in zip(Y, Z)]; assert all(p is not None for p in P), P; return onto(D, G, gaussian_filter1d(np.array(P), 1, axis=0, mode="nearest"), .15)
n = 12; tp = edge(T, gT, np.linspace(4.2, 4.6, n), np.linspace(8.0, 16.5, n)); bt = edge(M, gM, np.linspace(-13.0, -14.5, n), np.linspace(-.4, 4.4, n)); print("TM ligament ends", tp[[0, -1]].round(1).tolist(), bt[[0, -1]].round(1).tolist())
G0, G1 = np.zeros((NU, 18, n, 3)), np.zeros((NU, 18, n, 3)); s_ = np.linspace(0, 1, 18)[:, None, None]
from scipy.spatial import cKDTree
for a in range(NU):
    b = toWorld(a, bt); g = (1 - s_) * tp + s_ * b; co = CO[a].reshape(-1, 3); tr = cKDTree(co[:, 1:])
    d_, ix = tr.query(g[..., 1:], k=12); xm = np.where(d_ < 2.5, co[ix][..., 0], -99).max(-1); g[..., 0] = np.maximum(g[..., 0], np.minimum(xm + .35, 14)); g[1:-1] = gaussian_filter1d(gaussian_filter1d(g, 1.5, axis=0, mode="nearest"), 1, axis=1, mode="nearest")[1:-1]
    G0[a] = push(a, g, .15); G1[a] = push(a, G0[a] + np.array([1, 0, 0]) * (.9 * np.sin(np.pi * np.clip(s_, .15, .85))), .1)
save("Temporomandibular_ligament", G0, G1)
out["ORG"] = ORG; np.savez_compressed(O / "soft.npz", **out)

for a in (0, 8, 16, 24, 32):
    c_ = CI[a].reshape(-1, 3); t_ = cKDTree(c_[:, 1:]); p_ = COLL[1][a].reshape(-1, 3); d_, i_ = t_.query(p_[:, 1:], k=6); lat_ = np.where(c_[i_][..., 0] > 0, c_[i_][..., 0], np.nan); print("lateral attachment inside capsule, min gap mm, pose", a, round(float(np.nanmin(np.nanmean(lat_, 1) - p_[:, 0])), 2))
# ---- report --------------------------------------------------------------------------------------------------------------------------
print(f"{'structure':30s} verts  min SDF temporal | mandible (mm, all {NU} poses)   largest vertex step between poses mm")
for k in [k for k in out if "|" not in k and k != "ORG"]:
    V = out[k].astype(float); a = min(sd(T, V[i]).min() for i in range(NU)); b = min(sd(M, toJaw(i, V[i])).min() for i in range(NU)); print(f"{k:30s} {V.shape[1]:5d}  {a:6.2f} | {b:6.2f}      {np.linalg.norm(np.diff(V, axis=0), axis=-1).max():.2f}")
