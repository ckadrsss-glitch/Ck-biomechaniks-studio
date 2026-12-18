# FINAL QA — WIRE LAB EP02 · CANTILEVER · MOLAR UPRIGHTING (major correction + STOP BEND, 2026-12-18)

**File:** `outputs/wire-lab/CK_WIRE_LAB_EP02_CANTILEVER_MOLAR_UPRIGHTING_FINAL.mp4` (not in git; overwrites the previous export, no intermediate versions).

Every line below was checked on a real report, frame or file in this session. Nothing is marked PASS without a check.

## Technical — PASS

- ffprobe: h264 High, 1080×1920, yuv420p, 30/1; aac LC 160 kb/s.
- Duration 40.000 s, 1200 frames; size 16 138 772 B (15.4 MiB, under 25 MB).
- Decode check `ffmpeg -v error -f null`: no errors.
- Loudness (ebur128): I = −16.0 LUFS, true peak −1.7 dBFS, LRA 1.8 LU. (First encode of this version: TP −0.3 dBFS → fixed with loudnorm TP −2.5 before AAC.)
- Voice: none (brief). Sound: procedural foley + minimal pad (`tools/sfx_mix.py`, 51 cues on visual events, `tools/cues.mjs`).

## Design matches the selected attachment point — PASS (`qa/qa_geometry_ep02.json → case, template`)

| Check | Result |
| --- | --- |
| Selected point | 43–44 gap middle (gap 3.65 mm) |
| Passive hook x − point | −0.0001 mm |
| Passive free end apical to the arch | 5.50 mm (target 5.5, unchanged from the previous design) |
| Stop bend from the mesial tube edge | 0.2 mm (45° apical, drop 2.6 mm) |
| Arm | 22.818 mm, descent 2.33° (no return to the tube level) |
| Measured on the centreline (`qa/geometry_check.json`) | all 8 items PASS (see `CANTILEVER_GEOMETRY.md` §5) |
| Ruler values shown = model | 5.2, 2.6, 22.8, 7 mm |

## Geometry (computed) — PASS (bench dt 0.05 s, clinic dt 0.1 s)

| Check | Result |
| --- | --- |
| Wire in Tweed / Bird Beak / cutter jaws (135 bench frames) | 0 hits (first try with a 1.2 mm stop drop: Tweed beak hit the stop bend → drop 2.6 mm) |
| Wire self-intersection | 0; worst gap 1.25 mm |
| Held part fixed during bends | drift ≤ 0.0001 mm; grip turn ≤ 0.72° |
| Clinic: wire in teeth+appliances / bone / gingiva (270 frames) | 0 / 0 / 0 |
| Working end in the 47 tube lumen (143 frames) | ≥ 82 samples per frame; max excess y -0.064 mm, z -0.038 mm (inside) |
| Hook inside the 43–44 gap (86 frames with contact) | clearance to 44 bracket ≥ 0.60 mm, to 43 ≥ 1.61 mm; offset from the point -1.01…0.00 mm |
| Hook on the arch | gap 0.009–4.504 mm (contact, no penetration; first try −0.014 mm while the hook tilts during uprighting → contact offset +0.036 mm) |
| 47 roots in bone | fraction 1.000 in every frame |
| 47 vs 45 | 0 |
| Weingart vs teeth/appliances / gingiva / bone (17 frames) | 0 / 0 / 0 |
| Dynamometer vs teeth/bone (23 frames) | 0 |

## Biomechanics — PASS (`FORCE_SYSTEM_VALIDATION_EP02.md`, `qa/force_system.json`)

- One-couple system: extrusive force on 47; uprighting couple at the tube, M = F × d; reactive intrusive force on 43–45; ΣFy = 0.
- Directions in the jaw: extrusive = occlusal (up on screen, lower jaw), reactive intrusive = apical on the anchor unit; couple = distal crown tip.
- One-couple re-checked for the stop-bend geometry: same signs; d = 27.2 mm (perpendicular, at contact) ≠ arm length 22.8 mm; stated on screen.
- Activation: free end apical in the passive state, one smooth occlusal lift onto the arch; passive position shown dashed.
- No force value on screen; dynamometer principle only. Tamer 2020 Fig. 4 numbers not shown (not verified).
- Uprighting ends at 12.5° where F/F0 ≈ 0.04 (deactivation), text "REACTIVATE". Corrected in this session (earlier: continued with zero force).
- Extrusion of 47 and slight anchor intrusion are shown, not hidden.

## Science — PASS with stated gaps (`SCIENTIFIC_REFERENCES_EP02.md`)

- All PMIDs and DOIs listed were opened in this session.
- Lectures 10-01 and 10-05 (p. 7): **not present** in the session or the project; not cited, design not taken from them.
- Tamer 2020: record and abstract opened; full text and Fig. 4 not reachable; numbers not used.
- Levels: DESIGN (this case) / STATICS / ILLUSTRATIVE / SCHEMATIC (CR, plier models). No FEM.

## Visual — checked on control stills (`qa/stills/`, 18 frames from the final render, `qa/CONTACT_SHEET.jpg`, `qa/ACTIVATION_FRAMES.jpg`, `qa/HOOK_CLOSEUP.jpg`)

| Item | Status |
| --- | --- |
| First frame readable without sound (CLINICAL CASE + case labels) | OK |
| Labels not on the teeth (callouts and numbered legend in free space) | OK after fixes in this session |
| Nance absent (models, animation, text) | OK (grep: no "Nance" in `src/`, `tools/`) |
| Tool shown before/at its use; each tool does a real step | ruler, Tweed (3 bends), Bird Beak 139, cutter, Weingart, dynamometer |
| Bends shown in order from the working end to the hook | stop bend → arm angle → riser → hook → cut |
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
