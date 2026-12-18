# CANTILEVER GEOMETRY — EP02

**Sources of truth.**
- Parameters: `assets/cantilever.json`.
- Geometry and statics: `src/cantilever.js`, a pure module run by the film, `tools/design.mjs` and `tools/qa.cjs`.
- Scale template: `TEMPLATE_1to1.svg` (1 SVG unit = 1 mm; print at 100 % and check the 10 mm bar).

> **Demo dimensions** fitted to the Z-Anatomy model (space of 46 = 11.38 mm, the 46 model's mesio-distal width). They are not universal. Measure the patient before bending:
> - the distance from the 47 tube to the 44/45 interbracket gap;
> - the vestibular depth.
>
> Then adjust Lw, step, La and riser.

## Wire and compatibility

| | Section (in) | mm | Slot / lumen | Play (in) | Result |
| --- | --- | --- | --- | --- | --- |
| Cantilever TMA | 0.017×0.025 | 0.432×0.635 | 47 tube 0.022×0.028 | 0.005 / 0.003 | fits (passive in the lumen) |
| Stabilising segment SS 43–45 | 0.019×0.025 | 0.483×0.635 | brackets 0.022×0.028 | 0.003 / 0.003 | fits |

The hook's inner opening is 1.365 mm, which is more than the 0.483×0.635 mm archwire: the hook wraps the arch. All wire is silver (TMA and SS).

## Shape (one wire, bent from end A)

| Part | Straight (mm) | Bend after it | Angle | Radius (centreline) | Plane |
| --- | --- | --- | --- | --- | --- |
| Working end (into the 47 tube) | 6 | B1 | 90° gingival | 0.396 mm | in plane |
| Step (transition) | 4 | B2 | 90° back to mesial | 0.396 mm | in plane |
| Active arm | 19 | B3 | 90° occlusal | 0.396 mm | in plane |
| Riser | 4 | B4 | 180° hook, lingual | 1.0 mm (⌀ 2) | out of plane |
| Tip | 0.4 | — | — | — | — |
| **Total** | | | | | **38.41 mm** |

- The working end and the arm are parallel (0°, measured). Arm and step run **buccal** to the crowns.
- The arm passes apical to the brackets and occlusal to the gingiva/bone margin in the installed state. QA found 0 hits with teeth, gingiva and bone.
- There is no helix, no loop, no second wire, no mini-screw and no auxiliary slot.

## Measured (not copied) — `qa/geometry_check.json`

| Item | Design | Measured | Tolerance | |
| --- | --- | --- | --- | --- |
| working end | 6 | 6.000 | 0.01 | PASS |
| step | 4 | 4.000 | 0.01 | PASS |
| arm | 19 | 19.000 | 0.01 | PASS |
| riser | 4 | 3.996 | 0.01 | PASS |
| hook centreline ⌀ | 2 | 2.000 | 0.01 | PASS |
| working end ∥ arm | 0° | 0° | 0.5° | PASS |

Dimension table: `qa/dimensions.json`.
