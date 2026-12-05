# SKILLS_REGISTRY — навыки студии

**26 навыков** в `.claude/skills/`: 22 из наследия (симлинки, источник — `legacy/ck-biomechanics-3d/.claude/skills/`)
+ 4 новых студийных. Новые созданы только там, где у наследия был пробел. Подробности наследия: `legacy/ck-biomechanics-3d/docs/SKILLS.md`.

## Соответствие 24 функциональным направлениям задания

| Направление | Навык | Источник |
| --- | --- | --- |
| ck-dental-anatomy | `ck-dental-anatomy` | наследие |
| ck-dental-appliances | `ck-bracket-system`, `ck-cantilever-system`, `ck-orthodontic-wire` | наследие (скелетная опора, Hyrax/MARPE/MSE — пробел волны 3) |
| ck-aligner-geometry | **`ck-aligner-geometry`** | **студия (новый)** |
| ck-biomechanics | `ck-orthodontic-biomechanics`, `ck-tooth-movement` | наследие |
| ck-cephalometrics | `ck-cephalometric-analysis` | наследие |
| ck-clinical-evidence | `ck-scientific-validation` | наследие |
| ck-clinical-protocols | `ck-project-manager` (маршрутизация тем) + `docs/CLINICAL_KNOWLEDGE_BASE.md` | наследие + документ |
| ck-cinematic-render | **`ck-cinematic-render`** + `ck-blender-workflow`, `ck-rendering` | студия + наследие |
| ck-materials | в `ck-cinematic-render` (библиотека материалов) + `ck-visual-identity` (металл) | студия + наследие |
| ck-camera-lighting | в `ck-cinematic-render` (риги graphite/pearl, камеры) | студия |
| ck-motion-design | **`ck-motion-design`** | студия (новый) |
| ck-kinetic-typography | `ck-kinetic-typography` | наследие |
| ck-headline-design | `ck-motion-design` (стили заголовков) + `ck-kinetic-typography` | студия + наследие |
| ck-hook-generation | `ck-triple-hook` | наследие |
| ck-audience-retention | `ck-audience-retention` | наследие |
| ck-storyboard | `ck-visual-identity` (чек-лист storyboard) + шаблон `films/_template/docs/STORYBOARD.md` наследия | наследие |
| ck-scriptwriting | `ck-scriptwriting` | наследие |
| ck-audio-production | `ck-voiceover` | наследие |
| ck-audio-sync | `ck-voiceover` + `ck-kinetic-typography` (Scribe-тайминги) | наследие |
| ck-clinical-quality-control | `ck-quality-control` (preflight) + агент `ck-clinical-reviewer` | наследие + студия |
| ck-visual-quality-control | `ck-visual-identity` + агент `ck-visual-qc` | наследие + студия |
| ck-video-export | `ck-rendering` + `engines/video-production/ck_export.py` | наследие + студия |
| ck-social-media | `ck-instagram-publishing` | наследие |
| ck-course-production | — | **пробел** (Phase 4) |

Плюс: `ck-studio-operations` (студия: окружение, реестры, лицензии, тесты), `ck-correction-memory`, `ck-asset-management`,
`ck-threejs-workflow` (наследие).

## Remotion Agent Skills
`integrations/remotion-skills` @ `10b5cd0` — подключены как submodule, **не активированы** (Remotion не принят до решения
по лицензии; навыки сработали бы на задачи, которых в студии нет). Активация: симлинк
`.claude/skills/remotion-best-practices → ../../integrations/remotion-skills/skills/remotion-best-practices`.

## Агенты (`.claude/agents/`)
Созданы только там, где отдельный контекст повышает качество — независимая проверка автором-«не автором»:

| Агент | Зачем отдельный контекст |
| --- | --- |
| `ck-clinical-reviewer` | клиническая/биомеханическая проверка тем, кто не писал материал; только чтение |
| `ck-evidence-researcher` | поиск источников без выдумывания; длинные веб-исследования не засоряют основной контекст |
| `ck-visual-qc` | проверка кадров по Brand DNA и Technical QC; только чтение |

Остальные роли из задания (сценарист, storyboard, 3D, моушн, аудио, креативный директор, удержание) выполняет главный агент
с соответствующими навыками: отдельный агент там не улучшает результат.

## Правило правки
Навыки наследия правятся только в наследии (отдельная задача и разрешение автора), затем submodule в студии обновляется.
Подтверждённые исправления автора — через `corrections.py` наследия (генерируемые блоки в SKILL.md).
