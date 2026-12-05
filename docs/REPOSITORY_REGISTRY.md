# REPOSITORY_REGISTRY — аудит репозиториев (2026-12-04)

Машиночитаемый источник: [`config/dependencies.lock.json`](../config/dependencies.lock.json). Этот файл — человекочитаемая сводка.
Аудит выполнен фактически: список получен через `list_repos` облачной сессии (28 репозиториев аккаунта `ckadrsss-glitch`),
репозитории клонированы (приватные — после подключения к сессии, публичные — анонимно) и прочитаны.

**Исключён полностью:** `ckadrsss-glitch/splint-` — не клонировался, не читался, не используется.

## Статусы

CORE — основной инструмент · SUPPORT — вспомогательный · ASSET SOURCE — источник разрешённых ресурсов · REFERENCE — источник решений ·
OPTIONAL — дополнительная возможность · INCOMPATIBLE · UNAVAILABLE · LICENSE RESTRICTED.

## Проекты автора CK BIOMECHANICS

| Репозиторий | Видимость · коммит | Что внутри (проверено) | Статус · способ подключения |
| --- | --- | --- | --- |
| CK-BIOMECHANICS-3D | private · `344c4a0` | Единый проект наследия: CLAUDE.md, PROJECT_STANDARD v1.0, **22 навыка**, `ck-core` (Three.js r170, brand.js, kinetic.js, рендер/кодирование/сведение, Blender-пластины), `ck-assets` (28 зубов Z-Anatomy, зубной ряд), реестры, preflight. `tests/run_all.sh`: **21/21 PASS** в этой сессии | **CORE** · git submodule `legacy/ck-biomechanics-3d` (только чтение) |
| Models-of-human-anatomy (форк Z-Anatomy) | public · `0f806a8` | Z-Anatomy.zip, Z-Biomechanics.7z, готовые ролики ck-* (интрузия, торк, Jarabak, скелетные типы, торкующая дуга v2), 9 веток с роликами | **ASSET SOURCE** через наследие (уже извлечено в ck-assets); не подключён целиком (большие архивы, видео в истории) |
| brahes-or-align- | private · `4f59e8e` | Ролик «Брекеты или элайнеры?» 65 с, Three.js r170, светлая кремовая тема, финальный MP4, озвучка ElevenLabs | REFERENCE (наследие, только чтение) |
| movement-of-toth- | private · `16e9800` | Мультфильм 15 с, Three.js r180, шейдер среза ПДС, `endcard.js`, экспорт WebCodecs | REFERENCE (наследие) |
| canine- | private · `8a7ba3e` | Архив проекта Canine extrusion (Blender 4.2 пайплайн, процедурные OBJ брекета/трубки/винта); работа — в ветке `claude/ck-biomechanics-export-tkqbvt` | REFERENCE (наследие); пайплайн уже перенесён в `ck-core/blender` |
| marpe-go- | private · `93f8a93` | HYRAX vs MARPE 60 с, Three.js, шрифты Oswald + JetBrains Mono, логотип JPEG, русская озвучка | REFERENCE (наследие) — **не был в индексе наследия** |
| biorepair- | private · `d0fef64` | Ролик о зубной пасте/«биорепаре», GLB зуба и тюбика | REFERENCE; **GLB — в карантин** (происхождение моделей не задокументировано) |
| dist- | private · `ce0e666` | zip статической страницы Three.js + референсный MP4 < 11 МБ | REFERENCE |
| marpe-, marpe-post- | private | только README | пусто |
| **Rabbit-ck** | private · `2847173` | **Серия «Эластики»** (Part 1–4, Side Effects, + элайнеры) и Zoo Elastics Lab (EP01, EP02, Crossbite Trap): HTML Three.js 0.160, MP4, озвучка, PLAN.md с источниками | **REFERENCE** (аудит Phase 1, см. LEGACY_REPOSITORIES) |
| dog2- | private · `e334c76` | «Брекеты для собаки»: череп NIH 3D (CC0), Quaternius (CC0), реестр лицензий | REFERENCE |
| Animal-rabbit-2.0, Rabbit-animation-, Dog- | — | пустые | — |
| Timur-, na-zakate- | — | метаданные: личное видео / пустой README | не относятся к проекту, содержимое не переносилось |

