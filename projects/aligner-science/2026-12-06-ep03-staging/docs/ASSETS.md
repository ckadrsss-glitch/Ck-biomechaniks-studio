# ASSETS — ALIGNER SCIENCE · 03/10

GLB собираются `scripts/ep03_geometry.py` в `outputs/ep03/assets/` (не в git: репозиторий студии публичный).

| ID реестра | Ассет | Откуда | Система координат | Лицензия · атрибуция |
| --- | --- | --- | --- | --- |
| DS-T32 | верхняя и нижняя дуги | dental-scope `core.glb` (`A.load_ds_dentition`) | кадр фильма: +Y к апексам верхних, +Z вперёд, +X влево пациента | CC BY-SA 2.1 JP · BodyParts3D © DBCLS |
| DS-GING | десна верх/низ, скиннинг к зубам | dental-scope `core.glb` | то же | CC BY-SA 2.1 JP · BodyParts3D |
| — | каппы U/L (полимер, скиннинг к зубам) | построено: offset-оболочка от дуги (`engines/aligner`) — ILLUSTRATIVE | кадр фильма | код студии |
| — | кнопки 13 и 46 (композит), вырезы каппы r 2.3 мм | построено — **schematic** | кадр фильма | код студии |
| — | эластик II класса | построено: трубка по пути с зазором ≥ 0.9 мм — **schematic** | кадр фильма | код студии |

Атрибуция для публикации: «Анатомия: BodyParts3D © DBCLS (CC BY-SA 2.1 JP)».
Сторонних звуков и музыки нет (процедурный синтез, `tools/sfx_mix.py`). Шрифты Montserrat / Inter — SIL OFL.
