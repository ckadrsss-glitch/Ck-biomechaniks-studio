# EP04 Helical bulbous loop: final QA (2026-12-19)

Every value below was measured on the real file or on the scene: `docs/qa/qa_geometry.json` (tools/qa.cjs, dt 0.04 s) and ffprobe / ffmpeg on the MP4.

## Export: `outputs/wire-lab/CK_WIRE_LAB_EP04_HELICAL_BULBOUS_LOOP_FINAL.mp4` (not in git)
- ffprobe:
  - video h264 1080×1920, 30/1, 1395 frames;
  - audio aac;
  - duration 46.500 s; size 18 652 195 B (≤ 25 MB).
- A full decode (`ffmpeg -v error -f null`) gave no errors.
- Loudness (ebur128, measured on the MP4): I −16.5 LUFS; true peak −5.5 dBFS.
- No voice. Sounds: plier and wire cues (50) and a light bed, with an accent at closure.

## Geometry (bench, 0–38 s)
- [x] Wire in a beak:
  - **0 hits** in 495 frames with pliers;
  - run 1 had 113 hits and run 2 had 62; see HELIX_SEQUENCE_VALIDATION.md.
- [x] Turns:
  - no crossing; worst turn-to-turn clearance 0.050 mm over the whole fabrication;
  - final shape 0.050 mm.
- [x] Length: 3D length 53.22 / 53.22 mm (min / max), blank 53.222 mm. No length or section change.
- [x] Grips at contact: wire to beak axis = beak radius + a in 3D, gap 0.000 at every grip:
  - F 90° and F 120° (.045);
  - T at the mark and T at G (.075);
  - D (.045).
- [x] States per step: F 90 → 120; T 280° → 566° (1.57 turns); D 86°.
- [x] Distal end after step 09: (15.25, 0.00, 0.00), heading 0°, pitch 0°.
- [x] Final dimensions:
  - height 7.00 mm;
  - outer Ø 3.18 mm (3.0–3.5);
  - 1.57 turns;
  - neck 0.10 mm;
  - legs 14.1° / 11.8°;
  - arms on one line and in one plane.

## Clinic (38.0–44.5 s, 66 frames)
- [x] Wire against teeth 0, against appliances 0, against gingiva and bone 0.
- [x] Teeth overlap 0 (22-23, 23-25, 25-26 at 38.0 / 40.85 / 43.15 / 44.5 s).
- [x] Loop margin to the tissue ≥ 0.726 mm. Arms in the slots (y max 0).
- [x] Slot play: height 0.0508 mm, depth 0.0762 mm (0.020 × 0.025″ in 0.022 × 0.028″).
- [x] Space 23–25: 1.05 → 0.05 mm, shown as a labelled time-lapse.
- [x] Force arrows and counter-moment arcs show direction only. No magnitudes and no activation number on screen.

## Visual (contact sheet `docs/qa/contact_sheet.jpg`, taken from the MP4)
- [x] Hook: the loop is below the titles and the orbit shows the 1.5 turns in 3D.
- [x] Steps 01–10 match the handout items 2–11. Step indicator and target thumbnails are shown.
- [x] Final check:
  - HEIGHT — 7.0 mm; OUTER Ø — 3.2 mm (3.0–3.5); HELIX — 1.5 TURNS;
  - angled view; top view.
- [x] Brand line at the top. The outro logo is unchanged (drawOutro).
- [ ] Known and accepted:
  - at about 21–23 s the long free leg crosses the brand line for about 1 s;
  - in the clinic zoom the canine root covers part of the subtitle, as in the approved EP04 V3 clinic camera.

## Project checks
- [x] `check_protected.py`: PASS (no protected path changed).
- [x] `tests/run_tests.py`: 16 PASS · 0 FAIL · 0 BLOCKED.
