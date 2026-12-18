# FINAL QA — WIRE LAB EP02 · CANTILEVER · MOLAR UPRIGHTING (major correction, 2026-12-18)

**File:** `outputs/wire-lab/CK_WIRE_LAB_EP02_CANTILEVER_MOLAR_UPRIGHTING_FINAL.mp4` (not in git; overwrites the previous export, no intermediate versions).

Every line below was checked on a real report, frame or file in this session. Nothing is marked PASS without a check.

## Technical — PASS

- ffprobe: h264 High, 1080×1920, yuv420p, 30/1; aac LC 161 kb/s.
- Duration 40.000 s, 1200 frames; size 16 296 713 B (15.5 MiB, under 25 MB).
- Decode check `ffmpeg -v error -f null`: no errors.
- Loudness (ebur128): I = −16.1 LUFS, true peak −1.5 dBFS, LRA 1.5 LU.
- Voice: none (brief). Sound: procedural plier/wire foley + minimal pad (`tools/sfx_mix.py`, 41 cues on visual events, `tools/cues.mjs`).

## Design matches the selected attachment point — PASS (`qa/qa_geometry_ep02.json → case, template`)

| Check | Result |
| --- | --- |
| Selected point | 43–44 gap middle (gap 3.65 mm) |
| Passive hook x − point | −0.0005 mm |
| Straight part / in tube / exit → bend | 30.674 / 5 / 25.674 mm (screen: 30.7 / 5 / 25.7) |
| Δ tube axis → arch at the point | 10.48 mm (screen 10.5) |
| Passive free end apical to the arch | 5.46 mm (screen 5.5) |
| Measured on the centreline (`qa/geometry_check.json`) | straight 30.674, riser 3.997, hook ⌀ 2.000, straightness 0.17°, riser ⟂ 90.0° — all PASS |
| Ruler values shown = model | 30.7 = 30.674, 4 = 4.000 |

## Geometry (computed) — PASS (bench dt 0.05 s, clinic dt 0.1 s)

| Check | Result |
| --- | --- |
| Wire in Tweed / Bird Beak / cutter jaws (107 bench frames) | 0 hits (the cutter first hit the riser: fixed, beaks now approach from the tail side, tips 0.5 mm past the wire) |
| Wire self-intersection | 0; worst gap 1.25 mm |
| Held part fixed during bends | drift ≤ 0.0001 mm; grip turn ≤ 0.61° |
| Clinic: wire in teeth+appliances / bone / gingiva (270 frames, 0–11 s and 22–38 s) | 0 / 0 / 0 |
| Working end in the 47 tube lumen (143 frames) | ≥ 90 samples per frame; max excess y −0.064 mm, z −0.038 mm (inside) |
| Hook inside the 43–44 gap (86 frames with contact) | clearance to 44 bracket ≥ 0.96 mm, to 43 bracket ≥ 1.51 mm; offset from the point −0.65…+0.10 mm (slides distally while 47 uprights) |
| Hook on the arch | gap 0.002–0.017 mm (contact, no penetration) |
| 47 roots in bone | fraction 1.000 in every frame |
| 47 vs 45 | 0 |
| Weingart vs teeth/appliances / gingiva / bone (17 frames) | 0 / 0 / 0 |
| Dynamometer vs teeth/bone (23 frames) | 0 |

## Biomechanics — PASS (`FORCE_SYSTEM_VALIDATION_EP02.md`, `qa/force_system.json`)

- One-couple system: extrusive force on 47; uprighting couple at the tube, M = F × d; reactive intrusive force on 43–45; ΣFy = 0.
- Directions in the jaw: extrusive = occlusal (up on screen, lower jaw), reactive intrusive = apical on the anchor unit; couple = distal crown tip.
- d = 27.7 mm (perpendicular, at contact) ≠ wire length 30.7 mm; stated on screen.
- Activation: free end apical in the passive state, one smooth occlusal lift onto the arch; passive position shown dashed.
- No force value on screen; dynamometer principle only. Tamer 2020 Fig. 4 numbers not shown (not verified).
- Uprighting ends at 12.5° where F/F0 ≈ 0.04 (deactivation), text "REACTIVATE". Corrected in this session (earlier: continued with zero force).
- Extrusion of 47 and slight anchor intrusion are shown, not hidden.

## Science — PASS with stated gaps (`SCIENTIFIC_REFERENCES_EP02.md`)

- All PMIDs and DOIs listed were opened in this session.
- Lectures 10-01 and 10-05 (p. 7): **not present** in the session or the project; not cited, design not taken from them.
- Tamer 2020: record and abstract opened; full text and Fig. 4 not reachable; numbers not used.
- Levels: DESIGN (this case) / STATICS / ILLUSTRATIVE / SCHEMATIC (CR, plier models). No FEM.

## Visual — checked on control stills (`qa/stills/`, 16 frames from the final render, `qa/CONTACT_SHEET.jpg`)

| Item | Status |
| --- | --- |
| First frame readable without sound (CLINICAL CASE + case labels) | OK |
| Labels not on the teeth (callouts and numbered legend in free space) | OK after fixes in this session |
| Nance absent (models, animation, text) | OK (grep: no "Nance" in `src/`, `tools/`) |
| Tool shown before/at its use; each tool does a real step | ruler, Tweed, Bird Beak 139, cutter, Weingart, dynamometer |
| Colours: silver wire, graphite-blue background, white text, blue dimensions/forces, orange reaction, amber moments, gold CR | OK |
| Brand line on top; outro `drawOutro` unchanged + WIRE LAB line | OK |

Fixed after review in this session: clinic camera too tight (43 cut), case/selection labels over crowns, measurement labels
over teeth (→ numbered legend), tool cards over titles (→ strip under the title in the clinic), Weingart handle across the
title, "REACTIVE INTRUSIVE FORCE" overlapping "EXTRUSIVE FORCE", passive tags off the frame, side view too tight.

## Not checked / limitations

- Plier models are schematic generic forms (catalogues not reachable).
- All dimensions are THIS demo case (Z-Anatomy teeth, schematic 20° tilt). Not universal.
- Movement is a rigid-pose time-lapse, not bone remodelling. CR schematic.
- Legacy `preflight.py` expects the legacy `films/` structure; not run for this studio project (same as EP01).
