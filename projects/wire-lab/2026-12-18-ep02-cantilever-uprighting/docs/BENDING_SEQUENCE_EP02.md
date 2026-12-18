# BENDING SEQUENCE — EP02 (MEASURE · BEND · FIT · ACTIVATE)

Author's major correction (2026-12-18): no universal template, no Nance, no arbitrary 90° steps. Second correction (same day): compact STOP BEND at the mesial tube edge, the long arm keeps descending (author's sketch). The cantilever is measured
on the case and bent with only the functional bends. Timings: `src/timeline.js`.

| Film time | Scene | What is shown | Tool |
| --- | --- | --- | --- |
| 0–3 s | CLINICAL CASE | 46 missing, 47 tipped mesially (axis), tube 47, SS 0.019 × 0.025″ on 43–45 | — |
| 3–7 s | SELECT ATTACHMENT POINT | candidates 43–44 and 44–45; 43–44 chosen: longer d → same moment with less force; gap 3.7 mm leaves room for the hook | — |
| 7–11 s | MEASURE INDIVIDUALLY | ① in tube 5 mm ② tube exit → bend 25.7 mm along the tube axis ③ Δ tube axis → arch 10.5 mm ④ hook ⌀ 2 mm; "WIRE LENGTH ≠ FORCE ARM d · DEMO VALUES, NOT UNIVERSAL" | millimetre ruler |
| 11–12.1 s | STEP 01 TRANSFER | marks on the straight TMA blank: in tube 5.0, stop bend 5.2, arm bend 7.8, riser bend 30.6, riser top 37.6 mm | ruler |
| 12.15–14.05 s | STEP 02 STOP BEND | 45° apical at 5.2 mm (at the mesial tube edge) | Tweed arch bending pliers |
| 14.1–16.0 s | STEP 03 ARM ANGLE | 2.6 mm after the stop bend, 42.7° back: the arm stays apical (2.3° descent), no return to the tube level | Tweed |
| 16.05–17.95 s | STEP 04 RISER BEND | 90° occlusal at the end of the 22.8 mm arm | Tweed |
| 18.0–20.8 s | STEP 05 HOOK | 7 mm riser, 180° lingual curl around the round beak (side view) | Bird Beak 139 |
| 20.8–21.5 s | STEP 06 CUT | excess (6 mm) cut behind the hook, off-cut falls | hard-wire cutter (rectangular TMA) |
| 21.4–22 s | CANTILEVER READY | stop bend, arm 22.8 mm, riser 7 mm, hook ⌀ 2 mm; "THIS CASE ONLY · REMEASURE EVERY PATIENT" | — |
| 22–25 s | CHECK THE FIT | finished cantilever over the case: stop bend at the tube edge, hook over the selected point ✓, free end 5.5 mm apical to the arch ✓ | — |
| 25–29 s | INSERTION | working end into the 47 tube; passive position, free end apical | Weingart pliers |
| 29–33 s | ACTIVATION & FORCE CONTROL | free end lifted occlusally in one smooth movement, hooked onto the arch between 43 and 44; dynamometer principle, no reading | orthodontic dynamometer |
| 33–38 s | MOLAR UPRIGHTING | uprighting moment, extrusive force, reactive intrusive force; time-lapse, force decays | — |

Rules applied:
- Bends in order from the working end to the hook: stop bend (Tweed), arm angle (Tweed), riser (Tweed), hook (Bird Beak), cut. No helix, no loop, no auxiliary arch.
- Every tool is used for a real step: ruler (measure, transfer), Tweed (riser), Bird Beak (hook), cutter (excess), Weingart (insertion), dynamometer (activation check).
- Nance is removed from models, animation and text.
- Tool models are **schematic generic forms** (manufacturer catalogues were not reachable from this environment).
- The hook is made after the riser bend, with the round beak inside the curl; the tail is cut only after the hook is formed.

QA of the bench (`qa/qa_geometry_ep02.json → bench`): 135 frames with jaws on the wire, 0 wire-in-jaw hits (Tweed, Bird Beak, cutter);
wire self-clearance ≥ 1.25 mm; held part does not move while bending (drift ≤ 0.0001 mm, grip turn ≤ 0.72°); on-screen ruler values
equal the model (5.2 / 2.6 / 22.8 / 7 mm).
