# PROJECT_ARCHITECTURE — устройство студии

## Принцип
**Наследие CK-BIOMECHANICS-3D — каноническое ядро.** Студия не копирует его, а подключает (submodule @ `344c4a0`) и
добавляет только недостающее: инженерные движки (элайнеры, аттачменты, кинематографический рендер, композитор, экспорт),
студийные реестры и рабочую среду. Причины:
1. Студийный репозиторий **публичный**, наследие — **приватное**: копирование выставило бы наружу voice_id, клинические
   материалы и непроверенные лицензии. Submodule виден только тем, у кого есть доступ к наследию.
2. Защищённые файлы наследия (`protected_paths.txt`, preflight) продолжают действовать без дублирования.
3. Одна истина: бренд, навыки, правила биомеханики правятся в одном месте.

## Структура (отличия от §9 задания обоснованы)

```
Ck-biomechaniks-studio/
├── CLAUDE.md, README.md
├── .claude/{skills, agents, commands}   22 навыка-симлинка + 4 новых, 3 агента, 3 команды
├── config/                              brand.json (палитра), dependencies.lock.json (все версии и хэши)
├── docs/                                23 постоянных документа (§29)
├── legacy/ck-biomechanics-3d/           submodule — ядро (ck-core, ck-assets, навыки, preflight, фильмы)
├── integrations/remotion-skills/        submodule (не активирован, см. LICENSE_REGISTRY)
├── engines/
│   ├── common/          пути, бренд, палитра
│   ├── dental-anatomy/  загрузка зубов наследия и dental-scope, системы координат, срезы, перемещения
│   ├── aligner/         оболочка каппы (SDF), обрезка, аттачменты, QC, несоответствие, посадка
│   ├── biomechanics/    стрелки сил, дуги моментов, ЦС, классификация движения, блок неверных изображений
│   ├── cinematic-render/ Blender: материалы, свет, камеры, анимация shape key
│   ├── typography/      HTML-композитор на ядре наследия (brand.js, caption.js, kinetic.js)
│   └── video-production/ кадры через Playwright, ffmpeg-экспорт и технический QC
├── assets/{third_party (не в git), quarantine}
├── scripts/             setup_env.sh, check_env.py, fetch_assets.sh, бенчмарки
├── tests/run_tests.py   тесты 00–15
├── projects/            benchmarks/ (спецификации), aligner-science/ (только план серии)
├── tools/node/          @gltf-transform/cli (lockfile)
└── outputs/             результаты тестов и бенчмарков (не в git, кроме отчётов)
```

Папки §9, которых нет как отдельных: `assets/anatomy`, `assets/appliances` (анатомия — в наследии и через fetch;
конструкции — процедурно в движках), `engines/storyboard`, `engines/audio`, `engines/scientific-qa` (выполняются ядром
наследия: шаблон STORYBOARD, `ck-voiceover` + `align_check.py`, `preflight.py`). Пустые папки «для вида» не созданы —
каждая существующая папка содержит работающий код или документ.

## Поток данных
```
ck-assets (наследие) ─┐                     ┌─ ck_forcesys (стрелки, моменты)
dental-scope (fetch) ─┴─ ck_anatomy ─ Tooth ┼─ ck_attachments ─ ck_aligner (SDF, QC, посадка)
                                            └────────────┬──────────────┘
                                          ck_scene (PLY → Blender, X,Y,Z → X,−Z,Y)
                                                  ▼
                                    ck_blender_render (Cycles CPU, AgX) → плашки PNG
                                                  ▼
                compositor.html (бренд наследия, кинетика, CK.state(t)) ← render_shot.cjs (Playwright)
                                                  ▼
                                    ck_export (ffmpeg, 2-проход, QC ffprobe) → MP4
```

## Единицы и системы координат
мм; череп/ряд: +X лево пациента, +Y верх, +Z вперёд. Зуб: начало у окклюзионного конца, +Y к апексу, +X дистально,
+Z вестибулярно; квадранты 1 и 3 зеркальны (det −1). dental-scope хранит в см (×10). Blender: (x, y, z) → (x, −z, y).

## Уровни достоверности сцены (из наследия)
ILLUSTRATIVE — схема; STATICS — посчитанная статика; SIMULATION — FEM с параметрами. Студийные движки сейчас дают
ILLUSTRATIVE (элайнер, аттачменты) и STATICS (результирующая сила/момент в `ck_forcesys`). FEM нет.
