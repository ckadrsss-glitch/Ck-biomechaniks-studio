"""CK Tweed arch-bending pliers — rig preparation from the owner's STL (no regeneration of the geometry).

    .venv-ck/bin/python assets/instruments/ck-tweed-pliers/prep.py
    -> half_a.glb, half_b.glb (each: node 'jaw' + node 'body'), static.glb (hinge caps), rig.json

Source: source_CK_Tweed_Pliers.stl (supplied by the owner, 2026-12-23), units mm, 11 closed shells, plier lying in the
XY plane, hinge axis = +Z through the origin, jaws toward +Y, handles toward -Y, jaws open (pose as supplied).
Functional halves (crossed box joint): each joint plate joins the jaw on one side to the handle on the other side
  half A = left jaw + right handle + the two outer plates (box)
  half B = right jaw + left handle + inner plate (tongue) + the two root pieces
The shells are kept exactly as supplied (vertices are not changed); halves only regroup them.
Calibration (scale 1 = mm): the jaw width at the working tip is measured from the STL (rig.json) and compared with the
brief (1.27 mm); the grip angle is solved so the flat inner faces touch a wire of half thickness a.
"""
import json, math
from pathlib import Path
import numpy as np, trimesh

D = Path(__file__).resolve().parent
src = trimesh.load(D / "source_CK_Tweed_Pliers.stl", force="mesh")
shells = sorted(src.split(only_watertight=False), key=lambda p: -len(p.faces))
def info(p):
    v = p.vertices; top, bot = v[v[:, 1] > 5], v[v[:, 1] < -8]
    return dict(n=len(p.faces), xmin=v[:, 0].min(), xmax=v[:, 0].max(), ymin=v[:, 1].min(), ymax=v[:, 1].max(), zext=np.ptp(v[:, 2]),
                topx=top[:, 0].mean() if len(top) else None, botx=bot[:, 0].mean() if len(bot) else None)
I = [info(p) for p in shells]
role = {}
for i, f in enumerate(I):
    if f["ymin"] > 5 and f["n"] > 1000: role[i] = ("A" if f["xmax"] < 0 else "B", "jaw")                       # jaws
    elif f["ymin"] < -90: role[i] = ("A" if f["xmin"] > 0 else "B", "body")                                      # handles (crossed)
    elif f["zext"] < 0.5: role[i] = ("S", "cap")                                                                  # hinge caps
    elif f["topx"] is not None and f["botx"] is not None: role[i] = ("A" if f["botx"] > 0 else "B", "body")     # joint plates
    else: role[i] = ("B", "body")                                                                                 # root pieces of the tongue half
groups = {}
for i, (h, r) in role.items(): groups.setdefault((h, r), []).append(shells[i])
cnt = {f"{h}/{r}": len(v) for (h, r), v in groups.items()}
assert cnt == {"A/jaw": 1, "B/jaw": 1, "A/body": 3, "B/body": 4, "S/cap": 2}, cnt

def rotz(p, a):   # rotate points about +Z through the hinge
    c, s = math.cos(a), math.sin(a); R = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]); return p @ R.T
jawB = groups[("B", "jaw")][0]
def face_x(alpha, yw, hb):    # inner face position of jaw B (+X jaw) closed by alpha, across the wire band
    m = jawB.copy(); m.vertices = rotz(m.vertices, alpha); xs = []
    for y in np.linspace(yw - hb, yw + hb, 5):
        s = m.section(plane_origin=[0, y, 0], plane_normal=[0, 1, 0])
        if s is not None: v = s.vertices; xs.append(v[:, 0].min())
    return min(xs), m
def half_width(m, y):
    s = m.section(plane_origin=[0, y, 0], plane_normal=[0, 1, 0]); return float(np.abs(s.vertices[:, 2]).max())

rig = {"units": "mm", "hinge": {"point": [0, 0, 0], "axis": [0, 0, 1]}, "grips": {}}
for name, a in {"a_0.3175": 0.3175, "a_0.2413": 0.2413}.items():   # SS 0.019x0.025: half of 0.025 in (1st order) / 0.019 in (2nd order, torque)
    alpha = math.radians(9.0)
    for _ in range(3):
        _, m = face_x(alpha, 18.7, 0.3); ytip = float(m.vertices[:, 1].max()); yw = ytip - 0.5
        lo, hi = math.radians(0), math.radians(12)
        for _ in range(40):
            mid = (lo + hi) / 2; x, _ = face_x(mid, yw, 0.32)
            (lo, hi) = (mid, hi) if x > a else (lo, mid)
        alpha = (lo + hi) / 2
    _, m = face_x(alpha, yw, 0.32)
    hb = 0.3175 if a < 0.28 else 0.2413          # wire half extent along the beak axis (the other section dimension)
    band = max(half_width(m, y) for y in np.linspace(yw - hb, yw + hb, 9))
    rig["grips"][name] = {"a": a, "alpha_rad": alpha, "alpha_deg": math.degrees(alpha), "wire_y": yw, "tip_y": ytip, "jaw_width_at_wire": 2 * half_width(m, yw),
                          "wire_band_half_mm": hb, "jaw_width_band_max": 2 * band,
                          "jaw_width_tip_end": 2 * half_width(m, ytip - 0.03)}
# working-edge chamfer at the wire (measured on the supplied pose)
s = jawB.section(plane_origin=[0, 18.8, 0], plane_normal=[0, 1, 0]).vertices
xin = s[:, 0].min(); flat = np.abs(s[np.abs(s[:, 0] - xin) < 1e-3][:, 2]).max(); side = np.abs(s[:, 2]).max()
rig["edge_chamfer_mm"] = float(side - flat)
rig["open_angle_supplied_deg"] = 2 * rig["grips"]["a_0.3175"]["alpha_deg"]
rig["overall_mm"] = [float(x) for x in src.extents]
rig["scale"] = 1.0
rig["roles"] = {f"shell{i}": f"{h}/{r}" for i, (h, r) in role.items()}
rig["note"] = "half A = left jaw (-X) + right handle; half B = right jaw (+X) + left handle. Closing: B rotates +alpha, A -alpha about +Z. Rig used in films: X(rig)=Z, Y(rig)=X (upper jaw = half B), Z(rig)=Y; origin at the wire centre with the beak edge at rig x = 0."
for h in "AB":
    sc = trimesh.Scene(); sc.add_geometry(trimesh.util.concatenate(groups[(h, "jaw")]), node_name="jaw", geom_name="jaw"); sc.add_geometry(trimesh.util.concatenate(groups[(h, "body")]), node_name="body", geom_name="body")
    sc.export(D / f"half_{h.lower()}.glb")
st = trimesh.Scene(); st.add_geometry(trimesh.util.concatenate(groups[("S", "cap")]), node_name="caps", geom_name="caps"); st.export(D / "static.glb")
(D / "rig.json").write_text(json.dumps(rig, indent=1))
print(json.dumps({k: rig[k] for k in ("grips", "edge_chamfer_mm", "open_angle_supplied_deg", "overall_mm")}, indent=1))
