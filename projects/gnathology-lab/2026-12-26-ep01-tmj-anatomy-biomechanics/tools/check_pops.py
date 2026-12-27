"""Visual jumps in rendered frames: a frame whose difference from the previous one exceeds the local median by > 4 grey levels.
    .venv-ck/bin/python tools/check_pops.py outputs/gnath01/f_draft"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
F = sorted(Path(sys.argv[1]).glob("*.jpg")); p = None; L = []
for f in F:
    a = np.asarray(Image.open(f).convert("L").resize((68, 120)), float); L.append(0 if p is None else np.abs(a - p).mean()); p = a
L = np.array(L); r = L - np.array([np.median(L[max(0, i - 6):i + 7]) for i in range(len(L))]); bad = np.where(r > 4)[0]
print(len(F), "frames, largest excess", r.max().round(2), "at", round(int(r.argmax()) / 30, 2), "s;", "PASS" if not len(bad) else "FAIL " + str([round(i / 30, 2) for i in bad])); sys.exit(bool(len(bad)))
