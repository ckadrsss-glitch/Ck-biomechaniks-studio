# ENVIRONMENT_REQUIREMENTS — окружение

Установка одной командой: `bash scripts/setup_env.sh` (идемпотентно). Проверка: `.venv-ck/bin/python scripts/check_env.py`
→ `outputs/env_check.json`. Все версии и хэши — `config/dependencies.lock.json`.

| Компонент | Версия | Откуда | Статус в облачном контейнере |
| --- | --- | --- | --- |
| git | ≥ 2.40 | система | OK 2.43 |
| Python (инструменты) | 3.13 (venv `.venv-ck`) | система | OK |
| numpy / scipy / trimesh / manifold3d / pyvista | 2.5.3 / 1.18.1 / 5.2.2 / 3.5.5 / 0.49.3 | PyPI, `requirements-tools.txt` (пины наследия) | OK |
| Blender | bpy 4.2.0 (Python 3.11, venv `.venv-blender`) | PyPI, `requirements-blender.txt` | OK, Cycles CPU + OIDN |
| Node.js | 22 | система | OK |
| @gltf-transform/cli | 4.5.0 | npm, `tools/node/package-lock.json` | OK |
| Playwright + Chromium | предустановлены | контейнер | OK |
| FFmpeg | с libx264 и aac | система | OK |
| GPU | — | — | **нет** (только CPU, 4 потока) |
| download.blender.org | — | — | **заблокирован** сетевой политикой → используется bpy из PyPI |
| Blender MCP | — | — | не подключён (GPL-3.0, требует Blender GUI) |

## На машине автора (рекомендуется)
- Blender 4.2 LTS с GPU (CUDA/OptiX/Metal) для финального рендера: тот же `ck_blender_render.py` запускается
  `blender -b -P engines/cinematic-render/ck_blender_render.py -- spec.json`.
- Доступ к приватному наследию (submodule) — тот же GitHub-аккаунт.

## Переменные и секреты
Секреты в репозиторий не кладутся. ElevenLabs — ключ автора в его окружении (не в коде). `.venv-*`, `assets/third_party`,
`outputs/`, `node_modules` — в `.gitignore`.
