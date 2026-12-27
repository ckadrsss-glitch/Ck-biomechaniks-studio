"""Render frames of the saved scene. render.py OUT_DIR SCALE% SAMPLES frames|a-b[:step] [--force]"""
import sys, time
from pathlib import Path
import bpy
out, pct, spp, fr = Path(sys.argv[1]).resolve(), int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
bpy.ops.wm.open_mainfile(filepath=str(Path(__file__).resolve().parents[1] / 'CK_NEW_YEAR_2027.blend'))
sc = bpy.context.scene; sc.render.resolution_percentage = pct; sc.cycles.samples = spp; sc.render.use_persistent_data = True
L = []
for part in fr.split(','):
    if '-' in part: a, b = part.split('-'); b, _, st = b.partition(':'); L += range(int(a), int(b) + 1, int(st or 1))
    else: L.append(int(part))
out.mkdir(parents=True, exist_ok=True)
for f in L:
    p = out / f'{f:04d}.png'
    if p.exists() and '--force' not in sys.argv: continue
    t = time.time(); sc.frame_set(f); sc.render.filepath = str(p); bpy.ops.render.render(write_still=True); print('FRAME', f, round(time.time() - t, 1), flush=True)
