"""Contact sheet: sheet.py <framesdir> <out.jpg> <cols> SHOT:f+f+f ..."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw
d = Path(sys.argv[1]); cols = int(sys.argv[3]); L = []
for j in sys.argv[4:]:
    s, fr = j.split(':'); p = next(d.glob(s+'*'))
    for f in fr.split('+'):
        im = Image.open(p/f'{int(f):04d}.png').convert('RGBA'); bg = Image.new('RGBA', im.size, (17, 19, 23, 255)); bg.alpha_composite(im); ImageDraw.Draw(bg).text((6, 6), f'{s} f{f}', fill='white'); L.append(bg.convert('RGB'))
w, h = L[0].size; o = Image.new('RGB', (cols*w, -(-len(L)//cols)*h))
for i, im in enumerate(L): o.paste(im, (i % cols*w, i//cols*h))
o.save(sys.argv[2], quality=88)
