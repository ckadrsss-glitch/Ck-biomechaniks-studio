# EP05 Second cantilever: QA of the draft (2026-12-22)

## V2: vertical slot between 44 and 45 (author's correction, see CORRECTIONS_EP05.md)
Export: `outputs/wire-lab/CK_WIRE_LAB_EP05_SECOND_CANTILEVER_V2_DRAFT.mp4` (not in git).
- [x] ffprobe: h264 1080×1920, 30/1, 1572 frames; aac.
- [x] Duration 52.400 s; size 20 633 295 B.
- [x] Full decode: no errors.
- [x] Loudness: I −16.5 LUFS; true peak −4.0 dBFS.
- [x] Geometry (qa_geometry.json, V2):
  - beak hits 0; cutter only at the cut (3 frames);
  - length constant: 31.661 → 28.661 mm;
  - clinic penetrations 0; rectangle overlaps with cantilever 1: 0;
  - engaged gaps, mm: tube 0.088, bone 0.398, cantilever 1 0.008, bracket 45 2.958, 47 crown 1.088;
  - Weingart vs anatomy 0.
- [x] Slot → hook point 21.02 mm, on screen "21.0 mm". Spur 4.69 mm. Offset lingual 0.64 mm.
- [x] Recovery direction [0, −1, 0]: apical force on 47.
- [x] Anchor couple: L2 = 20.91 mm (V1 15.35).

The sections below are the V1 record (slot at the distal end of the anchor wire, commit e13d154).

Every value was measured on the scene (`docs/qa/qa_geometry.json`, tools/qa.cjs, dt 0.08 s) or on the MP4 (ffprobe / ffmpeg). The final render waits for the author's confirmation.

## Export: `outputs/wire-lab/CK_WIRE_LAB_EP05_SECOND_CANTILEVER_DRAFT.mp4` (not in git)
- [x] Video: h264 1080×1920, 30/1, 1572 frames.
- [x] Audio: aac.
- [x] Duration 52.400 s; size 20 628 004 B (≤ 25 MB).
- [x] A full decode (`ffmpeg -v error -f null`) gave no errors.
- [x] Loudness: I −16.5 LUFS; true peak −4.0 dBFS.
- [x] No voice. 62 foley cues sit on timeline events (grip, bend, cut, slot, engagement, recovery, outro) over a light bed.

## Matches the original design
- [x] Teeth, anchor segment, tube, cantilever 1, vertical slot and the bend sequence of cantilever 2 come from MHA @ 8d22a90. Before the hook, the shape matches program3 with a deviation of 0.000 mm.
- [x] Corrections are named in SECOND_CANTILEVER_GEOMETRY.md §2:
  - activation direction;
  - hook radius 0.55 → 0.75;
  - engagement point 0.12 mm more distal.
- [x] Not added: mini-screws, extra arches, loops.

## Bends, pliers, wire continuity (bench, 268 frames)
- [x] Plier beaks vs wire: **0 hits**. Cutter blades in the wire only at |t − cut| ≤ 0.15 s (3 frames: the cut itself).
- [x] Grip gaps at contact ≤ 0.002 mm (B1, B3, B4, B5, B6). B2 is a thumb contour against the beak that still holds B1.
- [x] Developed length is constant: blank 26.18 / 26.18 mm, cut wire 23.18 / 23.18 mm (min / max; design 23.205). No stretching.

## Clinic (31.2–43.8 s)
- [x] Wire 2 vs teeth, bone, brackets, tube, anchor wire, cantilever 1, slot and spur: **0 penetrations** (ray-parity test on every frame).
- [x] Wire 2 vs cantilever 1: **0 overlaps**, both ways (exact rectangle-sweep test, 34.85–43.8 s).
- [x] Weingart vs teeth, bone, cantilever 1, tube: 0.
- [x] Engaged clearances (minimum):
  - cantilever 1 0.010 mm (seated);
  - tube 0.085;
  - bone (gingiva stand-in) 0.397;
  - 47 crown 1.087;
  - slot 0.038.
- [x] Carried clearances: cantilever 1 0.567, bone 1.905, tube 1.088.
- [x] Hook point: curl centre 0.04 mm above the cantilever-1 axis. Inner opening 0.865 mm, larger than the oblique section of cantilever 1 (~0.80).

## Biomechanics
- [x] Recovery direction world [0, −1, 0]: **apical (intrusive)** force of cantilever 2 on 47.
- [x] Cantilever 1: extrusive force + uprighting moment. Cantilever 2: intrusive force.
- [x] Anchor: −F1, +F2 and the couple of cantilever 2 (F2·L2).
- [x] Vertical balance of the whole appliance = 0.
- [x] F2 is drawn as 0.8·F1 with "NET VERTICAL ON 47 = F1 − F2 · ZERO ONLY IF F2 = F1". No full compensation and no magnitudes are shown.

## Visual (contact sheet `docs/qa/contact_sheet.jpg`, from the MP4)
- [x] STEP 01–07 chips and step strip; English labels.
- [x] Side, frontal (from distal) and occlusal views in STEP 07.
- [x] Brand line at the top. The outro logo is unchanged (drawOutro + "WIRE LAB").

## Open questions (for the author)
- [ ] The final render needs the author's confirmation.
- [ ] δ = 3.6 mm and F2/F1 = 0.8 are illustrative values.
- [ ] Figure captions are summary-based (see SCIENTIFIC_REFERENCES_EP05.md).
