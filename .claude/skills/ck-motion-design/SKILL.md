---
name: ck-motion-design
description: Use when choosing or building CK BIOMECHANICS motion-design elements (headline reveal, scientific labels, split screen, planned vs actual, before/after, chapter indicator, episode counter, outro) and when deciding between the legacy Three.js/canvas pipeline, the studio compositor, Remotion, Motion Canvas or Manim.
---

# ck-motion-design — моушн-дизайн и выбор инструмента (студия)

Типографика по словам озвучки — `ck-kinetic-typography` (наследие, источник правил). Здесь — компоненты и выбор инструмента.

## Назначение
Переиспользуемые 2D-компоненты поверх 3D-пластин и решение «каким инструментом это делать», без дублирования функций.

## Условия применения
Нужен заголовок, подпись, сравнение, счётчик эпизода, глава, открытая петля, аутро; или вопрос «Remotion / Manim?».

## Входные данные
Тайминги слов (Scribe, `words.js` наследия), 3D-пластины (Blender/Three.js), тексты RU/EN.

## Рабочий процесс (решение по инструменту)
1. **По умолчанию — пайплайн наследия** (Three.js r170 + canvas, `ck-core/web/*`): ролики, кинетическая типографика, бренд. Работает и протестирован (21/21).
2. **Композитор студии** (`engines/typography/compositor.js`) — короткие шоты, бенчмарки, композит Blender-пластин; импортирует brand.js / caption.js / kinetic.js наследия, ничего не перерисовывает. Контракт `window.CK` тот же.
3. **Manim** — кандидат для 2D-построений ТРГ (линии, углы, плоскости). Не установлен: включать отдельной задачей.
4. **Remotion** — не принят: дублирует пайплайн наследия; лицензия бесплатна только для физлиц и компаний ≤ 3 сотрудников — нужно подтверждение владельца. Навыки Remotion лежат в `integrations/remotion-skills` неактивными.
5. **Motion Canvas** — справочно (дублирует 1–2).

## Компоненты (реализовано / план)
| Компонент | Статус |
| --- | --- |
| Headline Reveal: kinetic / underline / question | реализовано (`style` в compositor, Benchmark H) |
| CK top line, outro | наследие (`caption.js`, `brand.js`), импорт |
| Scientific Labels, Force Arrows, Moment Indicators | 3D: `ck_forcesys`; 2D-подписи — план |
| Split Screen, Planned vs Actual, Before/After, Chapter Indicator, Episode Counter, Open Loop, Macro Zoom, Cutaway | план (Phase 2, после утверждения бенчмарков) |

## Используемые инструменты
`engines/typography/compositor.{html,js}`, `engines/video-production/render_shot.cjs`, `ck_export.py`.

## Ограничения
Текст не шире 960 px, не поверх ключевой анатомии, читаемость на смартфоне; не сплошные субтитры; цвет — по смысловой палитре (`config/brand.json`, ожидает подтверждения владельца).

## Критерии качества
Тест 12 (огибающая kinetic.js), Тест 13 (бренд), Тест 14 (синхронизация ≤ 1.5 кадра от дизайна, без дрейфа).

## Ожидаемый результат
Спецификация шота (JSON) + кадры/MP4, воспроизводимые побайтно (кадр = функция времени).
