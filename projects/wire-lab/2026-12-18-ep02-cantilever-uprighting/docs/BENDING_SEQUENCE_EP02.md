# BENDING SEQUENCE — EP02 (MEASURE · BEND · FIT · ACTIVATE)

Author's major correction (2026-12-18): no universal template, no Nance, no arbitrary 90° steps. The cantilever is measured
on the case and bent with only the functional bends. Timings: `src/timeline.js`.

| Film time | Scene | What is shown | Tool |
| --- | --- | --- | --- |
| 0–3 s | CLINICAL CASE | 46 missing, 47 tipped mesially (axis), tube 47, SS 0.019 × 0.025″ on 43–45 | — |
| 3–7 s | SELECT ATTACHMENT POINT | candidates 43–44 and 44–45; 43–44 chosen: longer d → same moment with less force; gap 3.7 mm leaves room for the hook | — |
| 7–11 s | MEASURE INDIVIDUALLY | ① in tube 5 mm ② tube exit → bend 25.7 mm along the tube axis ③ Δ tube axis → arch 10.5 mm ④ hook ⌀ 2 mm; "WIRE LENGTH ≠ FORCE ARM d · DEMO VALUES, NOT UNIVERSAL" | millimetre ruler |
| 11–12.8 s | STEP 01 TRANSFER | marks on the straight TMA blank: in tube 5.0, to riser bend 30.7, riser top 35.3 mm | ruler |
| 12.9–15.6 s | STEP 02 RISER BEND | 90° occlusal at 30.7 mm; beak edge = bend point | Tweed arch bending pliers |
| 15.7–19.4 s | STEP 03 HOOK | 4 mm riser, 180° lingual curl around the round beak (side view) | Bird Beak 139 |
| 19.5–20.6 s | STEP 04 CUT | excess (6 mm) cut behind the hook, off-cut falls | hard-wire cutter (rectangular TMA) |
| 20.7–22 s | CANTILEVER READY | straight 30.7 mm, riser 4 mm, hook ⌀ 2 mm; "THIS CASE ONLY · REMEASURE EVERY PATIENT" | — |
| 22–25 s | CHECK THE FIT | finished cantilever over the case: hook over the selected point ✓, free end 5.5 mm apical to the arch ✓ | — |
| 25–29 s | INSERTION | working end into the 47 tube; passive position, free end apical | Weingart pliers |
| 29–33 s | ACTIVATION & FORCE CONTROL | free end lifted occlusally in one smooth movement, hooked onto the arch between 43 and 44; dynamometer principle, no reading | orthodontic dynamometer |
| 33–38 s | MOLAR UPRIGHTING | uprighting moment, extrusive force, reactive intrusive force; time-lapse, force decays | — |

Rules applied:
- Only functional bends: one in-plane 90° riser bend (Tweed) and the out-of-plane hook (Bird Beak). No helix, no step bends.
- Every tool is used for a real step: ruler (measure, transfer), Tweed (riser), Bird Beak (hook), cutter (excess), Weingart (insertion), dynamometer (activation check).
- Nance is removed from models, animation and text.
- Tool models are **schematic generic forms** (manufacturer catalogues were not reachable from this environment).
- The hook is made after the riser bend, with the round beak inside the curl; the tail is cut only after the hook is formed.

QA of the bench (`qa/qa_geometry_ep02.json → bench`): 107 frames with jaws on the wire, 0 wire-in-jaw hits (cutter included);
wire self-clearance ≥ 1.25 mm; held part does not move while bending (drift ≤ 0.0001 mm); on-screen ruler values equal the
model (30.7 / 4 mm).
