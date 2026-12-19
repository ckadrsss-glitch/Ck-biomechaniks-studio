# EP04 Helical bulbous loop: step sequence and geometry (2026-12-19)

The only source of the sequence is the author's photo of the handout "Helical bulbous loop exercise" (items 1–11). The photo is not shown in the video. The values below come from the parametric model `src/helix.js` and the geometric QA `docs/qa/qa_geometry.json`. They were measured on the model, not written by hand.

## Steps and handout items

| Film step | Time, s | Handout item | What the model does | Check (QA) |
| --- | --- | --- | --- | --- |
| 01 MARK THE WIRE | 5.0–6.3 | 2 (wire, plier, 7.0 mm, Ø 3.0–3.5) | pencil mark at s = 15 mm, ruler | state: straight, length 53.22 mm |
| 02 BEND 90° | 6.3–8.9 | 3 "bend up at the degree of 90" | F = +90°, mesial arm still, round beak Ø 1.143 (.045) | F = 90.0°; beak gap 0 |
| 03 ADD 30° | 8.9–12.0 | 4 "bend up more to the degree of 30" | F = +120° in total (toward the arm) | F = 120.0°; beak gap 0 |
| 04 MARK 5.5 MM | 12.0–15.0 | 5 "marking point 5.5 mm → 7.0 mm loop" | second mark 5.5 mm along the inclined leg from the vertex | mark_along_leg 5.50 mm |
| 05 FORM THE HELIX | 15.0–20.2 | 6 "hold 3.0 mm away from the end of beak … more roundly with index finger" | wire held at the mark on the .075 section, which starts 3.0 mm from the beak end; one direction, pliers still; wrap 0 → 280° | T = −280° (0.78 turn); grip H gap 0 |
| 06 COMPLETE 1.5 TURNS | 20.2–25.85 | 7 "1 1/2 helical is completed" | pliers move along the coil (grip G at 280°), wrap to 566°; the distal leg is brought back into the loop plane by finger (P) | T = −566° = 1.57 turns; grip G gap 0; no turn crossing (≥ 0.050 mm) |
| 07 CHECK SYMMETRY | 25.85–28.0 | 8 "check the symmetry of loop" | axis through the coil centre and the base; legs 14.1° / 11.8° to the axis; helix not touched | — |
| 08 POSITION THE PLIERS | 28.0–29.2 | 9 "note the position of plier" | pliers at the loop base, both legs between the beaks (concave jaw on the outer face of the first leg) | 0 beak hits |
| 09 BEND THE DISTAL LEG | 29.2–32.0 | 10 "bend up the distal leg" (3.5 / 3.5) | D = +86°: distal leg to horizontal, also removes the leg pitch | distal end (15.25, 0.00, 0.00), heading 0°, pitch 0° |
| 10 FINAL CHECK | 32.0–37.95 | 11 "check the flatness" | height, outer Ø, 1.5 turns, angled view, top view | arms on one line and in one plane |

## Final dimensions (model, measured)

| Value | Model | Handout / brief |
| --- | --- | --- |
| Wire | 0.020 × 0.025″ (0.508 × 0.635 mm), SS | 0.020 × 0.025″; the alloy is not named |
| Loop height | 7.00 mm | 7.0 mm |
| Coil outer Ø | 3.18 mm (inner 2.16 mm) | 3.0–3.5 mm |
| Helix | 566° = 1.57 turns, shown as "1½" | 1½ turns |
| Turn pitch | 0.685 mm (section 0.635 + gap 0.05) | turns side by side |
| Coil depth | 2.01 mm | — |
| Neck gap at the base | 0.10 mm (projected) | — |
| Loop axis tilt | 15.9° toward the mesial arm | follows from 90° + 30° |
| Legs to the axis | 14.1° / 11.8° | "check the symmetry" |
| First leg / distal leg | 4.07 / 4.97 mm | — |
| Blank | 53.22 mm; 3D length constant in every frame (53.22 / 53.22) | no length change |
| Arms | fixed end (−15, 0, 0); distal end (15.251, −0.001, 0), heading 0°, pitch 0° | arms on one level and in one plane |
| Turn-to-turn clearance | ≥ 0.050 mm in every checked frame and in the final shape | no crossing |

## Decisions the author should know
1. **30° gives a tilted loop.** 90° + 30° = 120° at the first bend makes the loop axis lean 15.9° toward the mesial arm. The legs are 14.1° and 11.8° to that axis. The model keeps the handout angles. It does not straighten the loop.
2. **1.57 turns is shown as "1½".** The wrap angle is solved for a 0.10 mm neck gap at the base. That gives 566°, not exactly 540°.
3. **The coil is slightly larger than the beak.** A tight wrap on the .075″ section (Ø 1.905 mm) would give an outer Ø of 2.92 mm, below the handout minimum of 3.0 mm. The model solves the coil radius from the 7.0 mm height. That gives an outer Ø of 3.18 mm (inner 2.16 mm): the wire touches the beak at the grip, and the rest is rounded by the index finger (handout item 6).
4. **The pliers regrip once along the coil.** The first grip is at the mark (0 → 280°). The second is at 280° on the formed turn (280° → 566°). One grip cannot form 1.5 turns without the free leg passing through the concave jaw.
5. **The helix advances toward the beak tip.** In the clinic this side is buccal, away from the bone. The second pitch rise starts 40° before the full turn, so the turn being wrapped clears the first turn by 0.05 mm during the wrap as well as at the end (first QA run: −0.055 mm at t = 22.44 s without it).
6. **Distal-leg alignment (P).** After the coil, the distal leg is 2 turn pitches out of the loop plane. It is brought back by finger over 1.5 mm, starting 1.4 mm after the coil. The D bend then removes the remaining pitch, so the distal arm lies at z = 0.
7. **Plier geometry.** The beak sections .045 / .060 / .075″ come from catalogue snippets (see `SCIENTIFIC_REFERENCES_EP04_HELICAL.md`). The section length of 1.5 mm and the concave jaw size (width 1.8 → 0.7 mm, half-height 1.5 → 0.14 mm) are demo values. With the wider jaw of the closing-loop film, the jaw at grip G and at the base crossed the legs: 113 and then 62 frames in QA, 0 after the change.

## QA history
- **Run 1:** 113 frames with the wire in a beak (grip G, approach and the exiting distal leg); self-clearance −0.055 mm; D gap −0.012 mm (a 2D measure of a 3D bend).
- **Run 2:** the second pitch rise starts earlier, the jaw is narrower, the opening on the coil is 4°, and the D clamp search ran over the whole wire. Result: 62 frames at D, because the search also took the mesial arm under the jaw and opened the jaw 2.5 mm.
- **Run 3 (final):** the D clamp search covers only the first leg (shift 1.27 mm, 4.9°). The opening at D is 4°. Result: **0 hits** in 495 plier frames. Self-clearance 0.050 mm. All grips are at contact (gap 0, measured in 3D to the beak axis). The clinic is clean.
