# PATIENT SERIES EP01 — почему зубы меняются с возрастом

Статус: **тест первых 5 секунд (S01)**. Полный ролик не произведён.

| Что | Где |
| --- | --- |
| Сцена S01 | `src/shot01.py` (Cycles; персонаж — `engines/character/`) |
| Звук, титры, проверка коллизий | `tools/` |
| Источники и оговорки | `docs/evidence.md` |
| Проверка качества | `docs/QA.md` |

## Воспроизведение
```bash
export CK_WORK=<рабочая папка>/ MPFB2_SRC=<mpfb2>/src/mpfb BLENDER_USER_RESOURCES=<папка с расширением mpfb>
cd $CK_WORK && PY=<repo>/.venv-blender/bin/python
$PY <repo>/engines/character/ck_char_build.py     # char.npz
$PY <repo>/engines/character/ck_anat_export.py    # anat.npz (модели CK)
$PY <repo>/engines/character/ck_maps.py           # карты кожи
$PY <repo>/projects/patient-series/2026-12-25-ep01-teeth-change-with-age/src/shot01.py 540x960x12 t1 15 0:75
```
MPFB2 ставится как расширение Blender: симлинк `extensions/user_default/mpfb` → `src/mpfb`. Скопированные в репозиторий
версии скриптов отдельно от рабочей папки не прогонялись.

## Ассеты и лицензии
| Ассет | Лицензия | Использование |
| --- | --- | --- |
| MPFB2, коммит `30c159e` | код GPL-3.0, данные персонажа CC0 | базовая сетка, возрастные и мимические цели; форк не изменён |
| Зубы, дёсны, челюсти | из библиотеки CK (Z-Anatomy / BodyParts3D, см. `docs/ASSET_REGISTRY.md`) | зубы персонажа и рентген-переход |
| Кожа, волосы, глаза, комната | собственные процедурные | — |
| npm `makehuman-data` (скины) | помечены AGPL-3.0, 512 px | **не использованы** |
| Poly Haven: `brown_photostudio_02` (HDRI), `clay_plaster`, `natural_walnut_veneer` | CC0 | свет и материалы комнаты; загрузка с проверкой md5 — `tools/polyhaven.py <папка>`, путь передать в `CK_PH` |
