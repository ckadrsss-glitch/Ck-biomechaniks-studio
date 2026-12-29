# CK ORTHO TOOLS — EP01: 12 orthodontic tools in 30 seconds

Reel 9:16, 1080×1920, 30 fps, 30,0 с, без голоса. Уровень всех сцен — ILLUSTRATIVE: деформация проволоки задана
геометрией (длина осевой линии сохраняется), это не FEM и не расчёт сил.

## Пересборка
```bash
bash ../../../scripts/setup_env.sh
B=../../../.venv-blender/bin/python; V=../../../.venv-ck/bin/python
$V tools/export_anatomy.py                              # assets/*.npz (зубы и десна)
for s in S00A S00B S00C S01 S02 S03 S04 S05 S06 S07 S08 S09 S10 S11 S12 S13; do $B tools/scenes.py $s; done   # build/*.blend
$B tools/qc_contacts.py S06                             # проверка контактов одной сцены
bash tools/render_all.sh <кадры> 75 12                  # можно прервать и продолжить
node tools/overlay.cjs <титры>; $V tools/sound.py <sfx.wav>
$V tools/assemble.py <кадры> <титры> out.mp4 --audio <sfx.wav>
```

## Что где
| Файл | Что |
| --- | --- |
| `docs/STORYBOARD.md`, `docs/SCRIPT.md` | раскадровка и титры |
| `docs/sources.md`, `docs/scientific_review.md` | источники и чего они не подтверждают |
| `docs/macro/` | 12 контрольных кадров в момент действия |
| `docs/qa/`, `docs/QC_REPORT.md` | контакты и отчёт контроля |
| `tools/ckt_blend.py` (`tips`) | рабочие губки, исправленные в копии; библиотека `assets/CK-ORTHO-INSTRUMENTS-3D/` не изменена |

Файлы `.blend`, видео и сетки зубов в git не входят.
