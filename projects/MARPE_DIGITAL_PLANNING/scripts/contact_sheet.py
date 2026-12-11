import sys, glob
from PIL import Image, ImageDraw
import re
files = sorted(sys.argv[2:], key=lambda f: float(re.findall(r'f_([0-9.]+)\.jpg', f)[0]) if 'f_' in f else 0); out = sys.argv[1]
w, h = 270, 480; cols = min(len(files), 6); rows = (len(files) + cols - 1) // cols
S = Image.new('RGB', (cols * w, rows * (h + 24)), (20, 20, 20)); d = ImageDraw.Draw(S)
for i, f in enumerate(files):
    im = Image.open(f).resize((w, h)); S.paste(im, ((i % cols) * w, (i // cols) * (h + 24)))
    d.text(((i % cols) * w + 5, (i // cols) * (h + 24) + h + 4), f.split('/')[-1], fill=(255, 255, 255))
S.save(out)
