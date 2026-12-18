# EP03 · Omega loop — handout sequence → 3D model

Source: the author's handout photo «Wire bending — Omega loop exercise», items 1–11 (not reproduced in the video for copyright; the video shows redrawn pictograms of the same steps).
Wire: SS 0.0215 × 0.025″ (item 1). Instrument: Tweed loop forming plier (item 2). Pencil and millimetre ruler for the mark.

## Step mapping (film ↔ handout)

| Film | Handout | Handout text | Model (bend · increment) | Station |
| --- | --- | --- | --- | --- |
| 01 MARKING | 2 | rectangular wire, Tweed loop forming plier | pencil mark at x = 0 (mesial arm 18 mm) | — |
| 02 INITIAL BEND | 3 | bend up the distal leg by 20° | N −20° | neck, round beak at the mark |
| 03 FORM THE CANT | 4 | form the cant by slanting toward the center (break of the plier 1–1.5 mm from the beak end) | N −10° (total 30°), wire seated 1.25 mm from the beak end | same grip, regripped deeper |
| 04 90° BEND | 5 | bend up the distal leg by 90° | G1 +90° | crown, round beak inside the loop |
| 05 REPOSITION | 6 | plier at the top of the loop, more backward | G2, no wire change | moved one quarter-arc |
| 06 INCREASE THE CANT | 7 | increase the slant (two legs = 135°) | G2 +45° → 135° between the gripped segment and the leg | same |
| 07 CONTINUE THE LOOP | 8 | repeatedly bend up the distal leg by 90° | G2 +45° (total 90°) | same |
| 08 FINAL REPOSITIONING | 9 | hold the plier more backward | back to N, no wire change | neck |
| 09 COMPLETE THE OMEGA | 10 | until the wire is horizontal: mesial 60°, distal 90° | N −60° (mesial side total 90°); D −90° | neck, then distal neck |
| 10 FINAL CHECK | 11 | usually a more powerful cant toward the center | arms collinear and horizontal (checked) | — |

## Angle bookkeeping (computed, `tools/qa.cjs` → `docs/qa/qa_geometry.json`)

N −20 −10 −60 = −90 · G1 +90 · G2 +45 +45 = +90 · D −90 · **sum 0°** → distal arm heading 180°, distal arm y = 0.000 mm: both arms on one straight line.

## Interpretation notes (for the author)

1. «mesial: 60°, distal: 90°» (item 10) is read as **the two last bends that bring the wire back to horizontal**: 60° more at the mesial neck (completing 20 + 10 + 60 = 90°) and 90° at the distal neck. It is not added as two further independent bends. If the original diagram means something else, only `src/timeline.js` OPS needs to change.
2. «135°» (item 7) is read as the angle between the two legs either side of the grip after the first 45° of the crown bend.
3. **Narrowing at the base.** With the handout angles taken literally, the two vertical legs come out parallel (U-shaped omega, inner Ø = round beak). A visible narrowing at the neck needs a stronger cant than 30° — item 11 says this is "usual". The film follows the literal angles and shows a compact omega without extra narrowing; this contradicts the brief's «сужение у основания» and is left for the author to decide (option: cant 40–45° at steps 3/4, then the neck closes to a true omega).
4. Plier geometry (round beak Ø 1.4 mm at the wire level, taper 0.08 mm/mm) is a schematic demo, not a manufacturer drawing. All loop dimensions on screen are labelled DEMO SIZE.

## Fabrication rules — how they are checked

| Rule | Check | Result |
| --- | --- | --- |
| One continuous wire, length unchanged | single centreline, arc-length integration, L = 44.11 mm in every frame | PASS (by construction) |
| Every bend happens at the tool | each bend wraps the wire around the round beak: wire-to-beak-axis distance = R, surface gap 0 at every grip | PASS (7/7 grips, gap 0.000 mm) |
| Wire never passes through the jaws | wire-vs-beak samples every 0.04 s, 526 bench frames | PASS (0 hits) |
| No self-intersection | min. wire-to-wire clearance | PASS (worst 1.40 mm) |
| Shape kept during regrips / repositioning | bend angles constant through steps 05 and 08 | PASS (states table) |
| Arms horizontal at the end | distal arm y and heading | PASS (y 0.000, 180°) |

## Author corrections (2026-12-18)

**V2 — STEP 08, Ω instead of an inverted U.** "Increase the bend… rounder top, pronounced narrowing at the base". Contour screenshot was not received; geometry chosen by us:
- STEP 08 (handout 9, "plier more backward"): back at the mark, **MESIAL 60° + 20°** (neck total 110°: the mesial leg leans outward → narrowing), then the plier moves further back on the crown and wraps **+20°** (round top, 200° around the round beak).
- Order matters (QA): rounding the top first, with the neck still at 30°, swept the long distal arm through the mesial arm (self-intersection) — so the mesial neck is bent first.

**V3 — STEP 09, distal side.** "No extra 20° on the distal side, a plain 90° bend; the distal leg without tilt; both arms on one level; label DISTAL 90°".
- Crown wrap at step 08 = +20° exactly brings the distal leg VERTICAL (heading 270°); without it the leg would lean, and removing the lean later would need an extra kink. The round top and the mesial narrowing of V2 are kept.
- DISTAL **90°** plain; the distal leg length (1.29 mm) is solved so the distal arm lands on y = 0.
- Sum: −(20 + 10 + 80) + (90 + 90 + 20) − 90 = 0 → arms collinear (QA: distal arm y 0.000 mm, heading 180°).
- Final (demo): outer width 4.09 mm, height 3.51 mm, inner Ø 1.4 mm (round beak), narrowest neck gap 1.06 mm, blank length unchanged 44.11 mm.

QA after V3: 0 wire-in-beak hits (526 frames), all grips on the beak (gap 0), wire self-clearance ≥ 1.06 mm, clinic penetrations 0.
Plier: concave-beak tip half-thickness 0.25 mm (was 0.6) so the jaw fits inside the narrow neck; at a neck wrapped > 90° the concave beak opens, and after the distal bend the plier slides off along the beak axis before opening.
