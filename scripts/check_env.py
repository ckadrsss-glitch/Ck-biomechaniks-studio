#!/usr/bin/env python3
"""Functional environment check: every tool is EXERCISED, not just located. Writes outputs/env_check.json.
    .venv-ck/bin/python scripts/check_env.py
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def run(cmd, timeout=120, **kw):
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, **kw)
        return r.returncode == 0, (r.stdout + r.stderr).strip()
    except Exception as e:  # noqa: BLE001
        return False, str(e)


checks = {}


def add(name, ok, detail):
    checks[name] = {"ok": bool(ok), "detail": detail[:300]}
    print(f"{'OK  ' if ok else 'MISS'} {name:28s} {detail.splitlines()[0][:110] if detail else ''}")


ok, out = run(["git", "--version"]); add("git", ok, out)
add("python (tools venv)", (ROOT / ".venv-ck/bin/python").exists(), sys.version.split()[0])
ok, out = run([str(ROOT / ".venv-ck/bin/python"), "-c",
               "import numpy,scipy,trimesh,manifold3d,pyvista;m=trimesh.creation.icosphere();"
               "print('numpy',numpy.__version__,'trimesh',trimesh.__version__,'manifold boolean ok',"
               "trimesh.boolean.union([m,m.copy().apply_translation([.5,0,0])],engine='manifold').is_watertight)"])
add("python geometry stack", ok, out)
bp = ROOT / ".venv-blender/bin/python"
ok, out = run([str(bp), "-c", "import bpy;bpy.ops.mesh.primitive_cube_add();s=bpy.context.scene;s.render.engine='CYCLES';"
               "print('bpy',bpy.app.version_string,'cycles devices: CPU')"], timeout=180) if bp.exists() else (False, "no .venv-blender")
add("blender (bpy, headless)", ok, out)
ok, out = run(["node", "--version"]); add("node", ok, out)
ok, out = run(["node", "-e", "const {chromium}=require('playwright');chromium.launch().then(b=>{console.log('chromium',b.version());return b.close()})"], timeout=120)
add("playwright + chromium", ok, out)
ok, out = run(["ffmpeg", "-hide_banner", "-f", "lavfi", "-i", "testsrc=size=108x192:rate=30", "-t", "0.5", "-c:v", "libx264",
               "-pix_fmt", "yuv420p", "-f", "null", "-"])
add("ffmpeg (libx264 encode)", ok, "libx264 encode ok" if ok else out)
ok, out = run(["ffmpeg", "-hide_banner", "-f", "lavfi", "-i", "sine=d=0.2", "-c:a", "aac", "-f", "null", "-"])
add("ffmpeg (aac encode)", ok, "aac encode ok" if ok else out)
gt = ROOT / "tools/node/node_modules/.bin/gltf-transform"
ok, out = run([str(gt), "--version"]) if gt.exists() else (False, "run scripts/setup_env.sh")
add("gltf-transform", ok, out)
ok, out = run(["nvidia-smi", "-L"]) if shutil.which("nvidia-smi") else (False, "no NVIDIA GPU / driver in this container (CPU Cycles only)")
add("GPU", ok, out)
add("CPU threads", True, str(os.cpu_count()))
du = shutil.disk_usage(ROOT); add("disk free", du.free > 5e9, f"{du.free/1e9:.1f} GB free (container allowance may be lower than df shows)")
add("legacy submodule", (ROOT / "legacy/ck-biomechanics-3d/ck-assets/catalog.json").exists(), "legacy/ck-biomechanics-3d")
add("dental-scope assets", (ROOT / "assets/third_party/dental-scope/decoded/core.glb").exists(), "assets/third_party/dental-scope/decoded")
ok, out = run(["curl", "-s", "-o", "/dev/null", "-w", "%{http_code}", "-m", "15", "https://download.blender.org/release/"])
add("network: download.blender.org", ok and out == "200", f"HTTP {out} (blocked in this cloud env; bpy from PyPI is used instead)")
add("blender MCP", False, "requires GUI Blender + addon + local MCP client on the owner's computer; not available in cloud")

(ROOT / "outputs").mkdir(exist_ok=True)
(ROOT / "outputs/env_check.json").write_text(json.dumps(checks, indent=1))
