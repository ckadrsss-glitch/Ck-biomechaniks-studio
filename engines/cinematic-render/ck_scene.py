"""Scene builder (studio venv, Python 3.10+) -> Blender renderer (Blender venv, Python 3.11).

Converts CK anatomy frame (mm; +X patient left, +Y superior, +Z anterior) to Blender convention
(Z up, front view looks along +Y): (x, y, z) -> (x, -z, y). So in Blender: +Z superior, -Y anterior.
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
import trimesh

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "common"))
import ck_common as C  # noqa: E402

TO_BLENDER = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1]], float)
BLENDER_PY = os.environ.get("BLENDER_PY", str(C.ROOT / ".venv-blender" / "bin" / "python"))


def to_b(p) -> list[float]:
    return (TO_BLENDER @ np.r_[np.asarray(p, float), 1])[:3].round(4).tolist()


class Scene:
    def __init__(self, name: str, workdir: Path | None = None):
        self.name = name
        self.dir = workdir or C.out_dir("_scenes", name)
        self.objects, self.n = [], 0

    def add(self, mesh: trimesh.Trimesh, material: str, color: str | None = None, opacity: float = 1.0,
            smooth: bool = True, **extra) -> "Scene":
        """extra: passed to the Blender object spec (e.g. clean=True, visible_shadow=False, mat=dict(...))."""
        m = trimesh.Trimesh(mesh.vertices, mesh.faces, process=False); m.apply_transform(TO_BLENDER)
        path = self.dir / f"{self.n:03d}_{material}.ply"; self.n += 1
        m.export(path)
        o = {"path": str(path), "material": material, "opacity": opacity, "smooth": smooth}
        if color:
            o["color"] = color
        o.update(extra)
        self.objects.append(o)
        return self

    def export_shape(self, mesh: trimesh.Trimesh, name: str) -> str:
        """Write a same-topology target for a Blender shape key (process=False keeps vertex order)."""
        m = trimesh.Trimesh(mesh.vertices, mesh.faces, process=False); m.apply_transform(TO_BLENDER)
        p = self.dir / f"shape_{name}.ply"; m.export(p); return str(p)

    def render(self, out: str, camera_loc, target, lens_mm=85, lighting="graphite_master", resolution=(1080, 1920),
               samples=None, transparent=True, fstop=None, ortho_scale=None, animation=None, max_bounces=None,
               quality="review", camera_up=None, **extra) -> dict:
        """quality: preview | review | master (see ck_blender_render.QUALITY); samples/max_bounces override it.
        camera_up: world up vector for the camera (studio frame); extra keys go to the scene spec (e.g. exposure)."""
        spec = {"animation": animation, "out": out, "resolution": list(resolution), "lighting": lighting,
                "quality": quality, "transparent": transparent, "objects": self.objects,
                "camera": {"location": to_b(camera_loc), "target": to_b(target), "lens_mm": lens_mm,
                           "fstop": fstop, "ortho_scale": ortho_scale}}
        if camera_up is not None:
            spec["camera"]["up"] = [float(v) for v in (TO_BLENDER[:3, :3] @ np.asarray(camera_up, float))]
        if samples is not None:
            spec["samples"] = samples
        if max_bounces is not None:
            spec["max_bounces"] = max_bounces
        spec.update(extra)
        sp = self.dir / "scene.json"
        sp.write_text(json.dumps(spec, indent=1))
        t0 = time.time()
        cmd = [BLENDER_PY, str(C.ENGINES / "cinematic-render" / "ck_blender_render.py"), str(sp)]
        if os.environ.get("CK_GPU") == "1":          # local machine with a GPU (scripts/render_local_gpu.sh)
            cmd.append("--gpu")
        r = subprocess.run(cmd, capture_output=True, text=True)
        ok = r.returncode == 0 and (C.ROOT / out).exists()
        return {"ok": ok, "seconds": round(time.time() - t0, 1), "out": out,
                "log": (r.stdout[-600:] + r.stderr[-1200:]) if not ok else ""}
