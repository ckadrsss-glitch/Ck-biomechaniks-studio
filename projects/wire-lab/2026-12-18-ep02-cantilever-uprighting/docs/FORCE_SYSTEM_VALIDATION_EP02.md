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
| Hook | point contact on the SS arch, between 44 and 45 | a force only, perpendicular to the arch |

The system is statically determinate.

## Correction of brief §10 (author rule 7: brief vs. science)

The brief puts the **passive free end occlusal to the arch** and activates it **apically** onto the arch. That variant gives:
- an extrusive force on the anchor teeth;
- an intrusive force on 47;
- a **mesial crown** moment on 47.

That is the opposite of uprighting.

**Implemented variant.** The free end lies **apical** to the arch in the passive state. Activation lifts the hook **occlusally** onto the arch. The bench shows "PASSIVE POSITION · FREE END APICAL TO THE ARCH", and the passive hook sits 8.3 mm below contact.

This matches:
- Bilinska 2022, Dent J (PMID 35877409): molar extrusion, an uprighting moment and anterior intrusion;
- the legacy skill `ck-cantilever-system`.

## Results (from the solved shape at contact)

| Quantity | Result | Shown as |
| --- | --- | --- |
| Force on 47 at the tube | **occlusal = EXTRUSIVE** | blue arrow "EXTRUSIVE FORCE" |
| Couple at the tube | **distal crown tip = UPRIGHTING** (CCW in the film view, mesial to the right) | amber arc "UPRIGHTING MOMENT" |
| Force on the arch (43–45) | **apical = REACTIVE INTRUSIVE**, equal and opposite (ΣFy = 0) | orange arrow "REACTIVE INTRUSIVE FORCE" |
| M at the tube | **M = F × d** | d = perpendicular distance from the tube centre to the vertical line of action at the hook: 21.0 mm in the film's tilted 47; 19.4 mm with the tube horizontal |
| Moment about the 47 CR | F × (x_hook − x_CR): **24.0 mm × F** at the start | not shown as a number; the arc around the CR appears only in the uprighting scene |

The couple in the tube is distinct from the moment about the CR:
- the couple in the tube is the load the wire applies to the bracket/tube end;
- the moment about the CR is the net rotational effect of the force system on the tooth.

The CR is **schematic**: 0.45 root length below the CEJ, with no source for this model. It is labelled "CR SCHEMATIC".

## Force magnitude

**No validated value exists for this exact design** (TMA 0.017×0.025, no helix, 19 mm arm, 8.3 mm activation). The film therefore shows the **measuring principle**: a push-pull gauge under the free end, read at arch level, with "NO VALIDATED FORCE VALUE FOR THIS DESIGN".

The closest published data is Jacob et al. 2021 (PMID 34932713). Its design is different: a 5 × 25 mm β-Ti cantilever, 10 mm preactivation and 0.018 SPEED tubes. That data is **not transferred**.

## Behaviour during uprighting (relative, illustrative)

| Time (s) | 31.2 | 32.2 | 33.3 | 34.3 | 35.3 | 36.4 | 37.4 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 47 tilt (°) | 20 | 19.7 | 17.9 | 13.0 | 8.1 | 6.3 | 6.0 |
| F / F0 | 1 | 0.98 | 0.85 | 0.53 | 0.24 | 0.14 | 0.12 |

- The arrows scale with F/F0, so the force decays as the wire deactivates. **No magnitudes are shown.**
- The anchor unit is shown intruding slightly (0.2 mm, illustrative): it is **not absolutely fixed**.
- The movement is a time-lapse with no guaranteed outcome, as stated on screen.
