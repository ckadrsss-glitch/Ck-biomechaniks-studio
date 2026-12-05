"""Side-by-side contact sheet on a background colour: contact.py out.png bg_hex img1 img2 ... (labels = file stems)."""
import sys
from PIL import Image, ImageDraw
out, bg, files = sys.argv[1], sys.argv[2], sys.argv[3:]
c = tuple(int(bg[i:i + 2], 16) for i in (1, 3, 5))
ims = []
for f in files:
    im = Image.open(f).convert("RGBA"); b = Image.new("RGBA", im.size, c + (255,)); b.alpha_composite(im)
    ims.append(b.convert("RGB").resize((540, 960)))
sheet = Image.new("RGB", (540 * len(ims), 1000), c)
d = ImageDraw.Draw(sheet)
for i, (f, im) in enumerate(zip(files, ims)):
    sheet.paste(im, (540 * i, 40)); d.text((540 * i + 10, 10), f.split("/")[-1], fill=(255, 255, 255) if sum(c) < 384 else (0, 0, 0))
sheet.save(out)
