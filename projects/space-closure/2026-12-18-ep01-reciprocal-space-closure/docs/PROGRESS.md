# EP01 RECIPROCAL SPACE CLOSURE — прогресс (для продолжения без повторного анализа)

## Найдено и переиспользовано
- WIRE LAB EP01 (T-loop) — ветка `claude/affectionate-davinci-hip625` студии (не слита в main). Движок `engines/wire-lab/`
  взят из неё **без изменений**. Прошлые версии ролика не трогаются.
- Геометрия петли и преактивация — из WIRE LAB V6 (симметричная 7 × 10, ножки 5/5): `assets/tloop.json`.
- `src/mech.js` — копия `projects/wire-lab/2026-12-14-ep01-t-loop-v8/src/mech.js` (та же плоская эластика).
- Зубы: `legacy/ck-biomechanics-3d/ck-assets/anatomy/teeth/zanatomy/*/tooth.glb`; оси — манифест зубного ряда.
- Рендер: `legacy/ck-biomechanics-3d/ck-core/tools/render.cjs --root <studio>` + `encode.sh`.

## Этапы
1. [x] Расчётная проверка механики: `tools/mech_precheck.mjs` → `docs/qa/mech_precheck.json`.
2. [x] 3D нижняя дуга (`src/arch.js`), сегменты, две центрированные T-петли (эластика), сцены 1–7 (`src/film.js`).
3. [x] Стоп-кадры + QA геометрии (`tools/stills.cjs`, `tools/qa.cjs`) — 0 пересечений; см. `docs/QA.md`.
4. [x] Финальный рендер 1620 кадров (8,7 мин, SwiftShader) → MP4 20,1 МБ; документы MECHANICS / ASSUMPTIONS / QA.
5. [x] Blender: `tools/export_state.cjs` (точные меши фильма в 6 ключевых моментах + камеры) →
   `blender/make_blend.py` (bpy 4.2) → `outputs/space-closure/CK_BIOMECHANICS_EP01_RECIPROCAL_SPACE_CLOSURE.blend`
   (вне git; 6 коллекций S01/S02/S04/S05/S06/S07, камеры фильма, Cycles; тестовый рендер прошёл). Это **редактируемый
   снимок**, а не анимация: источник истины ролика — `src/*.js`. Оверлеи (стрелки, подписи) — 2D, в .blend их нет.

## Команды воспроизведения (из корня студии)
```bash
node legacy/ck-biomechanics-3d/ck-core/tools/render.cjs projects/space-closure/2026-12-18-ep01-reciprocal-space-closure <frames> 4 --root .
ffmpeg -f lavfi -i anullsrc=r=48000:cl=stereo -t 54 -c:a aac silence.m4a
bash legacy/ck-biomechanics-3d/ck-core/tools/encode.sh <frames> outputs/space-closure/CK_BIOMECHANICS_EP01_RECIPROCAL_SPACE_CLOSURE_FINAL.mp4 silence.m4a 54
node projects/space-closure/2026-12-18-ep01-reciprocal-space-closure/tools/qa.cjs          # QA геометрии
node projects/space-closure/2026-12-18-ep01-reciprocal-space-closure/tools/stills.cjs <dir> 2 11.5 31 37 45   # стоп-кадры
node projects/space-closure/2026-12-18-ep01-reciprocal-space-closure/tools/export_state.cjs <stateDir>
.venv-blender/bin/python projects/space-closure/2026-12-18-ep01-reciprocal-space-closure/blender/make_blend.py <stateDir> <out.blend>
```

## Открытые вопросы автору
- Имя соавтора для концовки (`COAUTHOR` в `src/timeline.js`, сейчас null).
- Статья «The centered T-loop: a new way of preactivation» и лекции «Биомеханика» 6/12/15 не открыты — сверка за автором.
- Палитра: бирюза брифа #2DE2D0 vs синий ядра #2478C7 — использован бриф.
- ЦС схематичный (40 % корня от CEJ); высоты брекетов — DESIGN (`docs/ASSUMPTIONS.md`).
