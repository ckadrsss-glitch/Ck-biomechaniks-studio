# EP04 — Closing loop: handout → model → film

Source: the author's handout «Wire bending — Closing loop exercise» (photo in the session, **not** used in the video),
items 1–11 and the handwritten note. Model: `src/closing.js`, parameters `assets/closing.json`, check `tools/qa.cjs`
→ `docs/qa/qa_geometry.json`. Evidence level: ILLUSTRATIVE (plastic bends formed exactly on the beak, no springback).

## Handout items and film steps

| Handout | Handout text | Film step (time, s) | Model state at the end of the step (QA) |
| --- | --- | --- | --- |
| 1 | .0215 × .028″ SS, Omega loop / Tweed plier, pencil, cutter | 2–5 MATERIAL & TOOLS | straight wire, L = 44.12 mm |
| 2 | rectangular wire, Tweed loop forming plier, length max 7.0 / min 6.5 mm, outer Ø 3.0 mm | STEP 01 MARK THE WIRE (5.0–6.3) | mark at the end of the fixed arm (s = 15 mm) |
| 3 | first, bend up 90° | STEP 02 (6.3–8.9) | F = 90°, plier on the 1.4 mm step, fixed arm still |
| 4 | bend up 15° more | STEP 03 (8.9–12.0) | F = 105° (dotted 90° line + separate 15° arc, TOTAL 105°) |
| 5 | marking point 4.5 mm → 6.0 mm loop; 5.5 mm → 7.0 mm loop | STEP 04 MARK 5.5 MM (12.0–15.0) | ruler from the vertex along the tilted leg, mark at 5.5 mm |
| 6 | no movement of plier, bend down the loop with index finger at once | STEP 05 (15.0–20.0) | T = −180° in one movement on the 1.9 mm step, plier still |
| 7 | close the loop many times across the neck | STEP 06 (20.0–25.0) | V2: T = −204° in three pushes (−9°, −8°, −7°), push contact shown on the outer face, plier holds the top |
| 8 | check the symmetry of loop | STEP 07 (25.0–28.0) | plier removed; axis + measured leg angles 12° / 12° (12.2 / 11.8); free leg down (heading −99°) |
| 9 | note the position of plier | STEP 08 (28.0–29.2) | plier at the loop base: round beak (1.4 mm step) outside the second leg, concave beak on the outer face of the first leg — the jaws clamp both legs (V2) |
| 10 | bend up the distal leg | STEP 09 (29.2–32.0) | D = +99° with the base clamped (neck stays 0.07 mm): distal arm horizontal, on the line of the fixed arm (end y = 0.000, heading 0°) |
| 11 | check the flatness | STEP 10 (32.0–38.0) | front: HEIGHT 7.0 mm, OUTER Ø 3.0 mm, arms on one line; edge-on view: one plane |
| note | «↕ 2–7.5 mm, активация 1.5 mm» | — | **not shown** (brief: no activation, no forces) |

## Interpretations that need the author's confirmation

1. **Outer Ø 3.0 mm.** The round top is formed on the 1.9 mm step (Hu-Friedy .075″). With 0.0215″ wire the outer
   diameter is 1.9 + 4 × 0.273 = 2.99 mm, inner 1.90 mm — matches the handout's 3.0 mm.
