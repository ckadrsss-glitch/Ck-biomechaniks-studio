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
| ВНЧС слева: сечение, двояковогнутый диск, кинематика открывания с репозицией (TMJ LAB EP01) | `projects/tmj-lab/2026-12-22-ep01-when-do-we-need-a-splint/tools/build_joint.py` | ILLUSTRATIVE; производное Z-Anatomy, CC BY-SA 4.0 |
| ВНЧС на всю ширину, оба сустава: диск, полости, капсула, ретродискальная ткань, прикрепления, связка, мышцы, единый риг `opening` (GNATHOLOGY LAB EP01); `TMJ_MASTER.blend` собирается `build_blend.py` | `projects/gnathology-lab/2026-12-26-ep01-tmj-anatomy-biomechanics/tools/` | ILLUSTRATIVE; утверждено владельцем 2026-12-27; производное Z-Anatomy, CC BY-SA 4.0 |
| Стабилизационный сплинт верхней челюсти, 14 зубов | там же, `tools/build_splint.py` | ILLUSTRATIVE; производное Z-Anatomy, CC BY-SA 4.0 |
| Векторы сил, дуги моментов, маркеры ЦС, пунктир траектории | `engines/biomechanics/ck_forcesys.py` | ILLUSTRATIVE / STATICS |
| Брекеты, трубки, дуги, кантилеверы | наследие: `ck-bracket-system`, `ck-cantilever-system`, `ck-orthodontic-wire`, `ck-core/tools/appliance_check.py` | по навыкам наследия |

## Конструкции — пробелы
Hyrax, MARPE, MSE, лицевая маска, мини-винты как 3D-модели — **нет** в студии (есть процедурные OBJ винта/брекета/трубки
в архиве canine- и Three.js-модели в marpe-go-: требуют переноса и проверки, Phase 2). Проверка происхождения и
геометрии Phase 1 — `docs/APPLIANCE_PROVENANCE_PHASE1.md` (новые модели не создавались).

## Карантин
`assets/quarantine/README.md`: biorepair- GLB (происхождение неизвестно), odc_public `.blend` (нет лицензии). В студию не копируются.

## Хранение
Сторонние ассеты в git не кладутся: `scripts/fetch_assets.sh` скачивает их по коммиту из `config/dependencies.lock.json`
в `assets/third_party/` (в `.gitignore`). MP4 и большие файлы — вне git (рекомендация наследия: GitHub Releases).
