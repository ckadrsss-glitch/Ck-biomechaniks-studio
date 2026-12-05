# ASSETS — использованные ассеты — ALIGNER SCIENCE · 02/10

GLB собираются `scripts/ep02_geometry.py` в `outputs/ep02/assets/` (не в git: репозиторий студии публичный).

| ID реестра | Ассет | Откуда (ck-assets / построен в ролике) | Система координат / матрица | Лицензия · атрибуция |
| --- | --- | --- | --- | --- |
| AN-09 | зубы 11, 12, 13 (LAB, calibrated) | `ck-assets/anatomy/teeth/zanatomy/<FDI>/` через `A.load_legacy_tooth` | система зуба: +Y апекс, +Z вестибулярно, +X дистально (библиотека хранит Q1 зеркально; в кадре — `scale(-1,1,1)`, проверено по матрицам дентиции: det −1 для 11–13) | CC BY-SA 4.0 · Z-Anatomy / BodyParts3D © DBCLS |
| DS-T32 | верхняя и нижняя дуги (ARCH) | dental-scope `core.glb` (`A.load_ds_dentition`) | кадр фильма: +Y к апексам верхних, +Z вперёд, +X влево пациента | CC BY-SA 2.1 JP · BodyParts3D © DBCLS |
| DS-GING | десна верх/низ | dental-scope `core.glb`; следует за 12/13 | то же | CC BY-SA 2.1 JP · BodyParts3D |
| — | аттачменты: горизонтальный, вертикальный, скошенный (2 ориентации) | построено: `engines/attachments/ck_attachments.py` — **schematic**, без производителя | местная система аттачмента: x мезиодистально, y десна, z наружу | код студии |
| — | одиночные каппы с карманом (LAB) и каппа на дугу (ARCH, план / посадка, морф) | построено: `engines/aligner/ck_aligner.py` — ILLUSTRATIVE | система зуба / кадр фильма | код студии |
| — | призраки планового 12 и 13 | производное от DS-T32 (смещение ×3) | кадр фильма | производное от DS-T32 |

Атрибуция для публикации: «Анатомия: Z-Anatomy (CC BY-SA 4.0) и BodyParts3D © DBCLS (CC BY-SA 2.1 JP)».
Сторонних звуков и музыки нет (процедурный синтез, `tools/sfx_mix.py`). Шрифты Montserrat / Inter — SIL OFL (CORE-04).
