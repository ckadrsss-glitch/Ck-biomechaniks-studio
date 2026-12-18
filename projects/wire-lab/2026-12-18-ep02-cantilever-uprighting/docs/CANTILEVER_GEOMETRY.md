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
| Distance tube → point (d, at contact) | 27.7 mm | ≈ 20.7 mm (7.1 mm shorter) |
| Force for the same uprighting moment (F = M / d) | 1 | ≈ 1.34 × |
| Gap width between brackets | 3.65 mm (hook ⌀ 2 mm fits) | — |

Reasoning (statics, no number on screen): a longer lever gives the same moment with a smaller vertical force, so less
extrusion of 47 and less intrusive load on the anchor unit; a longer free arm is also more flexible (the deflection of a
cantilever beam grows with the cube of its length), so the force decays more slowly per mm of deactivation.
Limits: the point must leave room for the hook between the brackets, and the arm must stay clear of the 44/45 brackets and the mucosa.

## 3. Individual measurement (on the dentition)

| # | Measurement | This case | How it is used |
| --- | --- | --- | --- |
| 1 | Working part inside the tube | 5 mm (4 mm tube + 1 mm distal) | first mark on the blank |
| 2 | Tube exit → bend point, **along the tube axis** | 25.7 mm | second mark: straight part = 5 + 25.7 = **30.7 mm** |
| 3 | Vertical difference tube axis → arch at the point (Δ) | 10.5 mm | Δ − riser − hook offset = passive offset |
| 4 | Hook | ⌀ 2 mm centreline around the SS arch, lingual curl | Bird Beak round beak |

The bend point is solved (bisection in `designCase`) so that the **passive** hook lies exactly over the middle of the 43–44
gap: offset −0.0005 mm (`qa/qa_geometry_ep02.json → case`).

**Wire length ≠ force arm.** The straight part (30.7 mm) is a wire length along the tilted tube axis. The force arm d is the
perpendicular distance from the tube to the vertical line of action at the hook (27.7 mm at contact). They differ.

## 4. Design (this case)

| Part | mm | Bend after it | Angle | Tool |
| --- | --- | --- | --- | --- |
| Straight part (in tube 5 + arm 25.7) | 30.7 | B1 | 90° occlusal (in plane) | Tweed arch bending pliers |
| Riser | 4.0 | B2 | 180° lingual hook, ⌀ 2 mm (out of plane) | Bird Beak 139 |
| Tip | 0.4 | — | — | — |
| Excess (cut) | 6.0 | — | — | hard-wire cutter |

Totals: finished 38.8 mm, blank 44.8 mm. Bend radius B1 0.396 mm (Tweed edge 0.18 + half wire thickness).

**No bend at the tube exit in this case.** The 20° mesial tip of 47 already directs the straight arm apically, so the arm
passes below the 44/45 brackets without an extra step; only functional bends are made (riser and hook).
**Riser 4 mm** is the one chosen value: it keeps the activated arm apical to the 44/45 brackets. With Δ = 10.5 mm the passive
hook lies **5.5 mm apical** to the arch: that is the activation.

## 5. Checks (measured on the sampled centreline, `qa/geometry_check.json`)

| Item | Design | Measured | Tol | Result |
| --- | --- | --- | --- | --- |
| Straight part | 30.674 | 30.674 | 0.01 | PASS |
| Riser | 4 | 3.997 | 0.01 | PASS |
| Hook centreline ⌀ | 2 | 2.000 | 0.01 | PASS |
| Straightness of the straight part | 0° | 0.174° | 0.5° | PASS |
| Riser ⟂ straight part | 90° | 90.0° | 0.5° | PASS |
| TMA 0.017×0.025 in tube lumen 0.022×0.028 | fits | play 0.005 / 0.003″ | — | PASS |
| SS 0.019×0.025 in slot 0.022×0.028 | fits | play 0.003 / 0.003″ | — | PASS |

Scale template of THIS case: `TEMPLATE_1to1.svg` (1 unit = 1 mm, check the 10 mm bar).
