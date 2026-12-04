# PRODUCTION_PIPELINE — от темы до публикации

20 этапов. Колонка «Чем» — реальный инструмент; «в наследии» значит, что этап выполняет ядро CK-BIOMECHANICS-3D.

| # | Этап | Чем | Выход |
| --- | --- | --- | --- |
| 1 | Тема и маршрутизация | `ck-project-manager` (наследие, topic routing) | тема, раздел, связанные навыки |
| 2 | Научный обзор | `ck-scientific-validation`, агент `ck-evidence-researcher` | `scientific_review.md` с проверенными источниками |
| 3 | Клиническая логика | `ck-orthodontic-biomechanics`, `ck_forcesys.classify_movement / assert_depiction` | система сил, уровень сцены |
| 4 | Хук | `ck-triple-hook`, `HOOK_LIBRARY.md` | формула + 3 варианта |
| 5 | Сценарий | `ck-scriptwriting` | текст RU (EN — отдельно) |
| 6 | Storyboard | шаблон `films/_template/docs/STORYBOARD.md` (наследие) | кадры по времени |
| 7 | Проверка сценария | агент `ck-clinical-reviewer` | замечания до производства |
| 8 | Озвучка | `ck-voiceover` (ElevenLabs, голос автора) | WAV + Scribe-тайминги слов |
| 9 | Анатомия | `ck_anatomy` (ck-assets / dental-scope) | меши в мм |
| 10 | Конструкции | `ck_aligner`, `ck_attachments`, навыки брекетов/дуг (наследие) | меши + QC |
| 11 | Силы и моменты | `ck_forcesys` | стрелки, дуги, ЦС |
| 12 | Стоп-кадры и QA | `ck_scene.render` (стоп-кадры), агент `ck-visual-qc` | контрольные кадры до анимации |
| 13 | 3D-анимация | `ck_blender_render` (location/scale/shape keys) | плашки PNG |
| 14 | Типографика | `compositor.html` + `kinetic.js` наследия, тайминги из Scribe | спецификация ролика |
| 15 | Сборка кадров | `render_shot.cjs` (Playwright) | кадры 1080×1920 |
| 16 | Звук | ffmpeg (озвучка + процедурные SFX наследия) | дорожка AAC |
| 17 | Экспорт | `ck_export.encode` (master / reels ≤ 25 МБ / compact ≤ 10 МБ) | MP4 |
| 18 | Технический QC | `ck_export.probe`, `preflight.py` (наследие: ворота перед финальным рендером) | отчёт QC |
| 19 | Финальная проверка | агенты clinical-reviewer + visual-qc, утверждение автора | approve |
| 20 | Публикация и учёт | `ck-instagram-publishing`; строка в `CONTENT_REGISTRY.md` | пост, атрибуция, аналитика 24 ч / 7 дн |

## Известный разрыв
`start_film.py` наследия создаёт папку ролика **внутри наследия** (`films/`). Для студии нужен адаптер, создающий ролик в
`projects/<serия>/<ролик>/` с тем же `film.json` и вызывающий preflight наследия. Это задача следующей фазы; до неё
производство ролика не начинается (Episode 01 не запущен — по заданию).

## Сейчас проверено end-to-end
Этапы 9–15, 17–18 — Benchmark G (6 с: анатомия → каппа → посадка → Blender → композитор → MP4 → probe).
Этап 8 (озвучка) — не вызывался (платный сервис, нужен голос автора); синхронизация проверена тональным треком (Тест 14).
