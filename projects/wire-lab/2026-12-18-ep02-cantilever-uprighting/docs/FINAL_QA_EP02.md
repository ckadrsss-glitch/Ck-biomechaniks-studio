# FINAL QA — WIRE LAB EP02 · CANTILEVER · MOLAR UPRIGHTING

**File:** `outputs/wire-lab/CK_WIRE_LAB_EP02_CANTILEVER_MOLAR_UPRIGHTING_FINAL.mp4` (not in git).

Every line below was checked on a real report, frame or file in this session. Nothing is marked PASS without a check.

## Technical — PASS

ffprobe output:
- Video: h264 High, 1080×1920, yuv420p, 30/1.
- Audio: aac LC.
- Duration 40.000 s; size 15 714 728 B (15.0 MiB, under 25 MB); bit rate 3.14 Mb/s.
- 1200 frames counted.

Decode check: `ffmpeg -v error -f null` gave no errors.

Loudness (ebur128):
- I = −16.4 LUFS
- true peak −1.4 dBFS
- LRA 1.5 LU

Voice: none, as the brief asks. Sound: procedural plier/wire foley plus a minimal pad, with no samples (`tools/sfx_mix.py`, 41 cues tied to visual events).

## Geometry (computed) — PASS (`qa/qa_geometry_ep02.json`, bench dt 0.05 s, clinic dt 0.1 s)

| Check | Result |
| --- | --- |
| Wire in plier jaws (283 bench frames) | 0 hits |
| Wire self-intersection | 0; worst gap 1.25 mm |
| Plier stays fixed during each bend | grip drift ≤ 0.0001 mm, turn ≤ 0.47° |
| Shown text = measured | 6 = 6 (gauge), 4 = 4 (gauge), 19 = 19, 4 = 4 |
| Template (measured on the centreline) | working end 6, step 4, arm 19, riser 3.996, hook ⌀ 2.000, working end ∥ arm 0° (`qa/geometry_check.json`) |
| Wire / slot compatibility | TMA 0.017×0.025 and SS 0.019×0.025 both fit 0.022×0.028 |
| Clinic: wire in teeth / bone / gingiva (147 frames) | 0 / 0 / 0 |
| Working end inside the 47 tube lumen | ≥ 91 samples per frame; maximum excess y −0.064 mm, z −0.038 mm (inside) |
| Hook clearance to brackets | 45: 1.38 mm min; 44: 0.62 mm min |
| Hook on the arch when loaded | gap 0.006–0.018 mm (contact, no penetration) |
| 47 roots in bone | fraction 1.000 in every frame. Fixed in this session: the crest distal of 47 was lowered by 0.4–0.7 mm. |
| 47 vs 45, dynamometer vs teeth | 0 / 0 |

## Biomechanics — PASS (`FORCE_SYSTEM_VALIDATION_EP02.md`, `qa/force_system.json`)

- One-couple system:
  - extrusive force on 47;
  - uprighting couple at the tube, M = F×d;
  - reactive intrusive force on 43–45, with ΣFy = 0.
- The couple in the tube is shown separately from the moment about the CR. The CR is labelled schematic.
- Brief §10 contradiction: corrected (passive free end apical, activation occlusal). This is documented.
- No force value on screen. The measuring principle is shown with "NO VALIDATED FORCE VALUE FOR THIS DESIGN".
- The anchor unit is not fixed (slight intrusion shown). Text says "NO GUARANTEED OUTCOME".

## Science — PASS (`SCIENTIFIC_REFERENCES_EP02.md`)

- All PMIDs and DOIs were opened in this session.
- Lectures 10-01 and 10-05 are absent and are not cited.
- No FEM claims. Levels: DESIGN / STATICS / ILLUSTRATIVE / SCHEMATIC.

## Visual — checked frame by frame

Method: a contact sheet of 1 frame per second over the whole render, plus 14 control stills in `qa/stills/` and `qa/CONTACT_SHEET.jpg`.

| Item | Status |
| --- | --- |
| Hook frame (0 s) readable without sound | OK |
| Tool names and working parts before first use | OK (Nance steps, Bird Beak card, ruler card) |
| One stable orthographic view; side view only for the hook | OK |
| Silver wire throughout; graphite-blue background; white text; blue forces and dimensions; amber moment; gold CR | OK |
| Force labels | Only the three from the brief |
| Brand line at the top; outro from `drawOutro` unchanged + WIRE LAB line | OK |

Fixed after review in this session:
- side-view zoom (the plier filled the frame);
- caption backdrops at 2–5 s and in the side view (text over the plier);
- "UPRIGHTING MOMENT" moved off the 47 roots;
- "ROUND BEAK INSIDE THE HOOK" moved from under the tool card.

## Not checked / limitations

- Lectures 10-01 and 10-05: not available.
- Plier models are schematic.
- Dimensions are demo values fitted to the Z-Anatomy teeth.
- Movement is a rigid-pose time-lapse, not a simulation of bone remodelling.
- Preflight of the legacy core (`preflight.py`) expects the legacy `films/` structure. It was not run for this studio project, the same as for EP01.
