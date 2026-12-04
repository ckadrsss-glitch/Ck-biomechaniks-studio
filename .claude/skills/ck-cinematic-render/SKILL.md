---
name: ck-cinematic-render
description: Use for photoreal CK BIOMECHANICS stills or short Blender animations rendered headless in the cloud (bpy 4.2, Cycles CPU) - material library, graphite/pearl light rigs, cameras, macro and section shots, plates composited with the legacy brand kit.
---

# ck-cinematic-render — фотореалистичные кадры Blender (студия)

Дополняет навыки наследия: `ck-blender-workflow` (пластины из запечённой Three.js-сцены ролика) и `ck-rendering`
(порядок стоп-кадры → черновой → финальный). Этот навык — прямой рендер сцен из движков студии.

## Назначение
Макросъёмка, анатомические срезы, сравнительные сцены, бенчмарки визуального стандарта; короткие анимации (≤ 10 с).

## Условия применения
Нужен фотореализм (эмаль, десна, прозрачный полимер, металл), которого нет в Three.js-пайплайне ролика.
Основной монтаж роликов остаётся в детерминированном Three.js-пайплайне наследия (`ck-threejs-workflow`).

## Входные данные
Меши из движков (`ck_anatomy`, `ck_aligner`, `ck_forcesys`) в системе CK (мм; +X лево пациента, +Y верх, +Z вперёд).

## Рабочий процесс
1. `sc = ck_scene.Scene("name")`; `sc.add(mesh, "natural_enamel" | "gingiva" | "clear_aligner_polymer" | ...)`.
2. `sc.render(out, camera_loc, target, lens_mm, lighting="graphite"|"pearl", resolution, samples)` — PNG RGBA.
   Для анимации — `animation={"frame_count", "fps", "keys": [...]}` (location / scale / shape key).
3. Композитинг с брендом: спецификация для `engines/typography/compositor.html` → `render_shot.cjs` (фон, верхняя надпись, типографика из ядра наследия).
4. Сначала черновик (540×960, 16–32 spp), утверждение, потом 1080×1920.

## Используемые инструменты
`engines/cinematic-render/ck_scene.py` (Python 3.10+), `ck_blender_render.py` (`.venv-blender`, bpy 4.2, Python 3.11).
Материалы: Natural Enamel, Dentin, Cementum, Pulp, PDL, Gingiva, Cortical/Trabecular Bone, Clear Aligner Polymer,
Composite Attachment, Stainless Steel, Titanium, Elastic Rubber, semantic (векторы), ghost (план).

## Ограничения
- В облаке нет GPU: Cycles CPU. 1080×1920 с прозрачным полимером ≈ 2–4 мин на кадр (4 потока) — анимации рендерить черновыми пластинами, финал — на машине автора или с GPU.
- Значения материалов — look development, не измеренные оптические константы.
- Никакого чрезмерного свечения, bloom и «пластика» (BRAND_GUIDE наследия).

## Критерии качества
Экспозиция без пересветов эмали; объект не перекрыт текстом (нижняя треть свободна или текст вне анатомии);
безопасные зоны Reels (сверху 200, снизу 360, справа 150 px); полимер читается как прозрачная оболочка.

## Ожидаемый результат
`plate.png` (RGBA) + композит `final.png` / кадры для монтажа; JSON сцены рядом (`outputs/_scenes/<name>/scene.json`) для воспроизведения.
