# MARPE_DIGITAL_PLANNING — «MARPE: от анатомии к аппарату»

Отдельный эпизод CK BIOMECHANICS STUDIO по реальному клиническому случаю: интраоральный скан → КЛКТ-планирование →
бикортикальная фиксация (схема) → индивидуальный CAD-проект MARPE → принцип расширения (схема) → клиническое фото.
Финал: `outputs/marpe/CK_MARPE_DIGITAL_PLANNING_FINAL.mp4` (не в git).

## Что где
| Путь | Что | В git |
| --- | --- | --- |
| `case_local/input/` | клинические файлы (2 STL, 3 JPEG) | **нет** (`.gitignore`) |
| `case_local/audit, registration, build/` | компоненты CAD, трансформация совмещения, буферы геометрии, `case.json` | нет |
| `case_local/voice, audio/` | дубль Принц Нури, размещённая озвучка, SFX, музыка, микс | нет |
| `case_local/blender/marpe_case.blend` | исходный Blender-проект (скан + аппарат, материалы, 6 камер, свет) | нет (данные пациента) |
| `case_local/qa/` | контрольные виды геометрии, контактный лист | нет |
| `case_config.json` | конфигурация случая (имена файлов, параметры сцены, без данных пациента) | да |
| `scripts/` | audit → register → contact_check → prep_geometry → voice_place → sfx_mix → build_blend; qa_views, stills, encode | да |
| `src/` | фильм Three.js (window.CK), `timeline.js`, `cues.js` (тайминги слов) | да |
| `voice/words.tsv` | пословные тайминги дубля (текст сценария) | да |
| `docs/` | аудит геометрии, сценарий и раскадровка, научные источники, QA | да |

## Пайплайн (из корня студии)
```bash
M=projects/MARPE_DIGITAL_PLANNING
.venv-ck/bin/python -I $M/scripts/audit.py            # trimesh: компоненты, целостность
.venv-o3d/bin/python -I $M/scripts/register.py        # Open3D: FPFH-RANSAC + ICP (скан -> модель в CAD)
.venv-o3d/bin/python -I $M/scripts/contact_check.py   # Open3D: контакт аппарата с тканями
.venv-ck/bin/python -I $M/scripts/prep_geometry.py    # буферы фильма, оси винтов, Т-зона, половины для расширения
python3 -I $M/scripts/voice_place.py                  # раскладка дубля (только паузы, без ускорения) -> src/cues.js
.venv-ck/bin/python -I $M/scripts/sfx_mix.py          # процедурный звук + микс -15 LUFS
node $M/scripts/qa_views.cjs                          # контрольные виды геометрии
bash $M/scripts/stills.sh 0 5 12 20 33 44 52 58       # стоп-кадры + контактный лист
node legacy/ck-biomechanics-3d/ck-core/tools/render.cjs $M outputs/marpe/frames 4 --root .
bash $M/scripts/encode.sh                             # двухпроходный H.264 + AAC, faststart, <= 25 МБ
.venv-blender/bin/python $M/scripts/build_blend.py --still   # Blender-проект + контрольные кадры Cycles
```
`.venv-o3d` (Python 3.11, open3d 0.19.0) создаётся: `uv venv -p 3.11 .venv-o3d && uv pip install -p .venv-o3d/bin/python open3d==0.19.0`.

## Другой пациент
Положить новые файлы в `case_local/input/` под теми же именами и прогнать пайплайн. Автоматически пересчитываются
компоненты, совмещение, оси винтов, точки входа, Т-зона, срединная плоскость, половины. Вручную проверить:
классификацию компонентов в `prep_geometry.py` (номера 1–7 по размеру), пиксельные координаты винтов на КЛКТ-скриншотах
(`film.js → _drawCBCT`), точку резцов на фото (`alignPhotoView`, `drawPhoto`), камеры макро-пролётов, новую озвучку.
