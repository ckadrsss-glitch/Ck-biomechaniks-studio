# FORCE SYSTEM VALIDATION — EP02

**Level: STATICS.** The model is a planar elastica with EI = 1 and no material constant, and it is **not FEM**. It gives directions, distances and ratios. It does not give gram or newton values.

Implementation:
- `src/cantilever.js`: `shapeWithF`, `solveHook`, `loads`.
- Reports: `qa/force_system.json` and `qa/qa_geometry_ep02.json` (`mech`).

## Chosen mechanics (one)

The design is a **one-couple system** (Lindauer & Isaacson 1995, PMID 8935039). The two ends are engaged differently:

| End | Engagement | Loads |
| --- | --- | --- |
| Working end | in the 47 tube | a couple + a force |
| Hook | point contact on the SS arch, in the **selected** 43–44 interbracket gap | a force only, perpendicular to the arch |

The system is statically determinate.

## Correction of brief §10 (author rule 7: brief vs. science)

The brief puts the **passive free end occlusal to the arch** and activates it **apically** onto the arch. That variant gives:
- an extrusive force on the anchor teeth;
- an intrusive force on 47;
- a **mesial crown** moment on 47.

That is the opposite of uprighting.

**Implemented variant.** The free end lies **apical** to the arch in the passive state. Activation lifts the hook **occlusally** onto the arch. The film shows "PASSIVE: FREE END APICAL TO THE ARCH" and the passive position as a dashed line during activation. In this case the passive hook sits 5.5 mm apical to the arch (Δ 10.5 mm tube axis → arch at the point, minus the 4 mm riser and the hook offset).

This matches:
- Bilinska 2022, Dent J (PMID 35877409): molar extrusion, an uprighting moment and anterior intrusion;
- the legacy skill `ck-cantilever-system`.

## Results (from the solved shape at contact)

| Quantity | Result | Shown as |
| --- | --- | --- |
| Force on 47 at the tube | **occlusal = EXTRUSIVE** | blue arrow "EXTRUSIVE FORCE" |
| Couple at the tube | **distal crown tip = UPRIGHTING** (CCW in the film view, mesial to the right) | amber arc "UPRIGHTING MOMENT" |
| Force on the arch (43–45) | **apical = REACTIVE INTRUSIVE**, equal and opposite (ΣFy = 0) | orange arrow "REACTIVE INTRUSIVE FORCE" |
| M at the tube | **M = F × d** | d = perpendicular distance from the tube centre to the vertical line of action at the hook: **27.2 mm** in the film's tilted 47 (25.4 mm with the tube horizontal, `qa/force_system.json`). d is **not** the wire length (arm 22.8 mm along the inclined arm) |
| Moment about the 47 CR | F × (x_hook − x_CR): **30.2 mm × F** at the start | not shown as a number; the arc around the CR appears only in the uprighting scene |

The couple in the tube is distinct from the moment about the CR:
- the couple in the tube is the load the wire applies to the bracket/tube end;
- the moment about the CR is the net rotational effect of the force system on the tooth.

The CR is **schematic**: 0.45 root length below the CEJ, with no source for this model. It is labelled "CR SCHEMATIC".

## Force magnitude

**No validated value exists for this exact design** (TMA 0.017×0.025, no helix, stop bend + 22.8 mm arm, 5.5 mm activation, this case). The film therefore shows the **measuring principle**: a push-pull gauge under the free end, read at arch level, with "NO VALIDATED FORCE VALUE FOR THIS DESIGN".

The closest published data is Jacob et al. 2021 (PMID 34932713). Its design is different: a 5 × 25 mm β-Ti cantilever, 10 mm preactivation and 0.018 SPEED tubes. That data is **not transferred**.

## Behaviour during uprighting (relative, illustrative)

| Time (s) | 33.2 | 33.9 | 34.7 | 35.4 | 36.1 | 36.9 | 37.6 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 47 tilt (°) | 20 | 19.86 | 18.89 | 16.25 | 13.61 | 12.64 | 12.5 |
| F / F0 | 1.00 | 0.98 | 0.85 | 0.51 | 0.18 | 0.07 | 0.05 |

- The arrows scale with F/F0, so the force decays as the wire deactivates. **No magnitudes are shown.**
- The anchor unit is shown intruding slightly (0.2 mm, illustrative): it is **not absolutely fixed**.
- The time-lapse stops at 12.5° (from 20°), where the computed force has almost decayed (F/F0 ≈ 0.04): the cantilever deactivates and must be reactivated to continue ("FORCE DECAYS AS 47 UPRIGHTS · REACTIVATE · CR SCHEMATIC"). The earlier version continued to 6° with zero force: corrected.
- The movement is a time-lapse with no guaranteed outcome.

## Choice of the attachment point (statics)

For the same uprighting moment M, F = M / d. Moving the hook from the 44–45 gap (d ≈ 20.1 mm) to the 43–44 gap (d ≈ 27.2 mm)
lowers F by about 26 % (×0.74): less extrusion of 47 and less intrusive reaction on the anchor unit. This is pure statics of
this geometry; no force value is claimed.

## Reference example (not used as data)

Tamer et al. 2020 (Turk J Orthod; doi 10.5152/TurkJOrthod.2020.19059, PMID 32974065, PMC7491971; record and abstract opened)
is quoted in the author's brief with Fig. 4, p. 186: 75 gf × 16 mm = 1200 gf·mm. **The full text and Fig. 4 could not be
opened from this environment** (PMC returned a reCAPTCHA page), so the numbers are not verified. Only the arithmetic
(75 × 16 = 1200) is consistent. They are **not shown** on screen; the film shows only M = F × d.

## Stop-bend geometry (author's correction 2026-12-18): one-couple check

The working end stays straight in the tube (couple + force); the stop bend and the arm angle are **outside** the tube (in the
elastic span, clamp at the mesial tube edge); the hook is still a point contact (force only). So the system is still a
statically determinate **one-couple system**. Re-checked with the new geometry (`qa/qa_geometry_ep02.json → mech`):
force on 47 occlusal (extrusive), couple at the tube distal crown tip (uprighting, CCW), force on the arch apical
(reactive intrusive), ΣFy = 0; d = 27.2 mm (previous design 27.7 mm); activation 5.5 mm (unchanged); the force decays
during uprighting as before (F/F0 0.05 at 12.5°). The stop bend changes where the arm runs (lower, in the vestibule), not the
force system.
