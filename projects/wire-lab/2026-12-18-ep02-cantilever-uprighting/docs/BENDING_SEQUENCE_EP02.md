# BENDING SEQUENCE — EP02

The sequence uses one straight TMA 0.017×0.025″ wire, bent from end A (the working end) toward the hook.

Before each bend the film shows:
1. the start and end of the measured part (dimension line);
2. the size in mm;
3. the tool and its working part;
4. the grip point (blue dot);
5. the direction of the bend.

The view is one stable orthographic front view. Only STEP 04 uses a side view, because the hook curls out of the plane.

The timings come from `src/timeline.js`. The shown text, measured length and step used are checked in `qa/qa_geometry_ep02.json` (`bench.grips`).

| Step | Film time | Measure (start → end) | Tool, working part | Grip | Bend | On-screen text |
| --- | --- | --- | --- | --- | --- | --- |
| 01 WORKING END | 5.0–8.1 s | endA → B1 = **6 mm** (Nance step gauge) | Nance, 6 mm step | at 6 mm from end A | **90° gingival**, R 0.396 | NANCE · 6 mm STEP · 90° GINGIVAL |
| 02 TRANSITION | 8.3–11.4 s | after B1 → B2 = **4 mm** (Nance step gauge) | Nance, 4 mm step | at 4 mm after B1 | **90° back to mesial** | NANCE · 4 mm STEP · 90° MESIAL |
| 03 ACTIVE ARM | 11.6–14.95 s | after B2 → B3 = **19 mm** (ruler) | ruler + Nance (3 mm step as the bending edge) | at 19 mm | **90° occlusal** | RULER 19 mm · NANCE · 90° OCCLUSAL |
| 04 HOOK | 15.2–18.9 s | after B3 → B4 = **4 mm** (ruler) | Bird Beak 139, round beak inside the hook | at 4 mm (riser end) | **180° lingual** around the round beak, ⌀ 2 mm | RULER 4 mm · BIRD BEAK 139 · 180° LINGUAL |
| 05 CHECK | 20–23 s | grid check: WORKING END 6 mm, ARM 19 mm, HOOK ⌀ 2 mm (side-view PiP) | mm grid | — | — | CANTILEVER READY |

## Physical feasibility (checked)

**Nance is used only for in-plane 90° bends.** The wire is gripped across its small dimension between the stepped beak and the flat beak. Measured grip drift is ≤ 0.0001 mm and turn ≤ 0.47° (`bench.static`). No wire–jaw penetration was found in 283 bench frames.

**The 180° out-of-plane hook is made only with the Bird Beak round beak.** It is never made with Nance, because a curl of ⌀ 2 mm is not possible on a stepped beak.

**The wire never crosses itself.** The worst self-gap is 1.25 mm.

## Tool cards (name + working part before the first use)

| Card | Text |
| --- | --- |
| Nance | stepped beak 3 / 4 / 5 / 6 mm |
| Bird Beak 139 | round beak forms the hook |
| Ruler | 19 mm and 4 mm |
| Push-pull gauge | at activation |

The plier models are schematic, and this is stated on screen.
