# EP05: geometry of the second cantilever (provenance, corrections, measurements)

Level: **ILLUSTRATIVE**. This file covers fabrication kinematics and appliance geometry on Z-Anatomy teeth (CC BY-SA 4.0). There is no FEM.

## 1. Source: the original film (read-only)
- **Original film:** `Models-of-human-anatomy`, commit `8d22a90`, folder `ck-molar-uprighting` (Double Cantilever — Molar Uprighting).
- **Copied verbatim into `src/dc/`:** model.js, poses.json, geom.js, wire.js, wire3.js, scene.js.
- **Extracted into dcgeom.js:** dcGeometry, forceSystemDC and DELTA2, taken from dc.js.
- **Dentition:** assets/dentition.* is fetched by `tools/fetch_dentition.sh` with `git show` on the same commit. It is not in git.
- **Frame:** origin = CR of 47, +x mesial, +y occlusal, +z buccal.
- **Unchanged from the original:**
  - 47 in the START pose;
  - anchor segment 43–45 with its brackets and rigid wire;
  - tube on 47;
  - cantilever 1 (design1, activated, hooked on the anchor wire);
  - vertical slot buccal to the anchor wire end;
  - hook point at the distal end of cantilever 1, distal of the tube;
  - bend sequence of cantilever 2 (program3: 90° stop under the slot → gingival rise → arm → lingual offset 30/30 → riser → 180° curl).
- **Pre-hook identity:** program2 reproduces program3 with a deviation of 0.000 mm (qa.design.pre_hook_identity_dev_mm). It only adds forming progress and bend ids.

## 2. Corrections of the original (named, not silently changed)
| # | Original | Problem | EP05 |
| --- | --- | --- | --- |
| 1 | Passive hook DELTA2 = 3.6 mm **occlusal** of cantilever 1, pulled down to engage. The curl lies over cantilever 1 from above. | When it recovers, the hook moves occlusally. It would lift off cantilever 1, or pull the molar occlusally, which is **extrusion**. This contradicts the purpose of cantilever 2. | Passive hook **gingival** by δ = 3.6 mm (same magnitude). The arm is lifted, the curl is hooked over cantilever 1, then released. The recovery is gingival, so the force on 47 is **apical (intrusive)**. qa.forces: recovery_dir_world [0, −1, 0]. |
| 2 | Hook curl r = 0.55 mm (edgewise 0.025″ in the curl plane) gives an inner opening of 0.465 mm. | Cantilever 1 is 0.62 mm wide in the model and crosses the curl plane obliquely (~0.80 mm). The hook could not be put on. The original QA excluded the hook zone. | r = 0.75 mm gives an inner opening of 0.865 mm. Checked with an exact rectangle-sweep test (qa.clinic.rect_c1: 0 overlaps). |
- **Smaller adjustments:**
  - engagement point 0.12 mm more distal on cantilever 1 (m = −2.87 instead of −2.75; the wire end is at −3.2) so the riser clears the tipped tube;
  - curl centre 0.04 mm above the cantilever-1 axis (seat gap 0.010 mm).

## 3. The passive shape cannot be shown in the mouth
- The engaged hook's lingual tip is only ~0.4 mm (centre line) above the bone mesh. The bone mesh stands in for the gingiva; there is no gingiva model.
- Any gingival passive offset (scan δ 0.3–3.6 mm) would put the hook into the tissue.
- So the passive shape is shown on the bench (STEP 05, δ reference line). In the mouth it appears only as a 2D dashed "PASSIVE LEVEL OF THE HOOK" line.
- Insertion follows the real sequence:
  - the fixed end is threaded **up** into the slot from gingival, so the stop bend sits under the slot;
  - the Weingart holds the free end lifted (+1.4 mm) and buccal (+1.3 mm);
  - the curl is moved lingually over cantilever 1, lowered, and released.
- **Clinical note for the author:** in a real mouth, the passive level lies inside the vestibular tissue. The arm is activated before or during engagement, never placed passive in the mouth.

## 4. Design (solved, qa.design)
- passive L = 12.04 mm, offset o = 0.64 mm, rise −12.29°, hook r = 0.75 mm.
- Developed length of the cut wire: 23.205 mm. The blank is 3 mm longer and is cut after the curl.
- **Slot → hook point:**
  - distal distance in this model: 15.46 mm;
  - shown as "15.5 mm — SLOT → HOOK POINT (THIS CASE)" and transferred along the arm. This is not a universal length.
