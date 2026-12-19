# EP04 — final QA (checked on real output, 2026-12-18)

## Geometry (`tools/qa.cjs 0.04` → `qa/qa_geometry.json`)
- Wire inside a plier beak: **0 hits** in 489 frames with the plier visible (5.0–32.0 s, step 0.04 s).
- Self-clearance of the wire (points > 3.2 mm apart along the wire): worst **0.525 mm** (t = 29.36 s, at the neck): no contact, no crossing.
- Grips (wire centreline to beak axis = bend radius): F 0.973 / 0.973 · T 1.223 / 1.223 (×4) · D 0.973 / 0.973 mm; beak surface gap 0.000 (−0.001 rounding).
- Step-end states: 01 straight · 02 F 90 · 03 F 105 · 04 F 105 · 05 T −180 · 06 T −198 · 07–08 unchanged, free leg heading −93° · 09 D 93, distal end y = 0.00, heading 0°.
- Wire length constant (44.12 mm, arc-length integration); section constant 0.546 × 0.711 mm.
- Final: height 7.00 mm, outer Ø 2.99 mm, inner Ø 1.90 mm, neck 0.53 mm, arms on one line.

## Visual (contact sheet `qa/contact_sheet.jpg`, review of every 20th frame of the full render + re-render 860–904)
- Fixed: chip text crossed by the free wire end (dark plate behind the chip); HEIGHT label cut at the frame edge; OUTER Ø label too close to the step strip; FREE LEG DOWN hidden by the plate; plates of STEP 08 and STEP 09 overlapping at 29.3 s (frames 860–904 re-rendered).
- Known: during the 0.85 s camera turn to the edge-on view (35.5–36.35 s) the steel looks darker (reflection at the oblique angle).

## Technical (ffprobe / ffmpeg on `CK_WIRE_LAB_EP04_CLOSING_LOOP_FINAL.mp4`)
- h264 1080×1920, 30 fps, 1200 frames, 40.000 s; AAC 48 kHz; 16 062 725 B (≤ 25 MB); full decode without errors.
- Loudness −16.5 LUFS, true peak −4.5 dBFS (first encode had +1.6 dBFS → audio re-limited and remuxed, video untouched).

## Not shown on purpose
Activation (handwritten «активация 1.5 mm»), forces, clinic, the handout photo.

## V2 (author's correction: neck almost closed, symmetric teardrop) — 2026-12-18
- Changed: top wrap 198 → 204° (pushes −9/−8/−7 with the push contact on the outer face), STEP 07 measured leg angles
  12° / 12° on screen, D grip clamps both legs at the base (concave jaw on the outer face of the first leg, opening
  3.62°), distal bend 99°, hook and final-check loop updated. Re-rendered frames 0–60 and 600–1140 only; audio unchanged.
- Geometry (`qa.cjs 0.04`): 0 wire-in-beak hits / 489 frames; self-clearance worst 0.041 mm (t = 23.84 s, free leg
  over the first bend before step 09) — no contact, no crossing; grips F/T/D on radius (gap 0.000 / −0.001).
- Final: height 7.00 mm, outer Ø 2.99 mm, neck 0.072 mm, legs 12.2° / 11.8°, distal end y = 0.000, heading 0°.
- MP4: 1080×1920, 30 fps, 1200 frames, 40.000 s, 16 005 270 B, decodes clean; −16.5 LUFS, true peak −4.5 dBFS.
- V1 kept: `outputs/wire-lab/archive/CK_WIRE_LAB_EP04_CLOSING_LOOP_V1.mp4`.

## V3 (author's brief: CLINICAL APPLICATION after STEP 10) — 2026-12-19
- Approved part untouched: frames 0–1139 (0–38.0 s) not re-rendered; new-code stills at 37.80 s and 37.967 s compared
  with frames 01134 / 01139 of the render: max pixel difference **0** (identical).
- Added 38.0–44.5 s: upper left segment 22, 23, [24 extracted], 25, 26 (Z-Anatomy teeth from ck-assets), twin brackets
  0.022 × 0.028″ on 22/23/25 with ligatures, tube 0.022 × 0.028″ on 26; the same fabricated loop (same `closing.js`
  geometry) as part of the archwire, loop in the space between 23 and 25, pointing gingivally.
- Sequence: transition (38.0–39.35) → activation 1.5 mm, distal arm slides through 25/26, arms spread, teeth still
  (39.45–40.35) → blue force arrows toward the space + counter-moment arcs (direction only) → closure time-lapse
  (40.85–43.15): 23 and 25 approach 0.75 mm each, loop deactivates, wire moves with the teeth (no sliding in the slots)
  → close-up on the closed space (43.1–44.1) → existing outro (44.5, unchanged).
- Geometry (`qa.cjs 0.04` → `qa/qa_geometry.json` → `clinic`, 66 frames 38.0–44.5 s): wire inside teeth **0**, inside
  brackets / tube / ligatures **0**, inside gingiva / bone **0**; teeth vertices inside neighbours **0** for 22-23, 23-25,
  25-26 at 38.0 / 40.85 / 43.15 / 44.5 s; loop to bracket edges ≥ **0.551 mm**; arms level (y deviation 0.000 mm);
  space 23–25 **1.55 → 0.05 mm**; activation table error 0.000 mm (mesial bend opened 5.47°); slot play: height
  0.0127 mm, depth 0.
- Not invented: no force or moment values on screen; activation 1.5 mm from the handout note; arrow length scales with the
  remaining activation only.
- MP4: h264 1080×1920, 30 fps, 1395 frames, 46.500 s; AAC 48 kHz; 18 674 094 B (≤ 25 MB); full decode without errors;
  −16.5 LUFS, true peak −4.0 dBFS. Sounds added: whoosh 38.0, slot click, metallic tension + cinch at activation, soft
  sweep at closure, shimmer on the closed space; bed and earlier cues unchanged. No voice.
- Contact sheet of the clinic from the MP4: `qa/contact_sheet_clinic.jpg`.
- V2 kept: `outputs/wire-lab/archive/CK_WIRE_LAB_EP04_CLOSING_LOOP_V2.mp4`.
