# EP01 RECIPROCAL SPACE CLOSURE — прогресс (для продолжения без повторного анализа)

## Найдено и переиспользовано
- WIRE LAB EP01 (T-loop) — ветка `claude/affectionate-davinci-hip625` студии (не слита в main). Движок `engines/wire-lab/`
  взят из неё **без изменений** (`git checkout <ветка> -- engines/wire-lab`). Прошлые версии ролика не трогаются.
- Геометрия петли и преактивация — из WIRE LAB V6 (симметричная 7 × 10, ножки 5/5, кривизна Viecilli & Freitas 2018 Fig 2,
  симметризована): `assets/tloop.json`.
- `src/mech.js` — копия `projects/wire-lab/2026-12-14-ep01-t-loop-v8/src/mech.js` (та же плоская эластика).
- Зубы: `legacy/ck-biomechanics-3d/ck-assets/anatomy/teeth/zanatomy/*/tooth.glb` (calibrated, Wheeler means);
  ориентации осей — из `dentition/zanatomy/manifest.json` (скелет Z-Anatomy), выровнены по окклюзионной плоскости.
- Рендер: Three.js + `legacy/ck-biomechanics-3d/ck-core/tools/render.cjs --root <studio>` (как WIRE LAB).

## Этапы
1. [x] Расчётная проверка механики: `tools/mech_precheck.mjs` → `docs/qa/mech_precheck.json`
   (центр: Mα/Mβ 0.97, Fy/Fx 0.011; петля к фронту: Mα/Mβ 3.0 и экструзия резцов; к молярам — наоборот;
   деактивация: F ↓, M/F ↑).
2. [ ] 3D сцена + film.js (сцены 1–7)
3. [ ] Контрольные кадры + QA геометрии
4. [ ] Финальный рендер, экспорт, документы
