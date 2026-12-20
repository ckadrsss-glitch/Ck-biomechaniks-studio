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

## Адаптер студии (Phase 1 §11) — разрыв закрыт
`scripts/ck_project.py` (только stdlib, `python3 -I`):
```bash
python3 -I scripts/ck_project.py new "<тема>" --series <серия> --slug <slug> --title "<Название>"   # этапы 1, 6 (шаблон)
python3 -I scripts/ck_project.py preflight projects/<серия>/<дата>-<slug>                          # этап 18 (ворота ядра)
python3 -I scripts/ck_project.py retention projects/<серия>/<дата>-<slug>                          # удержание (ядро)
python3 -I scripts/ck_project.py restore   projects/<серия>/<дата>-<slug>                          # свежий клон
python3 -I scripts/ck_project.py export <frames_dir> <out.mp4>                                     # этап 17
```
Импортирует route.py, start_film.slugify, preflight.py, retention.py ядра; копирует `films/_template` ядра в
`projects/<серия>/`; ядро не пишет (CONTENT_REGISTRY → `projects/CONTENT_REGISTRY_STUDIO.md`; байткод не пишется).
В git — только документы, написанные студией (публичный репозиторий; шаблон ядра восстанавливает `restore`).
Проверено: Episode 01 создан адаптером; preflight в рабочей копии и в свежем клоне дал одинаковый результат (наука,
биомеханика, удержание PASS; анатомия, конструкции, QA FAIL — честно: нет отчётов геометрии и отметок QA, производства не было).

## Сейчас проверено end-to-end
Этапы 9–15, 17–18 — V2-I (9 с: анатомия → каппа по плану → геометрическая посадка → Blender → композитор → MP4 → probe).
Этап 8 — один тестовый дубль Принца Нури (V2-K): тайминги слов из ответа ElevenLabs, синхронизация измерена на MP4.

## Финальный рендер нового ролика (с 2026-12-20)
```bash
bash scripts/final_render.sh projects/<серия>/<дата>-<slug> <frames_dir> <out.mp4> <audio.m4a> [workers]
```
Только после подтверждения автора. Сначала preflight ядра (наука, биомеханика, анатомия, геометрия, удержание и все
подтверждённые правила автора по темам ролика); при FAIL не рендерится ни один кадр. Правило вне своей биомеханической
области отмечается в QA ролика `N/A: <причина>`, а не пропускается. Готовые ролики этим скриптом не перерендериваются.
CI студии (`.github/workflows/ci.yml`) на каждый PR: локальные проверки; с секретом `CK_CORE_TOKEN` — также тесты 00 и 16.

