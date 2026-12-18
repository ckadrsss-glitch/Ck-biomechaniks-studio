# CANTILEVER GEOMETRY — EP02 (individual design, author's major correction 2026-12-18)

> **THIS CASE ONLY.** Every length below is measured on the demo dentition of the film (Z-Anatomy 43–45 + 47, 46 missing,
> 47 tipped 20° mesially). It is **not a template**. For a patient, repeat the steps: choose the point → measure → transfer → bend → fit.
> The earlier fixed design (6 / 4 / 19 mm, three 90° bends with Nance) was withdrawn by the author and is not used.

Source of truth: `assets/cantilever.json` + `src/cantilever.js` (`buildCantilever`) + `src/film.js` (`designCase`).
Measured values: `qa/qa_geometry_ep02.json` (`case`, `template`), `qa/geometry_check.json`, `qa/dimensions.json`.

## 1. Clinical start

| Item | This case |
| --- | --- |
| Missing | 46 (space 11.4 mm = mesio-distal width of the calibrated 46 model) |
| 47 | tipped 20° mesially (schematic tilt of the model), single buccal tube 0.022 × 0.028″, 4 mm long |
| Anchor unit | 43–44–45 with brackets (0.022 × 0.028″ slot), passive SS 0.019 × 0.025″ segment |
| Cantilever | TMA 0.017 × 0.025″, no helix |

## 2. Attachment point (selected, not fixed)

Candidates: the interbracket gaps 43–44 and 44–45 on the stabilising arch (middle of each gap).

| | 43–44 (chosen) | 44–45 |
| --- | --- | --- |
| Distance tube → point (d, at contact) | 27.2 mm | ≈ 20.1 mm (7.1 mm shorter) |
| Force for the same uprighting moment (F = M / d) | 1 | ≈ 1.35 × |
| Gap width between brackets | 3.65 mm (hook ⌀ 2 mm fits) | — |

Reasoning (statics, no number on screen): a longer lever gives the same moment with a smaller vertical force, so less
extrusion of 47 and less intrusive load on the anchor unit; a longer free arm is also more flexible (the deflection of a
cantilever beam grows with the cube of its length), so the force decays more slowly per mm of deactivation.
Limits: the point must leave room for the hook between the brackets, and the arm must stay clear of the 44/45 brackets and the mucosa.

## 3. Individual measurement (on the dentition)

| # | Measurement | This case | How it is used |
| --- | --- | --- | --- |
| 1 | Working part inside the tube | 5 mm (4 mm tube + 1 mm distal) | stop bend at 5.2 mm from the end (0.2 mm from the mesial tube edge) |
| 2 | Tube exit → selected point, **along the tube axis** | 27.7 mm | arm length |
| 3 | Vertical difference tube axis → arch at the point (Δ) | 10.5 mm | arm descent and riser |
| 4 | Hook | ⌀ 2 mm centreline around the SS arch, lingual curl | Bird Beak round beak |

The arm descent α and the arm length are **solved** (`designCase`, nested bisection) so that the **passive** hook lies over
the middle of the 43–44 gap (offset −0.0001 mm) and **5.5 mm apical** to the arch (activation unchanged from the previous
EP02 design, so the force system is unchanged).

**Wire length ≠ force arm.** The arm (22.8 mm) is a wire length along the inclined arm; the force arm d is the perpendicular
distance from the tube to the vertical line of action at the hook (27.2 mm at contact).

## 4. Design (this case) — author's correction 2026-12-18: STOP BEND at the tube

| Part | mm | Bend after it | Angle | Tool |
| --- | --- | --- | --- | --- |
| Working end (in tube 5 + 0.2 to the tube edge) | 5.2 | B0 STOP BEND | 45° apical | Tweed arch bending pliers |
| Stop drop (compact) | 2.6 | B0b | 42.7° back (occlusal) → the arm keeps descending 2.3°, **no return to the tube level** | Tweed |
| Active arm | 22.8 | B1 | 90° occlusal (riser) | Tweed |
| Riser | 7.0 | B2 | 180° lingual hook, ⌀ 2 mm | Bird Beak 139 |
| Tip | 0.4 | — | — | — |
| Excess (cut) | 6.0 | — | — | hard-wire cutter |

Totals: finished 42.4 mm, blank 48.4 mm. Bend radius of the Tweed bends 0.396 mm.

- **Stop bend:** directly at the mesial edge of the 47 tube; limits the insertion depth. It does **not** by itself prevent
  the end from slipping back out (distally) — that needs another measure (e.g. a distal end bend or ligation), not shown.
- **Stop drop 2.6 mm** (chosen): longer than the 2.2 mm working face of the Tweed beak, so the second bend can be gripped
  without the first one inside the jaws (QA: with 1.2 mm the beak hit the first bend).
- **Riser 7 mm** (chosen for this case): the arm now runs lower (stop drop + descent), the riser brings the hook back to the arch.
- 45° and 2.6 mm are values of this demo case, not universal; α and the arm length follow from the measurement.
- Not used: helix, loops, auxiliary arch.

## 5. Checks (measured on the sampled centreline, `qa/geometry_check.json`) — all PASS

| Item | Design | Measured | Tol |
| --- | --- | --- | --- |
| Working end to stop bend | 5.2 | 5.200 | 0.01 |
| Stop drop | 2.6 | 2.600 | 0.01 |
| Stop bend | 45° | 45.0° | 0.5° |
| Arm descent | 2.33° | 2.33° | 0.5° |
| Arm | 22.818 | 22.818 | 0.01 |
| Riser | 7 | 6.996 | 0.01 |
| Hook centreline ⌀ | 2 | 2.000 | 0.01 |
| Riser ⟂ arm | 90° | 90.0° | 0.5° |
| TMA 0.017×0.025 in tube lumen / SS 0.019×0.025 in slot (0.022×0.028) | fits | play 0.005/0.003″ · 0.003/0.003″ | — |

Scale template of THIS case: `TEMPLATE_1to1.svg` (1 unit = 1 mm, check the 10 mm bar).
