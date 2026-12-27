"""Per-frame exact contact / collision QC. .venv-ck/bin/python check_geometry.py [step]  -> docs/geometry_qc.json"""
import json, sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np, trimesh
from params import *
from params import _centreline
import digits as D
from make_plier import half
ROOT = Path(__file__).resolve().parents[1]
PTS = {}
for k in ('cone', 'pyramid'):
    PTS[k] = np.load(ROOT / 'model' / f'plier139_{k}.npz')['v'].astype(float)
STAT = [D.resample(fn()) + [x0(i), -H / 2] for i, fn in enumerate((D.two, D.zero, D.two))]
S7 = np.arange(-BAR, TAIL, .06); INV = np.linalg.inv
sd = lambda M, P, k: half(*(P @ INV(M)[:3, :3].T + INV(M)[:3, 3]).T, k)


def frame(f):
    t = f / FPS; th, arc = wire_state(t); r = dict(frame=f)
    p, _ = _centreline(th, S7, arc); P7 = np.column_stack([p, 0 * S7]) + BEND_POINT + slide(t)
    r['len7'] = float(np.linalg.norm(np.diff(P7, axis=0), axis=1).sum())
    st = np.vstack([np.column_stack([q, 0 * q[:, 0]]) for q in STAT]); jaws = {}
    for nm, fn in (('A', plier_A), ('B', plier_B)):
        for k, M in zip(('cone', 'pyramid'), fn(t)):
            jaws[nm + k] = (M, k); r[f'{nm}_{k}_7'] = float(sd(M, P7, k).min() - WR); r[f'{nm}_{k}_digits'] = float(sd(M, st, k).min() - WR)
    r['7_digits'] = float(np.min([np.linalg.norm(st - q, axis=1).min() for q in P7[::4]]) - WIRE_D)
    def cross(a, b, sub):
        Ma, ka = jaws[a]; Mb, kb = jaws[b]; P = PTS[ka][::sub] @ Ma[:3, :3].T + Ma[:3, 3]; return float(sd(Mb, P, kb).min())
    r['A_self'] = cross('Acone', 'Apyramid', 3); r['B_self'] = cross('Bcone', 'Bpyramid', 3)
    r['A_B'] = min(cross('A' + i, 'B' + j, 12) for i in PTS for j in PTS); return r


if __name__ == '__main__':
    st = int(sys.argv[1]) if len(sys.argv) > 1 else 6
    with Pool(4) as p: R = p.map(frame, range(0, NF, st))
    keys = [k for k in R[0] if k not in ('frame', 'len7')]; s = {}
    for k in keys: m = min(R, key=lambda r: r[k]); s[k] = dict(min_mm=round(m[k], 4), frame=m['frame'])
    L = [r['len7'] for r in R]; s['wire7_length_mm'] = [round(min(L), 4), round(max(L), 4)]
    g = [r for r in R if T['close1'] <= r['frame'] / FPS <= T['bend1']]
    s['grip_A_clearance_mm'] = {k: [round(min(r[k] for r in g), 4), round(max(r[k] for r in g), 4)] for k in ('A_cone_7', 'A_pyramid_7')}
    s['PASS'] = all(s[k]['min_mm'] > -.01 for k in keys) and max(L) - min(L) < .01; s['frames'] = len(R); s['tolerance_mm'] = .01
    (ROOT / 'docs' / 'geometry_qc.json').write_text(json.dumps(s, indent=1)); print(json.dumps(s, indent=1))
