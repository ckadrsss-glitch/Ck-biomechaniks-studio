"""Phase 0 vs Phase 1 side-by-side pairs (Phase 1 §15) -> outputs/benchmarks_v2/compare/<id>.png and sheet.png."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
ROOT = Path(__file__).resolve().parents[2]
O = ROOT / "outputs"
PAIRS = {   # Phase 1 id: (Phase 0 image, Phase 1 image)
    "V2-A": ("benchmarks/A/A_dentition.png", "benchmarks_v2/V2-A/V2-A.png"),
    "V2-B": ("benchmarks/F/F_pearl.png", "benchmarks_v2/V2-B/V2-B.png"),
    "V2-C": ("benchmarks/B/B_macro_aligner.png", "benchmarks_v2/V2-C/V2-C.png"),
    "V2-D": ("benchmarks/B/B_macro_aligner.png", "benchmarks_v2/V2-D/V2-D_C.png"),
    "V2-E": ("benchmarks/D/D_attachments.png", "benchmarks_v2/V2-E/V2-E.png"),
    "V2-F": ("benchmarks/C/C_section.png", "benchmarks_v2/V2-F/V2-F.png"),
    "V2-G": ("benchmarks/E/E_force_moment.png", "benchmarks_v2/V2-G/V2-G.png"),
    "V2-H": (None, "benchmarks_v2/V2-H/V2-H.png"),
    "V2-I": ("benchmarks/G/comp/still_5.40s.png", "benchmarks_v2/V2-I/comp_%s/still_8.70s.png"),
    "V2-J": ("benchmarks/H/still_4.40s.png", "benchmarks_v2/V2-J/V2-J_A/still_2.60s.png"),
    "V2-K": ("benchmarks/H/still_4.40s.png", "benchmarks_v2/V2-K/V2-K_sync/still_3.40s.png"),
}
q = sys.argv[1] if len(sys.argv) > 1 else "preview"
font = ImageFont.truetype(str(ROOT / "legacy/ck-biomechanics-3d/ck-core/fonts/Montserrat-wght.ttf"), 30) \
    if (ROOT / "legacy/ck-biomechanics-3d/ck-core/fonts/Montserrat-wght.ttf").exists() else ImageFont.load_default()
d = O / "benchmarks_v2" / "compare"; d.mkdir(parents=True, exist_ok=True)
thumbs = []
for bid, (a, b) in PAIRS.items():
    b = b % q if "%s" in b else b
    pa = O / a if a else None; pb = O / b
    if not pb.exists():
        print("skip", bid, "(no Phase 1 image)"); continue
    W, H = 540, 960
    im = Image.new("RGB", (2 * W + 20, H + 60), (12, 16, 24))
    if pa and pa.exists():
        im.paste(Image.open(pa).convert("RGB").resize((W, H)), (0, 60))
    else:
        ImageDraw.Draw(im).text((40, H // 2), "нет в Phase 0", font=font, fill=(200, 200, 200))
    im.paste(Image.open(pb).convert("RGB").resize((W, H)), (W + 20, 60))
    dr = ImageDraw.Draw(im)
    dr.text((10, 12), f"Phase 0 · {Path(a).parts[1] if a else '—'}", font=font, fill=(200, 200, 200))
    dr.text((W + 30, 12), f"Phase 1 · {bid}", font=font, fill=(255, 255, 255))
    im.save(d / f"{bid}.png"); thumbs.append(im.resize((550, 510)))
    print("pair", bid)
sheet = Image.new("RGB", (550 * 4, 510 * ((len(thumbs) + 3) // 4)), (12, 16, 24))
for i, t in enumerate(thumbs):
    sheet.paste(t, ((i % 4) * 550, (i // 4) * 510))
sheet.save(d / "sheet.png")
