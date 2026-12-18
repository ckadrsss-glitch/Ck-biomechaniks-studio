# SCIENTIFIC REFERENCES — WIRE LAB EP02 · CANTILEVER · MOLAR UPRIGHTING

The science stays in the project. On screen there are steps, tools, dimensions with units, force names without numbers, and the labels "CR SCHEMATIC" and "TIME-LAPSE · ILLUSTRATIVE".

A PMID or DOI is listed only for a record that was opened in this session. Abstracts came from the NCBI BioC API; full texts came from PMC BioC.

## Brief references: status

| Reference | Status | What was done |
| --- | --- | --- |
| Lecture 10-01 | **not in the session or the project** | Not used and not cited. Its study was not imitated. |
| Lecture 10-05, p. 7 "Molar Uprighting Spring" | **not in the session or the project** | Same: not used and not cited. The design and dimensions are not taken from it. |
| EP01 V8 (pipeline, pliers, style) | in the project | EP02 is a new folder. V1–V8 are untouched. |
| Tamer et al. 2020, Fig. 4, p. 186 (75 gf, 16 mm, 1200 gf·mm) | **record and abstract opened; full text and Fig. 4 not reachable** (PMC reCAPTCHA) | PMID 32974065, PMC7491971, doi 10.5152/TurkJOrthod.2020.19059 (*Up-to-Date Approach in the Treatment of Impacted Mandibular Molars: A Literature Review*). Treated as a reference example only; numbers not verified, not shown. |
| Plier manufacturer catalogues (Tweed, Weingart, Bird Beak 139, cutter) | not reachable | Plier models are schematic generic forms. |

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
| 0–3 clinical case | 46 missing, 47 tipped mesially, tube 47, SS 0.019 × 0.025″ 43–45 | demo case (model) | `CANTILEVER_GEOMETRY.md` §1 |
| 3–7 attachment point | 43–44 chosen: longer d → same moment with less force | STATICS (F = M/d) | `FORCE_SYSTEM_VALIDATION_EP02.md`; source 2 |
| 7–11 measurement | in tube 5, exit → bend 25.7, Δ 10.5 mm, hook ⌀ 2 mm; "DEMO VALUES, NOT UNIVERSAL" | measured on the model | `qa/qa_geometry_ep02.json → case` |
| 11–22 fabrication | Tweed 90° riser bend, Bird Beak 139 hook, cut; TMA 0.017×0.025″ | DESIGN (this case) | `qa/geometry_check.json` (all PASS). Plier models schematic. |
| 22–25 fit | hook over the selected point, free end apical | measured | passive hook offset −0.0005 mm, 5.5 mm apical |
| 25–29 insertion | Weingart; working end inside the lumen; passive free end apical | geometry checked | tube lumen ≥ 90 samples, no excess |
| 29–33 activation and forces | extrusive force on 47, couple at the tube M = F×d, reactive intrusive force on 43–45; no number | STATICS (EI = 1) | Sources 2, 3 and 5; `qa/force_system.json` |
| 29–31 dynamometer | "READ AT ARCH LEVEL · NO VALIDATED FORCE VALUE FOR THIS DESIGN" | principle | Source 4 is the closest data and is not transferred. |
| 33–38 uprighting | distal crown tip about the CR, space for 46 opens, extrusion, slight anchor intrusion, no guarantee | ILLUSTRATIVE (time-lapse) | Sources 1, 3 and 6. The CR is **schematic** (0.45 root length below the CEJ, not sourced for this model), labelled "CR SCHEMATIC". |

## Not claimed

- No force, moment or activation value.
- No duration of treatment.
- No stress map and no FEM.
- No guaranteed result.
