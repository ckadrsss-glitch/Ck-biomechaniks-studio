# ASSET_REGISTRY — ресурсы студии

Правило: сначала искать в реестре, потом создавать (наследие: `ck-asset-management`). Анатомия — только из источников ниже;
условные модели помечаются `schematic`, производные — `derived`, смоделированные — `modeled`.

## Анатомия

| ID | Что | Источник · путь | Уровень | Статус проверки |
| --- | --- | --- | --- | --- |
| AN-T28 | 28 зубов (11–17, 21–27, 31–37, 41–47), calibrated + specimen, CEJ-оценка | наследие `ck-assets/anatomy/teeth/zanatomy/<FDI>/` | source (Z-Anatomy) | PASS / REVIEW по манифесту (14, 15, 24, 25, 37, 47 — REVIEW); **зубы по умолчанию с Phase 1.1** (`ck_anatomy.DEFAULT_TEETH`), регистрация в кадр DS по дугам |
| AN-DENT | Зубной ряд 28 зубов в системе черепа | наследие `ck-assets/anatomy/dentition/zanatomy/dentition.glb` | source | PASS |
| DS-T32 | 32 зуба (18, 28, 38, 48 — **derived** копии вторых моляров) | dental-scope `core.glb` → `assets/third_party/dental-scope/decoded/` | source / derived | загружаются, водонепроницаемы (Тест 02) |
| DS-LAYERS | Слои каждого зуба: эмаль, дентин коронки/корня, цемент, ПДС, пульпа, каналы | dental-scope `teeth/tooth-<FDI>.glb` | **modeled** (приблизительно) | водонепроницаемы, размеры правдоподобны (Тест 05) |
| DS-GING | Десна верх/низ | dental-scope `core.glb` | source + derived (дистальные валики) | водонепроницаемы |
| DS-BONE | Альвеолярные отростки (4 мм вокруг корней), тело нижней челюсти, верхняя челюсть | dental-scope | derived; **открытые меши** (срез без крышки) | — |
| DS-TMJ | Мыщелки, суставные ямки | dental-scope | derived | — |
| DS-DISC | Суставные диски | dental-scope (`context.glb`) | **schematic** | ожидает экспертной проверки (по данным источника) |
| — | Жевательные мышцы | **нет источника** в проверенных репозиториях | — | MISSING |
| — | Кортикальная/губчатая кость раздельно | нет (только оболочка альвеолярного отростка) | — | MISSING |

Система координат обоих источников совпадает: мм, +X — лево пациента, +Y — верх, +Z — вперёд (проверено по положению 11/21/16/41).
Атласные модели — один образец, не пациент и не идеальная окклюзия.

## Процедурные (генерируются движками, не хранятся)

| Что | Движок | Уровень |
| --- | --- | --- |
| Элайнер (оболочка, обрезка прямая/по десне, карманы) | `engines/aligner/ck_aligner.py` | ILLUSTRATIVE |
| Аттачменты: горизонтальный/вертикальный прямоугольный, скошенный, эллипсоидный, комбинированный, парные | `engines/aligner/ck_attachments.py` | ILLUSTRATIVE (размеры по умолчанию) |
| Векторы сил, дуги моментов, маркеры ЦС, пунктир траектории | `engines/biomechanics/ck_forcesys.py` | ILLUSTRATIVE / STATICS |
| Брекеты, трубки, дуги, кантилеверы | наследие: `ck-bracket-system`, `ck-cantilever-system`, `ck-orthodontic-wire`, `ck-core/tools/appliance_check.py` | по навыкам наследия |

## Инструменты

| ID | Что | Источник · путь | Уровень | Статус проверки |
| --- | --- | --- | --- | --- |
| IN-TWEED | Щипцы Tweed для изгибов дуги, две половины с общим шарниром | STL автора → `assets/instruments/ck-tweed-pliers/` (README, `prep.py`, `rig.json`); движок `engines/wire-lab/tweed_stl.js` | source (автор) | вершины = исходный STL; захват и контакт с дугой — QA EP06 V3 |
| IN-TURRET | Arch forming turret: барабан с 8 пазами, вал, две рукоятки, стержень | STL автора v1 → `assets/instruments/ck-turret/` (README, `prep.py`, `turret.glb`) | source (автор) | пазы измерены (README); дно 0°; QA EP07 — 0 проникновений дуги |

## Конструкции — пробелы
Hyrax, MARPE, MSE, лицевая маска, мини-винты как 3D-модели — **нет** в студии (есть процедурные OBJ винта/брекета/трубки
в архиве canine- и Three.js-модели в marpe-go-: требуют переноса и проверки, Phase 2). Проверка происхождения и
геометрии Phase 1 — `docs/APPLIANCE_PROVENANCE_PHASE1.md` (новые модели не создавались).

## Карантин
`assets/quarantine/README.md`: biorepair- GLB (происхождение неизвестно), odc_public `.blend` (нет лицензии). В студию не копируются.

## Хранение
Сторонние ассеты в git не кладутся: `scripts/fetch_assets.sh` скачивает их по коммиту из `config/dependencies.lock.json`
в `assets/third_party/` (в `.gitignore`). MP4 и большие файлы — вне git (рекомендация наследия: GitHub Releases).
