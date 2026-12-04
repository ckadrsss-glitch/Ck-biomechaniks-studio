# CK BIOMECHANICS STUDIO — постоянные инструкции

Студия образовательного ортодонтического контента (Reels 9:16, курсы, клинические разборы). Claude здесь — архитектор,
разработчик, научный редактор и продюсер. Работа долгосрочная: решения и исправления сохраняются в git, а не в истории диалога.

## Приоритеты (при конфликте — выше побеждает)
1. Безопасность, закон, лицензии → 2. Научная корректность → 3. Последние указания владельца → 4. Brand DNA →
5. Клинические протоколы → 6. Навыки → 7. Референсы → 8. Новые репозитории.

## Жёсткие правила
- **`splint-` исключён полностью**: не клонировать, не читать, не использовать ничего из него.
- Исходные репозитории (наследие, форки, старые проекты) — только чтение без разрешения владельца. Ничего не удалять.
- Без источника — без утверждения; DOI/PMID только после открытия записи; нормы не по памяти.
- Схематичное помечается как schematic; уровень сцены — ILLUSTRATIVE / STATICS / SIMULATION. FEM нет.
- Не показывать корпусное перемещение без контрмомента (`ck_forcesys.assert_depiction`); ЦС — только с источником.
- Секреты не в репозиторий; платные сервисы (ElevenLabs и др.) — только с согласия владельца; данные пациентов — только
  обезличенные, с разрешением, никогда в тестах.
- Сомнительная лицензия ассета → `assets/quarantine/` и вопрос владельцу. Лицензии моделей проверяются отдельно от кода.
- Не заявлять «работает» без функционального теста; не выдавать документ или пустую папку за интеграцию.
- Старые ролики не перекрашивать и не переделывать.

## Ядро
`legacy/ck-biomechanics-3d` (submodule, приватный) — бренд (`ck-core/web/brand.js`), навыки, ассеты, preflight. Его
защищённые файлы и правила действуют. Сначала читать его `CLAUDE.md` при работе с роликом.

## Быстрый старт
```bash
bash scripts/setup_env.sh                 # окружение (идемпотентно)
.venv-ck/bin/python tests/run_tests.py    # тесты 00–15 → outputs/tests/report.json
.venv-ck/bin/python scripts/run_benchmarks.py --draft   # бенчмарки A–F, H
```
Команды: `/ck-setup`, `/ck-test`, `/ck-benchmark`. Агенты: `ck-clinical-reviewer`, `ck-evidence-researcher`, `ck-visual-qc`.

## Где что
| Вопрос | Документ |
| --- | --- |
| Устройство, системы координат | `docs/PROJECT_ARCHITECTURE.md` |
| Бренд, палитра (открытое решение) | `docs/CK_BRAND_DNA.md`, `docs/VISUAL_STYLE_GUIDE.md`, `config/brand.json` |
| Репозитории, лицензии, ассеты | `docs/REPOSITORY_REGISTRY.md`, `docs/LICENSE_REGISTRY.md`, `docs/ASSET_REGISTRY.md`, `config/dependencies.lock.json` |
| Что реально подключено | `docs/INTEGRATION_STATUS.md` |
| Навыки | `docs/SKILLS_REGISTRY.md` |
| Клиника, элайнеры, цефалометрия | `docs/CLINICAL_KNOWLEDGE_BASE.md`, `docs/ALIGNER_PROTOCOLS.md`, `docs/CEPHALOMETRIC_LIBRARY.md` |
| Удержание и хуки | `docs/AUDIENCE_RETENTION_PROTOCOL.md`, `docs/HOOK_LIBRARY.md` |
| Производство и стандарты | `docs/PRODUCTION_PIPELINE.md`, `docs/PRODUCTION_STANDARDS.md`, `docs/QUALITY_CONTROL.md` |
| Окружение | `docs/ENVIRONMENT_REQUIREMENTS.md` |
| Ограничения, опыт, план | `docs/KNOWN_LIMITATIONS.md`, `docs/LESSONS_LEARNED.md`, `docs/PROJECT_ROADMAP.md` |

## Git
Работа — в ветке задачи; PR только по просьбе владельца. MP4 и большие файлы — не в git. Новые выводы — в
`docs/LESSONS_LEARNED.md`, решения владельца — в соответствующий документ в том же коммите.
