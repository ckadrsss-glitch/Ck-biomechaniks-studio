# EP03 · Final QA (checked on the real files) — V3, after the author corrections of 2026-12-18

V1 MP4 kept locally: outputs/wire-lab/archive/CK_WIRE_LAB_EP03_OMEGA_LOOP_V1.mp4 (not in git).

## Export — `outputs/wire-lab/CK_WIRE_LAB_EP03_OMEGA_LOOP_FINAL.mp4` (not in git)

ffprobe: h264 1080×1920, 30/1 fps, 1200 frames, AAC, duration 40.000 s, size 15 824 061 B (15.1 MiB ≤ 25 MB). Full decode: no errors.
Loudness (ebur128): I −16.4 LUFS, true peak −2.5 dBFS (first encode −0.5 dBFS → audio re-normalised TP −3.5 + limiter, remuxed). No voice (brief); foley cues 41, every one on a visual event (`tools/cues.mjs`).

## Geometry — `docs/qa/qa_geometry.json` (`node tools/qa.cjs 0.04`)

- Wire vs plier beaks, 526 bench frames every 0.04 s: **0 penetrations** (first run had 2 at t 21.6 / 25.0 — fixed by opening the round beak at the neck stations and PHI_OPEN 9°).
- Every grip: wire-to-round-beak-axis = R 0.973 mm, surface gap 0.000 mm (8/8, incl. step 08 N and G3, step 09 D).
- Wire self-clearance: worst 1.06 mm (no self-contact; intermediate try 'round top before the neck' gave −0.52 mm → order changed).
- States per step match OMEGA_SEQUENCE_VALIDATION.md; final distal arm y 0.000 mm, heading 180° (arms collinear); distal leg vertical (heading 270° after step 08), DISTAL plain 90°.
- Clinic: teeth / appliances / gingiva / bone penetrations 0; loop clear of the teeth; loop to tube 0.15 mm (outer), loop to 45 bracket 1.53 mm.

## Visual — stills `docs/qa/contact_final.jpg` (taken from the MP4)

- Hook readable without sound; brand line at the top; outro logo unchanged (drawOutro) + "WIRE LAB".
- Each step chip 01–10 with the matching redrawn handout pictogram; dimension (20°, 1–1.5 mm, 90°, 135°, 90°, MESIAL 60°, DISTAL 90°) shown before/with its bend.
- Texts over the plier have a dark backing plate (fixed after the stills review); final-check dimensions inside the frame (fixed).
- Clinic: passive stop, no force or moment labels; arrow = direction of possible archwire sliding (illustrative).

## Open for the author

1. Step 08/09 angles (MESIAL 60° + 20°, crown +20°, DISTAL 90°) were chosen by us: the contour screenshot for step 08 did not arrive.
2. Reading of handout item 10 «mesial 60°, distal 90°» (see OMEGA_SEQUENCE_VALIDATION.md).