## Новые внешние репозитории (форки владельца, где есть)

| Репозиторий | Форк владельца | Коммит | Назначение · реальные возможности | Лицензия код / ассеты | Статус · подключение |
| --- | --- | --- | --- | --- | --- |
| Yoosseph/dental-scope | **нет форка** (используется оригинал) | `0eb603b` | Анатомический атлас: 32 зуба, послойная анатомия (эмаль, дентин, цемент, ПДС, пульпа, каналы — *modeled*), десна, альвеолярные отростки, мыщелки, схематичные диски ВНЧС, нервы/сосуды; уровни происхождения source/derived/modeled/atlas/schematic | MIT / CC BY-SA 2.1 JP (+ CC BY-SA 4.0 для нервов) | **ASSET SOURCE (CORE для анатомии)** · `scripts/fetch_assets.sh` по коммиту, декодирование meshopt |
| organui/teeth-3d | да | `f2cfe96` | Просмотрщик 28 зубов BodyParts3D 4.3, образцовая проверка происхождения (SHA, концепты FMA) | MIT / CC BY-SA 2.1 JP | REFERENCE (дублирует ck-assets) |
| Z-Anatomy/Models-of-human-anatomy | да | `0f806a8` | см. выше | CC BY-SA 4.0 | ASSET SOURCE (через наследие) |
| carlmarco/dental-mesh-workbench | да | `c550f9c` | C++/WASM: half-edge, кривизна, бугры, геодезические, заполнение дыр, сегментация | MIT | OPTIONAL (обработка сканов, Phase 3) |
| torchesburn/odc_public | да | `99496cb` | Аддон Blender 2.7x (Open Dental CAD): установка брекетов, ортодонтические операции, библиотеки `.blend` | **нет файла лицензии** | **LICENSE RESTRICTED** — только как справка; `.blend`-библиотеки не использовать |
| mikedh/trimesh | да | `28802bd` | Геометрия мешей | MIT | **CORE** · pip `trimesh==5.2.2` (форк не нужен) |
| ahujasid/mcp-for-blender | да | `b66b871` | MCP-сервер + аддон Blender для управления GUI-Blender из ИИ-клиента | GPL-3.0 | OPTIONAL · **UNAVAILABLE в облаке** (нужен GUI Blender на компьютере владельца) |
| DLR-RM/BlenderProc | да | `76bd8b8` | Генерация синтетических датасетов; скачивает собственный Blender | GPL-3.0 | INCOMPATIBLE (сейчас): blender.org заблокирован, задачи покрывает bpy |
| mrdoob/three.js | **нет форка** | `d311a56` | WebGL-движок | MIT | **CORE** · вендорная r170 в ядре наследия (не обновлять без причины) |
| remotion-dev/remotion | да | `341924f` | Видео на React | Remotion License (бесплатно: физлица, ≤ 3 сотрудников, некоммерческие) | OPTIONAL / LICENSE RESTRICTED · не установлен |
| motion-canvas/motion-canvas | да | `7b91435` | Анимации на TS/canvas | MIT | REFERENCE (дублирует пайплайн) |
| ManimCommunity/manim | да | `637c86f` | Математические 2D-анимации (Python) | MIT | OPTIONAL — кандидат для ТРГ |
| remotion-dev/skills | **нет форка** | `10b5cd0` | Agent Skills для Remotion | файла лицензии нет | OPTIONAL · submodule `integrations/remotion-skills`, **не активирован** |

## Что требует действия владельца

См. `docs/PROJECT_ROADMAP.md` → «Действия владельца». Кратко: форк dental-scope (по желанию), решение по Remotion-лицензии,
решение по 7 непроверенным репозиториям, лицензия odc_public (если нужна библиотека брекетов).
