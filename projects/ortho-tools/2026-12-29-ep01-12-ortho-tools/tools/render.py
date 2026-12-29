"""Render frames of built shots: render.py <outdir> <scale%> <samples> SHOT:frames[,..] ...   frames = 5 | 0-59 | 3+20+40"""
import sys, time
from pathlib import Path
import bpy
B = Path(__file__).resolve().parents[1]/'build'
import os
out = Path(sys.argv[1]).resolve(); sc_, sp = int(sys.argv[2]), int(sys.argv[3])
for job in sys.argv[4:]:
    s, fr = job.split(':'); p = next(B.glob(s+'*.blend')); bpy.ops.wm.open_mainfile(filepath=str(p)); sc = bpy.context.scene
    sc.render.resolution_percentage = sc_; sc.cycles.samples = sp; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.compression = 20
    th = os.environ.get('CKT_THREADS')
    if th: sc.render.threads_mode = 'FIXED'; sc.render.threads = int(th)
    L = range(int(fr.split('-')[0]), int(fr.split('-')[1])+1) if '-' in fr else [int(q) for q in fr.split('+')]
    for f in L:
        fp = out/p.stem/f'{f:04d}.png'
        if fp.exists(): continue
        t = time.time(); sc.frame_set(f); sc.render.filepath = str(fp)+'.tmp.png'; bpy.ops.render.render(write_still=True); os.replace(str(fp)+'.tmp.png', fp); print('FRAME', p.stem, f, round(time.time()-t, 1), flush=True)
sys.stdout.flush(); os._exit(0)
