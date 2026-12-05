# Visual / technical QC — EP01 v3, light animatic (approval)

Reviewer: agent `ck-visual-qc` (independent, read-only), 2026-12-05, on 24 sampled frames + extra frames of the animatic
rendered before pass 2, phone-width contact sheets (360 px). Verdict then: **NEEDS FIX** (1 BLOCKER, 6 MAJOR).
Technical: **PASS** — 1080×1920, 30 fps, H.264 High, yuv420p, AAC 48 kHz, ≈21 MB, faststart (encode.sh), 63.3 s;
5 s opening tests A/B/C 5.0 s each. Core `preflight.py --stage post --mp4`: **mp4 PASS**.

## Fixed in pass 2 (commit "QC pass 2"), checked on stills before the re-render

| # | Time | Sev. | Finding | Disposition |
| --- | --- | --- | --- | --- |
| 1 | 13.3–16 s (S3) | BLOCKER | plan ghost of 11 torn by the real 11 / opaque blue blob | **Fixed.** Cause: a faded root plug (opacity 0) and the ghost itself kept writing depth (invisible occluders). Plugs never write depth; ghost depthWrite computed after its opacity; 11 fades out while the ghost is drawn solid, the ×3 lingual step reads as a blue rim |
| 2 | 35–38 s (S8) | MAJOR | caption clipped and in the UI zone; left tooth cut | **Fixed.** Caption shortened («контрмомент — в следующих эпизодах · схема»), y 1375; lab view offset −30 px |
| 3 | 21.5–29 s (S5) | MAJOR | left tooth and counter-moment arc off-frame; arcs nested | **Fixed.** Smaller orbit, camera +10 mm back, view offset; counter-moment arc outer (r 132) and thicker (12 px) |
| 4 | 45.5–52 s (Q3) | MAJOR | broken root of 11 (notch, flat apex); label over crown; dashes into caption | **Fixed.** Same cause as #1 (plug + ghost depth); Q3 now uses the calibrated legacy 11 (same tooth as the lab scenes and the statics) in the arch pose; label «путь корня / без контрмомента · схема» beside the root; caption moved to y 590 |
| 5 | 55.5–56.6 s (S10) | MAJOR | dark keyword scrim over the white crown | **Fixed.** No scrim in S10 (text shadow only); crown framed higher |
| 6 | 33–35 s (S7) | MINOR | CoR chip covers the CR zone; caption touches «МОМЕНТ» | **Fixed.** CoR chip above-right of the ring; captions at y 1375 |
| 10 | 44.5 s (Q2) | MINOR | force arrow tail in the right UI zone | **Fixed.** Arrow tail 6 mm |
| 11 | 20.6 s (S4) | MINOR | force arrow tail crosses the top line | **Fixed.** Tail 6 mm |

## Open — owner decision or before MASTER

| # | Time | Sev. | Finding | Plan |
| --- | --- | --- | --- | --- |
| 7 | 0–1.5 s | MAJOR (hook) | variant A frame 0: aligner reads as a grey slab; reviewer recommends **B** | **Owner chooses A / B / C** (5 s tests attached). Aligner transparency sorting — at MASTER |
| 8 | 9, 12–14 s | MINOR | removed aligner tumbles as layered transparency near the lower arch | MASTER: faster exit, hide palatal gingiva faces |
| 9 | 17.5–19.5 s | MINOR | «деформация ×3» chip over 11; bulge not visible in stills | MASTER: contour before/after flash |
| 12 | 53.5 s | MINOR | attachment same white as enamel | MASTER: `composite_attachment` material |
| 13 | 5.5, 58 s | MINOR | series bar / NEXT card over crowns | MASTER: darker band |
| 14 | 59.9–60.3 s | MINOR | scene empties just before OUTRO_T0 | MASTER |
| — | — | — | 63.3 s is 0.3 s over the 60 s upper target | outro hold can be trimmed at MASTER |

Phone readability: keywords 92–120 px, captions 26–30 px — readable at 360 px width; captions are secondary.