2. **5.5 mm mark → 7.0 mm loop.** Both handout pairs (4.5 → 6.0, 5.5 → 7.0) differ by 1.5 mm = the outer radius of the
   top. The model therefore puts the **beak centre** 5.5 mm from the first-bend vertex; height from the arm axis to the
   outer top = 7.00 mm. The wrap then starts 5.37 mm along the leg, i.e. the beak contact lies 0.13 mm short of the
   pencil mark (inside the mark's width on screen). The literal reading «wrap starts at the mark» gives 7.13 mm.
   Height is measured from the **centreline of the arm** to the outer surface of the top.
3. **V2 (author's correction 2026-12-18): neck almost closed, 204°.** Gap 0.072 mm, legs 12.2° / 11.8° to the axis
   (axis through the top centre and the neck point), mirror deviation of the first leg reflected onto the second ≤ 0.03 mm,
   axis tilted 2.8°. 205° would touch, 210° crosses. V1 below is kept for the record.
   **V1: 198° instead of a crossed neck.** A mirror-symmetric neck (both legs 15° from the axis, top wrap 210°)
   makes the legs cross by ≈ 0.4–0.5 mm (scan: 205° → gap 0.000 mm, 210° → −0.37 mm). The brief forbids crossing, so
   the film stops at 198°: neck gap 0.53 mm, legs 9.3° / 8.7° to the loop axis (visually symmetric), axis tilted ≈ 6°
   toward the fixed arm. If the author wants the crossed («ℓ») neck, the legs must leave the plane (out-of-plane offset),
   which is a different geometry.
4. **Distal bend 99°** (V1: 93°), not 90°: D = 204° − 105° brings the distal arm back to heading 0°. No extra angle.
5. Arm lengths (15 / 13 mm), the 1.4 mm step for the first and distal bends, the step length 1.4 mm and the concave
   tip thickness are demo choices (no catalogue value).

## Final geometry (computed, `finalDims`, V2)

| | value |
| --- | --- |
| wire | SS 0.0215 × 0.028″ (0.546 × 0.711 mm), section constant |
| bend radii (centreline) | F 0.973 · T 1.223 · D 0.973 mm |
| loop height (arm axis → outer top) | 7.00 mm |
| outer / inner Ø of the top | 2.99 / 1.90 mm |
| neck gap (surface) | 0.072 mm (V1 0.528) |
| leg angles to the loop axis | 12.2° / 11.8° (V1 9.3 / 8.7) |
| first leg / distal leg (straight) | 4.104 / 4.241 mm |
| distal arm | end (15.56, 0.000), heading 0.000° |
| wire in the loop | 16.12 mm; blank 44.12 mm (V2 values recomputed in `qa/qa_geometry.json`) |

## Corrections log
| Version | Author's remark | Fix |
| --- | --- | --- |
| V2 (2026-12-18) | STEP 06: second leg inward almost to contact at the neck, symmetric elongated teardrop as in the handout; STEP 07: check the real symmetry; STEP 09: keep the base narrow, arms level; keep 7 mm / 3 mm / section / earlier bends; tool action, no spontaneous deformation; update the first and final loop | top 204° in three pushes, neck 0.07 mm; legs 12.2° / 11.8° shown; base clamped by the pliers during the distal bend (99°); hook + final check updated; V1 MP4 archived |
| V3 (2026-12-19) | after STEP 10 add a 5–7 s clinical demo: same loop in the archwire, extraction space 23–25, activation, blue vectors, time-lapse closure, close-up, existing outro; do not change the approved part | clinic 38.0–44.5 s added (6.5 s); frames 0–1139 identical to V2; QA clinic: 0 intersections, space 1.55 → 0.05 mm; V2 MP4 archived |

## Clinical application (V3)
| Item | Value / basis |
| --- | --- |
| segment | upper left 22, 23, [24 extracted], 25, 26; buccal view; x distal, y apical, z buccal (= tooth asset frame) |
| appliances | twin brackets 0.022 × 0.028″ (22, 23, 25), ligatures, single tube 0.022 × 0.028″ × 4 mm (26); no hooks, TADs, elastics, springs |
| wire / slot | 0.0215 × 0.028″ in 0.022 × 0.028″: play 0.0127 mm in height, 0 in depth — fits |
| slot line | common line y = 4.5 mm (levelling completed; demo, arch curvature ignored) |
| activation | 1.5 mm (handout handwritten note); modelled as opening the mesial and distal bends (d1 = 5.47°, d2 solved so the distal arm stays on the slot line) with the top wrap closed by d1 + d2; distal arm slides 1.5 mm through 25/26 |
| closure | reciprocal 50/50 (demo choice): 23 +0.75 mm, 25 −0.75 mm, spread 1.5 → 0, wire translated with the teeth (no sliding in the slots); final contact gap 0.05 mm |
| forces | arrows at the 23 and 25 brackets toward the space, length ∝ remaining activation, no values; counter-moment arcs (direction only) so bodily translation is not shown without a counter-moment |
| level | ILLUSTRATIVE; M/F not computed; real tipping vs translation depends on gable / alpha-beta bends not shown here |
