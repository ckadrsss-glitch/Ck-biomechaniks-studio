"""Geometric contact report: deepest vertex penetration (mm) between instrument parts, wires, brackets, teeth and gingiva.
  qc_contacts.py S06 [...]  -> docs/qa/contacts_<shot>.json . Geometry only: says nothing about forces or clinical correctness."""
import sys, json, os
from pathlib import Path
import bpy, numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector
P = Path(__file__).resolve().parents[1]


def cls(n):
    if ' | ' in n: return 'tool'
    l = n.lower()
    return next((c for k, c in (('gingiva', 'gingiva'), ('plug', 'skip'), ('tooth', 'tooth'), ('bracket', 'bracket'), ('tube', 'bracket'), ('hook', 'hook'), ('module', 'elastic'), ('ligature', 'ligature'), ('adhesive', 'skip'), ('composite', 'skip')) if k in l), 'wire')


SKIP = {('bracket', 'tooth'), ('gingiva', 'tooth'), ('hook', 'hook'), ('wire', 'wire'), ('gingiva', 'gingiva'), ('tooth', 'tooth'), ('bracket', 'bracket'), ('ligature', 'ligature'), ('elastic', 'elastic')}
TIP = ('root', 'beak', 'jaw', 'prong', 'blade', 'pad', 'head', 'body', 'anvil', 'mandrel', 'former', 'serration', 'rail', 'fork', 'cross-action', 'hinge', 'grip', 'box joint', 'shoulder')
for sh in sys.argv[1:]:
    fp = next((P/'build').glob(sh+'*.blend')); bpy.ops.wm.open_mainfile(filepath=str(fp)); sc = bpy.context.scene; res = {}
    for f in range(0, sc.frame_end+1, 3):
        sc.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); D = []
        for o in sc.objects:
            c = cls(o.name)
            if o.type != 'MESH' or c == 'skip' or (c == 'tool' and not any(t in o.name.lower() for t in TIP)): continue
            e = o.evaluated_get(dg); me = e.data; v = np.empty(len(me.vertices)*3, 'f4'); me.vertices.foreach_get('co', v); M = np.array(e.matrix_world); v = v.reshape(-1, 3)@M[:3, :3].T+M[:3, 3]
            D.append([o.name, c, v, [tuple(p.vertices) for p in me.polygons], v.min(0), v.max(0), None, o.parent.name if o.parent else ''])
        for i, a in enumerate(D):
            for j, b in enumerate(D):
                if i == j or tuple(sorted((a[1], b[1]))) in SKIP or (a[1] == b[1] == 'tool'): continue
                if (a[4] > b[5]).any() or (b[4] > a[5]).any(): continue
                k = np.where(((a[2] > b[4]) & (a[2] < b[5])).all(1))[0]
                if not len(k): continue
                if b[6] is None: b[6] = BVHTree.FromPolygons(b[2].tolist(), b[3])
                worst = 0.
                for q in k[::max(1, len(k)//1500)]:
                    p = Vector(a[2][q]); loc, n, _, d = b[6].find_nearest(p)
                    if loc is not None and (p-loc).dot(n) < 0 and d > worst:
                        # parity test against open/thin shells
                        h, org, dr = 0, p.copy(), Vector((.361, .521, .773)).normalized()
                        while h < 40:
                            r = b[6].ray_cast(org, dr)
                            if r[0] is None: break
                            h += 1; org = r[0]+dr*1e-4
                        if h % 2: worst = d
                if worst > .02:
                    key = ' × '.join(sorted((a[0], b[0]))); r = res.setdefault(key, dict(max_mm=0, frame=0, frames=[])); r['frames'].append(f)
                    if worst > r['max_mm']: r.update(max_mm=round(float(worst), 3), frame=f)
    for r in res.values(): r['frames'] = sorted(set(r['frames']))
    (P/'docs/qa').mkdir(exist_ok=True, parents=True); (P/f'docs/qa/contacts_{fp.stem}.json').write_text(json.dumps(dict(shot=fp.stem, unit='mm', step=3, reported_above=.02, pairs=res), indent=1, ensure_ascii=False))
    print('##', fp.stem); [print('  %.3f f%d n%d %s' % (r['max_mm'], r['frame'], len(r['frames']), k)) for k, r in sorted(res.items(), key=lambda q: -q[1]['max_mm'])]
sys.stdout.flush(); os._exit(0)
