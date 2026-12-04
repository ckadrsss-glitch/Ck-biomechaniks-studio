# LICENSE_REGISTRY — лицензии кода и ассетов

Лицензия кода и лицензия моделей проверяются **раздельно**. Это не юридическая консультация; спорные пункты помечены.

## Ассеты (модели)

| Источник | Лицензия | Коммерческое использование | Атрибуция (обязательна) | ShareAlike |
| --- | --- | --- | --- | --- |
| ck-assets (наследие): 28 зубов Z-Anatomy | CC BY-SA 4.0 (из BodyParts3D CC BY-SA 2.1 JP) | да | «Tooth models: Z-Anatomy (CC BY-SA 4.0), derived from BodyParts3D © DBCLS (CC BY-SA 2.1 JP).» | производные модели — под той же лицензией |
| dental-scope: зубы, слои, десна, кость, ВНЧС | CC BY-SA 2.1 JP | да | «BodyParts3D, © The Database Center for Life Science licensed under CC Attribution-Share Alike 2.1 Japan. Adapted by Dental Scope contributors and CK BIOMECHANICS.» | да |
| dental-scope: neurovascular.glb | CC BY-SA 4.0 (Z-Anatomy) | да | + «Z-Anatomy (CC BY-SA 4.0)» | да |
| teeth-3d: teeth.glb | CC BY-SA 2.1 JP | да | BodyParts3D © DBCLS, adapted by OrganUI | да |
| odc_public: `.blend`-библиотеки брекетов/зубов | **не указана** | **нет** (все права защищены по умолчанию) | — | — |
| biorepair-: human-tooth-light.glb, toothpaste-tube-capped.glb | **неизвестна** | **карантин** | — | — |
| Процедурная геометрия студии (элайнеры, аттачменты, стрелки) | собственная работа | да | — | производные от CC BY-SA зубов (напр. каппа по форме ряда) — консервативно считать производными |

**ShareAlike и готовое видео:** влияет ли SA на лицензию финального ролика — вопрос юриста (так же отмечено в наследии).
Практика: атрибуция в описании каждого ролика, где показаны модели (генерирует `ck_assets.py catalog` наследия → `ck-assets/ATTRIBUTION.md`).

## Программы и библиотеки

| Компонент | Лицензия | Используем как | Ограничения |
| --- | --- | --- | --- |
| Three.js r170 | MIT | вендорная копия в наследии | сохранять LICENSE |
| trimesh, numpy, scipy, pyvista/VTK, manifold3d | MIT / BSD / Apache-2.0 | pip-пакеты | — |
| Blender / bpy 4.2 | GPL-2.0+ | вызываем как программу/модуль | наши скрипты не распространяются вместе с Blender — ограничений для видео нет |
| mcp-for-blender, BlenderProc | GPL-3.0 | не встроены | при встраивании кода — GPL |
| @gltf-transform/cli | MIT | декодер ассетов | — |
| Playwright / Chromium | Apache-2.0 / BSD | рендер кадров | — |
| FFmpeg (libx264) | GPL (сборка Ubuntu) | системная программа | — |
| Remotion | Remotion License | **не установлен** | бесплатно только для физлица / компании ≤ 3 сотрудников / некоммерческой организации; иначе — платная лицензия. **Нужно решение владельца** |
| remotion-dev/skills | файла лицензии нет | submodule, не активирован | не распространять содержимое |
| Manim, Motion Canvas, dental-mesh-workbench | MIT | не установлены | — |
| Шрифты Montserrat, Inter (наследие) | SIL OFL 1.1 | через пути наследия | — |
| Шрифты Oswald, JetBrains Mono (marpe-go-) | OFL | не используются студией | — |

## Аудио
Озвучка — ElevenLabs (аккаунт владельца, условия ElevenLabs). Музыка/SFX наследия — процедурные (генерируются в роликах).
Сторонние треки без подтверждённых прав не используются.
