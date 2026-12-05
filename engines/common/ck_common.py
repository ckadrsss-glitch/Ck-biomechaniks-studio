"""Shared helpers for CK BIOMECHANICS STUDIO engines (paths, brand palette, mesh export).

Engines live in folders with hyphens (engines/dental-anatomy, engines/aligner ...), so they are not
Python packages. Import them through `ck_common.use("dental-anatomy")`, which puts the folder on sys.path.
"""
from __future__ import annotations

import json
import sys
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ENGINES = ROOT / "engines"
LEGACY = ROOT / "legacy" / "ck-biomechanics-3d"
LEGACY_ASSETS = LEGACY / "ck-assets"
THIRD_PARTY = ROOT / "assets" / "third_party"
OUTPUTS = ROOT / "outputs"


def use(*engines: str) -> None:
    """Make engine folders importable: use("dental-anatomy", "aligner")."""
    for e in engines:
        p = str(ENGINES / e)
        if p not in sys.path:
            sys.path.insert(0, p)


@lru_cache(maxsize=1)
def brand() -> dict:
    return json.loads((ROOT / "config" / "brand.json").read_text())


def palette(background: str = "graphite") -> dict:
    """Active semantic palette (hex strings). See config/brand.json; legacy films are never recoloured.
    On graphite the `on_graphite` overrides (higher-contrast blue, Phase 1.1) apply; on pearl the base values."""
    b = brand()["semantic_palette"]
    pal = {k: v for k, v in b[b["active"]].items() if k != "on_graphite"}
    if background == "graphite":
        pal.update({k: v for k, v in b[b["active"]].get("on_graphite", {}).items() if k != "note"})
    return pal


def hex_to_rgb01(h: str) -> tuple[float, float, float]:
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))


def require_legacy() -> None:
    if not (LEGACY_ASSETS / "catalog.json").exists():
        raise SystemExit(
            "legacy/ck-biomechanics-3d is not checked out. Run: git submodule update --init legacy/ck-biomechanics-3d"
        )


def out_dir(*parts: str) -> Path:
    p = OUTPUTS.joinpath(*parts)
    p.mkdir(parents=True, exist_ok=True)
    return p
