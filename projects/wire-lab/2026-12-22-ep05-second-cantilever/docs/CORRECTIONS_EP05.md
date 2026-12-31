# EP05 author corrections

| Date | Version | Author's words | Change |
| --- | --- | --- | --- |
| 2026-12-22 | V2 | «А можешь доп трубку поставить между примолярами а не в конце» | The vertical slot moved from the distal end of the anchor wire to 44–45, at the original bucco-lingual level (spur 4.69 mm). The arm is re-solved: L 17.73, slot → hook 21.0 mm. V1 is kept as `SLOT_SITE = 'distal'` and in commit e13d154. See SECOND_CANTILEVER_GEOMETRY.md §7. |

This is a design choice for this case, not a systematic error, so no rule is proposed. The legacy correction registry (corrections.py) is not written: the submodule is read-only.

| 2026-12-31 | FINAL | «Дадада» — answer to «Делать финальный рендер с трубкой между 44 и 45?» | Final render of V2 (slot 44–45) from the current sources: `outputs/wire-lab/CK_WIRE_LAB_EP05_SECOND_CANTILEVER_FINAL.mp4`, 52.4 s, 20 641 977 B, h264 1080×1920 30/1, 1572 frames, aac, blackdetect 0. Frames are pixel-identical to the V2 draft (mean diff 0.0 on frames 100/500/900/1300/1500); audio = V2 lim.m4a. |
