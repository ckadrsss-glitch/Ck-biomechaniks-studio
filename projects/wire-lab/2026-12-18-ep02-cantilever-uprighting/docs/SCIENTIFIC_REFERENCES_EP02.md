# SCIENTIFIC REFERENCES — WIRE LAB EP02 · CANTILEVER · MOLAR UPRIGHTING

The science stays in the project. On screen there are steps, tools, dimensions with units, force names without numbers, and the labels "CR SCHEMATIC" and "TIME-LAPSE · ILLUSTRATIVE".

A PMID or DOI is listed only for a record that was opened in this session. Abstracts came from the NCBI BioC API; full texts came from PMC BioC.

## Brief references: status

| Reference | Status | What was done |
| --- | --- | --- |
| Lecture 10-01 | **not in the session or the project** | Not used and not cited. Its study was not imitated. |
| Lecture 10-05, p. 7 "Molar Uprighting Spring" | **not in the session or the project** | Same: not used and not cited. The design and dimensions are not taken from it. |
| EP01 V8 (pipeline, pliers, style) | in the project | EP02 is a new folder. V1–V8 are untouched. |

## Sources (records opened)

| # | Source | Access | Used for |
| --- | --- | --- | --- |
| 1 | Roberts WW, Chacker FM, Burstone CJ. *A segmental approach to mandibular molar uprighting.* PMID 6960706 | abstract | Segmental uprighting with a Burstone-type spring. Angulation correction and molar extrusion are distinct effects. |
| 2 | Lindauer SJ, Isaacson RJ. *One-couple orthodontic appliance systems.* PMID 8935039 | abstract | Statically determinate system: a couple plus a force at the end engaged in the bracket or tube, and only a force at the point contact. This is the force diagram of the film. |
| 3 | Bilinska M et al. *Dent J* 2022;10:135. doi:10.3390/dj10070135 · PMID 35877409 · PMC9323712 | full text | Cantilever in the molar tube, hooked to the anterior segment. Molar: extrusion plus an uprighting (distal crown) moment. Anchor segment: intrusive reaction. Lists many 0.017×0.025 TMA uses. |
| 4 | Jacob HB et al. *Dental Press J Orthod* 2021;26(6):e212069. doi:10.1590/2177-6709.26.6.e212069.oar · PMID 34932713 · PMC8690859 | full text | **Closest force data:** 0.017×0.025 β-Ti cantilevers, 5 mm high × 25 mm long, preactivated 10 mm; bench force about 35–42 cN, decaying over 8 weeks. Different design (preactivation, SPEED 0.018 tubes), so **the value is not transferred** to the film. |
| 5 | Bilinska M et al. *Materials* 2022;15:4815 · PMID 35888282 | full text | Straight cantilever designs give an extrusive vertical force on the molar, so the extrusion is shown. |
| 6 | Raveli TB et al. *Open Dent J* 2017 · PMID 29114332 · PMC5646130 | full text | Clinical context (uprighting instead of a prosthesis). Side effects: extrusion, occlusal contact control. |
| 7 | *Torqued and conventional cantilever for uprighting mesially impacted molars: a 3D finite element analysis.* PMID 35999156 | abstract | FEA: SS gives more displacement than TMA. **Not used on screen** (no FEM in the film). |
| 8 | *Three-dimensional finite element analysis of the uprighting movement of mandibular mesially inclined second molars.* PMID 37921729 | abstract | 0.5–0.8 N for miniscrew traction. **Not transferable** (different appliance). Not shown. |
| 9 | *Orthodontic uprighting of a horizontally impacted mandibular second molar with a cantilever spring.* PMID 38554438 | abstract | Case report: cantilever spring for uprighting 47. Context only. |

## Claims and evidence level per scene

| Scene | Claim | Level | Basis |
| --- | --- | --- | --- |
| 0–2 hook | (question) | — | — |
| 2–5 material and tools | TMA 0.017×0.025″, NANCE PLIERS, BIRD BEAK 139 | brief / author protocol | Plier models are schematic ("SCHEMATIC PLIER MODELS" on screen). |
| 5–20 fabrication | 6 / 4 / 19 / 4 mm, three 90° bends, a 180° hook of ⌀ 2 mm | DESIGN, demo values | Parametric model `assets/cantilever.json`, measured in `qa/geometry_check.json`. Not universal. |
| 20–23 check | dimensions on the mm grid | measured from the centreline | `qa/geometry_check.json` (all PASS) |
| 23–27 insertion | order teeth → brackets → tube → arch → cantilever; working end inside the lumen | brief; geometry checked | `qa/qa_geometry_ep02.json` (tube lumen, 91+ samples, no excess) |
| 26–27 passive | free end apical to the arch | STATICS (direction) | See the §10 correction in `FORCE_SYSTEM_VALIDATION_EP02.md`. |
| 27–31 activation and forces | extrusive force on 47, couple at the tube M = F×d, reactive intrusive force on 43–45; no number | STATICS (EI = 1) | Sources 2, 3 and 5; `qa/force_system.json` |
| 27–29 dynamometer | "READ AT ARCH LEVEL · NO VALIDATED FORCE VALUE FOR THIS DESIGN" | principle | Source 4 is the closest data and is not transferred. |
| 31–38 uprighting | distal crown tip about the CR, space for 46 opens, extrusion, slight anchor intrusion, no guarantee | ILLUSTRATIVE (time-lapse) | Sources 1, 3 and 6. The CR is **schematic** (0.45 root length below the CEJ, not sourced for this model), labelled "CR SCHEMATIC". |

## Not claimed

- No force, moment or activation value.
- No duration of treatment.
- No stress map and no FEM.
- No guaranteed result.
