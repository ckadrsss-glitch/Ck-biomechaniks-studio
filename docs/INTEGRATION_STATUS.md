# INTEGRATION_STATUS — что подключено на самом деле

Критерий «интегрировано»: компонент закреплён по версии/коммиту **и** вызывается кодом студии, **и** это проверено тестом.
Только документ или пустая папка — не интеграция.

## Интегрировано и проверено

| Компонент | Способ | Версия / коммит | Кто вызывает | Проверка |
| --- | --- | --- | --- | --- |
| CK-BIOMECHANICS-3D (ядро) | git submodule `legacy/ck-biomechanics-3d` | `344c4a0` | `ck_common.LEGACY`; ck-assets → `ck_anatomy`; brand.js / caption.js / kinetic.js / ease.js → композитор; шрифты | Тест 00 (21/21), 01, 02, 12, 13 |
| 22 навыка наследия | симлинки `.claude/skills/*` → submodule | `344c4a0` | Claude Code | загружаются (SKILL.md читаются по ссылке) |
| dental-scope (ассеты) | `scripts/fetch_assets.sh` (sparse, по коммиту) + `gltf-transform dequantize` | `0eb603b` | `ck_anatomy.load_layered_tooth / load_ds_context` | Тесты 02, 04, 05 |
| trimesh, numpy, scipy, manifold3d, pyvista | pip, пины наследия | 5.2.2 / 2.5.3 / 1.18.1 / 3.5.5 / 0.49.3 | все движки | Тесты 01–11 |
| Blender (bpy) | pip в `.venv-blender` (Py 3.11) | 4.2.0 | `ck_scene.render` → `ck_blender_render.py` (подпроцесс) | Тест 04, бенчмарки A–G |
| @gltf-transform/cli | npm, lockfile | 4.5.0 | `fetch_assets.sh` | 35 GLB декодированы |
| Playwright + Chromium | предустановлен | Chromium 158 | `render_shot.cjs` | Тесты 12–14 |
| Open3D | pip в `.venv-o3d` (Python 3.11) | 0.19.0 | `projects/MARPE_DIGITAL_PLANNING/scripts/register.py`, `contact_check.py` | MARPE: RANSAC fitness 0.993, ICP RMSE 0.099 мм; контактная проверка |
| FFmpeg | система | libx264 + aac | `ck_export` | Тесты 14, 15 |
| preflight / route / retention ядра | импорт из submodule (`scripts/ck_project.py`), без копий | `344c4a0` | адаптер студии | Episode 01: preflight в рабочей копии и в свежем клоне |
| ElevenLabs (Принц Нури, eleven_multilingual_v2) | MCP-коннектор владельца | — | вручную, по разрешению владельца | V2-K: 1 дубль, 55 кредитов; Ep01 (Phase 1.1): 1 дубль 47.7 с, 769 кредитов из квоты подписки; Ep01 v3: 1 дубль 59.1 с, 959 кредитов (остаток квоты до генерации 73 386); голос выбран из `creative_list_voices` |

## Подключено, не активировано (сознательно)

| Компонент | Способ | Почему не активирован |
| --- | --- | --- |
| remotion-dev/skills | submodule `integrations/remotion-skills` @ `10b5cd0` | Remotion не принят до решения по лицензии; нет файла лицензии у самих навыков |

## Оценено, не подключено

| Репозиторий | Статус | Причина |
| --- | --- | --- |
| Remotion | LICENSE RESTRICTED | условная бесплатность (физлица/≤3 сотрудника/некоммерческие) — решение владельца |
| Motion Canvas, Manim | OPTIONAL | задачи покрывает композитор на ядре наследия; второй движок типографики размоет бренд |
| mcp-for-blender | UNAVAILABLE (облако) | нужен GUI Blender на компьютере владельца; GPL-3.0. MARPE: вместо него bpy 4.2 headless (`build_blend.py`) |
| BDENTAL4D, SlicerAutomatedDentalTools | NOT APPLICABLE (MARPE) | нужны DICOM/КЛКТ-объёмы; в случае MARPE были только JPEG-скриншоты КЛКТ |
| BlenderProc | INCOMPATIBLE сейчас | скачивает свой Blender с заблокированного blender.org |
| dental-mesh-workbench | OPTIONAL | нужен для обработки сканов пациентов (Phase 3+) |
| odc_public | LICENSE RESTRICTED | нет лицензии |
| teeth-3d, Models-of-human-anatomy | ASSET SOURCE через наследие | уже извлечены в ck-assets |
| Three.js | через наследие | вендорная копия r170 в ck-core |

## Не изменялось
Ни один исходный репозиторий (наследие, форки, старые проекты) не изменялся: все клоны — только чтение; тесты
наследия выполнены на временной копии. `splint-` — исключён полностью.