- **Fixed end:** 3.3 mm marked = slot height 3.0 + 0.3. Slot lumen 0.022 × 0.028″ (0.559 × 0.711 mm); wire TMA 0.017 × 0.025″ (0.432 × 0.635 mm).

## 5. Pliers
- **Bird beak 139:**
  - B1 90° stop;
  - B3/B4 lingual offset (B4 clamps the straight wire downstream of B3, because B4 starts 0.98 mm after B3);
  - B5 riser;
  - B6 180° curl, gripped 0.4 mm behind the tips so that the tips do not reach the arm.
- **Thumb:** B2 rise contoured against the beak that still holds B1.
- **Hard-wire cutter:** cuts after the curl, opens, then withdraws.
- **Weingart:** carries the wire in the clinic.
- **Beak direction:** chosen so that the tips face the camera side of each view.

## 6. Force system (STATICS of the original forceSystemDC, unit F1, k = F2/F1 = 0.8 on screen)
- **Cantilever 1:** extrusive F1 on 47 and an uprighting moment. The couple is at the anchor.
- **Cantilever 2:** intrusive F2 on 47 at the hook point. The reaction −F2 on the anchor at the slot gives the couple F2·L2.
- **On screen:** "NET VERTICAL ON 47 = F1 − F2 · ZERO ONLY IF F2 = F1". F2 is drawn shorter (0.8 · F1, an illustrative ratio, not a measured value). No full compensation is shown.
- **Docs only:**
  - F2 acts slightly mesial of the CR of 47, so it reduces the uprighting moment slightly (M2F = −5.6 F1·mm against M1 = 34.5);
  - L2 = 15.35 mm in the original geometry.
- **The film shows no number of force or moment.**

## 7. V2 (author, 2026-12-22): auxiliary vertical slot between the premolars 44–45
Author's request: «А можешь доп трубку поставить между примолярами а не в конце».

**Placement**
- `SLOT_SITE = '44-45'` in src/film.js. `'distal'` restores V1, the original placement.
- The slot is soldered to the anchor wire at the midpoint between the 45 and 44 bracket slots.
- Its occlusal–gingival level is the original one, and so is its bucco-lingual level. Because the arch curves, the spur from the wire is longer at this site: 4.69 mm in V2 against 3.5 mm in V1.
- **Alternatives tried and rejected (qa):**
  - same 3.5 mm spur: the slot then lies 1.2 mm lingual of V1, so the arm passes directly under the tipped tube of 47. Even with a buccal offset or a 0.9 mm riser, it hits the tube's gingival corner. Under the tube there is only about 0.2 mm to the gingiva stand-in.
- **Unchanged:**
  - the bend sequence (lingual offset 30/30, riser 0.25 mm, curl r 0.75);
  - the activation direction;
  - the hook point.

**Solved design (qa.design)**

| | V1 | V2 |
| --- | --- | --- |
| arm length L, mm | 12.04 | 17.73 |
| offset o, mm | 0.64 | 0.64 |
| rise | −12.29° | −8.54° |
| cut-wire length, mm | 23.205 | 28.661 |
| slot → hook point (distal), mm | 15.46 | 21.02 |
| shown on screen | — | "21.0 mm — SLOT → HOOK POINT (THIS CASE)" |

**QA (V2)**
- Beak hits: 0. Clinic penetrations: 0. Wire 2 vs cantilever 1 (rectangle test): 0 overlaps.
- Engaged gaps, mm: tube 0.088, bone 0.398, bracket 45 2.96, cantilever 1 0.008.

**Biomechanical consequences (shown as direction only, no numbers on screen)**
- The arm is longer: L2 is 20.91 mm against 15.35 mm.
- For the same F2, the couple on the anchor segment grows: F2·L2, +36 %.
- By beam theory, the load-deflection rate of a cantilever falls steeply with its length. The same δ therefore gives a lower and more constant F2. This film shows no value for it.
- The vertical reaction on the anchor does not change (−F2).
- Clinical items for the author:
  - the slot sits in the interbracket space 44–45 (access, hygiene);
  - the longer spur stands out buccally.
