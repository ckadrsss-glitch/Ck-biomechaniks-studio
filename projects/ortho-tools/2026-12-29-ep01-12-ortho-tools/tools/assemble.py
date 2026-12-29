"""assemble.py <framesdir> <overlaydir> <out.mp4> [--audio wav] [--range a-b | --cut SHOT:a-b,...] [--size 1080] [--crf 17] [--hold]
Blender RGBA frames over the graphite background + typography overlay -> H.264 (yuv420p, 30 fps)."""
import sys, json, subprocess, argparse
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
A = argparse.ArgumentParser(); [A.add_argument(q) for q in ('frames', 'overlay', 'out')]; A.add_argument('--audio'); A.add_argument('--cut'); A.add_argument('--size', type=int, default=1080); A.add_argument('--crf', default='17'); A.add_argument('--stills'); a = A.parse_args()
SH = [('S00A', 20), ('S00B', 20), ('S00C', 20)]+[(f'S{i:02d}', 60) for i in range(1, 13)]+[('S13', 120)]; ST = dict(zip([s for s, _ in SH], np.cumsum([0]+[n for _, n in SH]))); D = Path(a.frames); mp = json.loads((Path(a.overlay)/'map.json').read_text())
W, H = a.size, a.size*16//9; yy, xx = np.mgrid[0:H, 0:W]; r = np.hypot((xx/W-.5)*.9, (yy/H-.50)*1.15); k = np.clip(1-r/.72, 0, 1)[..., None]**1.4
BG = np.array([7, 8, 10.])+k*np.array([26, 28, 33.]); G = [np.random.default_rng(i).normal(0, 1.1, (H, W, 1)) for i in range(5)]


def frame(sh, f):
    d = next(D.glob(sh+'*')); g = f
    while not (d/f'{g:04d}.png').exists(): g -= 1                      # drafts are rendered on every 2nd frame
    p = Image.open(d/f'{g:04d}.png').convert('RGBA'); pa = np.asarray(p).astype('f4'); pa[..., :3] *= pa[..., 3:]/255; up = p.size[0] != W
    im = np.stack([np.asarray(Image.fromarray(pa[..., c]).resize((W, H), Image.LANCZOS)) if up else pa[..., c] for c in range(4)], -1).clip(0, 255)
    o = im[..., :3]+BG*(1-im[..., 3:]/255)
    if up and W == 1080: q = Image.fromarray(o.clip(0, 255).astype('u1')).filter(ImageFilter.UnsharpMask(1.3, 60, 1)); o = np.asarray(q).astype('f4')
    n = int(ST[sh]+f); ov = Image.open(Path(a.overlay)/f'{mp[n]:04d}.png'); ov = ov if W == 1080 else ov.resize((W, H), Image.LANCZOS); v = np.asarray(ov).astype('f4'); al = v[..., 3:]/255
    return (o*(1-al)+v[..., :3]*al+G[n % 5]).clip(0, 255).astype('u1')


if a.stills:
    for j in a.stills.split(','):
        n, sh, f = j.split(':'); Image.fromarray(frame(sh, int(f))).save(Path(a.out)/f'{n}.jpg', quality=92)
    sys.exit()
seq = [(s, f) for s, n in SH for f in range(n)] if not a.cut else [(c.split(':')[0], f) for c in a.cut.split(',') for f in range(int(c.split(':')[1].split('-')[0]), int(c.split('-')[1])+1)]
cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '30', '-i', '-']+(['-i', a.audio] if a.audio else [])
cmd += ['-c:v', 'libx264', '-preset', 'slow' if W == 1080 else 'veryfast', '-crf', a.crf, '-maxrate', '6M', '-bufsize', '9M', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart']+(['-c:a', 'aac', '-b:a', '192k', '-shortest'] if a.audio else [])+[a.out]
from concurrent.futures import ThreadPoolExecutor
p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
with ThreadPoolExecutor(4) as ex:
    for i in range(0, len(seq), 32):
        for im in ex.map(lambda q: frame(*q), seq[i:i+32]): p.stdin.write(im.tobytes())
p.stdin.close(); p.wait(); print('wrote', a.out, len(seq), 'frames')
