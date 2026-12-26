# PATIENT SERIES EP01 — почему зубы меняются с возрастом

Статус: **вступление V4 утверждено владельцем 2026-12-26; полный ролик рендерится**. V2 (персонаж MPFB2) отклонён. Полный ролик не произведён.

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

## Вступление V3 (`src/hook_v3/`)
Гибрид: фотореалистичный портрет + 3D-модели CK. Файл `CK_PATIENT_EP01_HOOK_TEST_V3.mp4` в git не хранится.

| Шаг | Скрипт |
| --- | --- |
| Дёсны без лунок 38/48 | `gumfix.py` → `gum.npz` |
| Скученность 33–43 без пересечений, проверка пути | `crowd3.py`, `crowd4.py`, `path_check.py` |
| Зубы для рта (Cycles, прозрачный фон) | `jaw.py`, `mouth.py 20 12 .8` |
| 3D-план: окклюзионный вид и финал | `motion_build.py` → `film3d.py 1080 10 f3 41:150` (кадры 80–95 — только лицо) |
| Титры, монтаж, звук | `text3.cjs`, `comp_mouth.py`, `edit3.py seq 0:150`, `sfx3.py` |

Запускать из рабочей папки со всеми скриптами, `CK_ANAT=<anat.npz>`, HDRI в `../ph/`. `plates/*4k.jpg` перед монтажом перевести в PNG.
Копии в репозитории после замены путей целиком не прогонялись.

| Ассет V3 | Происхождение |
| --- | --- |
| `plates/now4k.jpg`, `then4k.jpg` | вымышленный мужчина, сгенерирован в ElevenLabs (аккаунт владельца), не реальный пациент; условия коммерческого использования по тарифу не проверялись |
| `plates/vo3.mp3` | Prince Nuri, ElevenLabs |
| Зубы, дёсны, нижняя челюсть | библиотека CK; генератор зубы не рисовал |

## Вступление V4 (`src/hook_v4/`)
Портреты и подход — из V3; новые: поза и путь резцов, материал эмали, прилегание десны, единая камера 1,3–4,2 с, титры, озвучка.
Порядок: `mouth.py` → `film4.py 1080 10 f4 39:150` → `sfx4.py` → `text4.cjs` → `edit4.py seq 0:150` → ffmpeg.
Проверка пути без пересечений — `path5.py`. Файл `CK_PATIENT_EP01_HOOK_TEST_V4.mp4` в git не хранится.
Портреты берутся из `src/hook_v3/plates/`, озвучка — `plates/vo4.mp3` (Prince Nuri). Копии в репозитории целиком не прогонялись.
