---
name: ck-studio-operations
description: Use when setting up or updating the CK BIOMECHANICS STUDIO environment, adding or auditing a repository, asset source or dependency, checking licences, running the studio test suite, or deciding where a new file belongs in the studio architecture.
---

# ck-studio-operations — эксплуатация студии

## Назначение
Воспроизводимая установка, реестр зависимостей и лицензий, тесты, правила размещения файлов.

## Условия применения
Новая сессия; новый репозиторий/ассет/пакет; обновление версии; вопрос «можно ли использовать эту модель коммерчески»;
перед коммитом.

## Входные данные
`config/dependencies.lock.json` (машиночитаемый реестр), `docs/REPOSITORY_REGISTRY.md`, `docs/LICENSE_REGISTRY.md`.

## Рабочий процесс
1. Новая облачная сессия: `bash scripts/setup_env.sh` (идемпотентно), затем `.venv-ck/bin/python scripts/check_env.py`.
2. Перед коммитом: `.venv-ck/bin/python tests/run_tests.py` (+ `00` — регрессия наследия на временной копии).
3. Новый репозиторий: аудит → статус (CORE / SUPPORT / ASSET SOURCE / REFERENCE / OPTIONAL / INCOMPATIBLE / UNAVAILABLE /
   LICENSE RESTRICTED) → запись в lock + реестры. Лицензию кода и лицензию моделей проверять **раздельно**.
   Нет файла лицензии → LICENSE RESTRICTED (все права защищены по умолчанию).
4. Способ подключения: submodule — самостоятельный проект с фиксированным коммитом; пакет — стандартная библиотека
   (pin в requirements / package.json); ассеты — `scripts/fetch_assets.sh` по коммиту из lock (в git не кладём).
5. Сомнительный ассет → `assets/quarantine/` + строка в `docs/ASSET_REGISTRY.md` до выяснения прав.

## Используемые инструменты
git submodules, pip (venv), npm (`tools/node`), `scripts/*.sh|py`, `tests/run_tests.py`.

## Ограничения
- `splint-` исключён полностью (не клонировать, не читать, не использовать).
- Наследие (`legacy/ck-biomechanics-3d` и остальные старые репозитории) — только чтение; изменения в нём — отдельной задачей с разрешения автора.
- Не устанавливать платное и не передавать ключи; не коммитить данные пациентов, MP4 и большие модели.
- Репозиторий студии **публичный**: приватные материалы наследия не копировать в него (подключение — submodule-ссылкой).

## Критерии качества
`check_env.py` без неожиданных MISS; `run_tests.py` без FAIL; lock совпадает с фактическими commit hash (`git submodule status`).

## Ожидаемый результат
Рабочее окружение, актуальные реестры, отчёт `outputs/tests/report.json`.
