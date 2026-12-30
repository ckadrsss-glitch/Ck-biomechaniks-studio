# SCRIPT — текст на экране и тайминг — CORTICOTOMY vs FIBEROTOMY

Без озвучки и музыки (решение автора в задании). Весь текст — английский, из задания автора.

## Triple Hook (0–3 с)

- Вербальный: TWO PROCEDURES. TWO DIFFERENT GOALS. (читается, озвучки нет)
- Визуальный: сплит-экран — слева зуб едет вперёд, справа деротированный зуб возвращается назад
- Текстовый: TWO PROCEDURES. TWO DIFFERENT GOALS.
- Формула хука (для CONTENT_REGISTRY, не повторять): две процедуры рядом — противоположные движения, разные цели

## Реплики

| # | Начало, с | Текст реплики | Ключевые слова на экране (цвет) | Сцена |
| --- | --- | --- | --- | --- |
| 1 | 0.0 | TWO PROCEDURES. TWO DIFFERENT GOALS. | Movement (голубой), Stability (красный) | 01 |
| 2 | 4.3 | CORTICOTOMY. Controlled cortical bone injury | Roots and PDL untouched | 02 |
| 3 | 12.2 | REGIONAL ACCELERATORY PHENOMENON. RAP | RAP (оранжевый); 5 этапов | 03 |
| 4 | 23.2 | Temporary acceleration of tooth movement | Same force. Same direction. Qualitative illustration | 04 |
| 5 | 36.7 | Residual fiber tension. One contributing factor in rotational relapse | золотистый; Force removed | 05 |
| 6 | 39.3 | CIRCUMFERENTIAL SUPRACRESTAL FIBEROTOMY. CSF | CSF (золотистый) | 06 |
| 7 | 48.1 | Reduced rotational relapse risk | Schematic healing time-lapse | 07 |
| 8 | 51.3 | Fiberotomy does not replace retention. | Fixed lingual retainer | 07 |
| 9 | 54.2 | CORTICOTOMY — Alveolar bone — Accelerated movement. FIBEROTOMY — Supracrestal fibers — Improved stability | — | 08 |
| 10 | 56.4 | DIFFERENT BIOLOGICAL TARGETS. DIFFERENT CLINICAL OBJECTIVES. | CK BIOMECHANICS STUDIO | 08 |

## Озвученная версия (V4 — текущая)

Правка автора к V2: «ретейнер» произносится через «э», местами сбиты ударения и интонация, общий тон менять не нужно было.
V4 — правки автора к V3: «оста́точное» (было «остато́чное»), более логичный конец: вывод вместо «Разные мишени. Разные клинические задачи.»
Основа — текст и подача V1, один клип на фразу. Голос: Принц Нури, `gJEfHTTiifXEDmO687lC`, `eleven_multilingual_v2`. Текст на экране английский.
Знак ударения (U+0301) — только на терминах; «ретэ́йнер» пишется для голоса через «э».

| Начало, с | Текст для голоса | Настройки |
| --- | --- | --- |
| 0,35 | Две процедуры. Две разные цели. | дубль V1 |
| 4,50 | Кортикотоми́я — контролируемая травма кортикальной кости. | speed 0.9, stability 0.4 |
| 12,20 | Она запускает региональный ускоряющий фено́мен: кость временно перестраивается. | speed 0.82 |
| 23,40 | И зуб временно движется быстрее. | дубль V1, atempo 0.92 |
| 34,00 | Оста́точное натяжение воло́кон — один из факторов ротационного рецидива. | speed 0.78, stability 0.4 |
| 39,50 | Фибротоми́я рассекает эти воло́кна. | speed 0.88, stability 0.4 |
| 48,10 | Риск рецидива снижается. | дубль V1, atempo 0.92 |
| 51,30 | Но ретэ́йнер она не заменяет. | speed 0.88, stability 0.4 |
| 53,95 | Итак, кортикотоми́я — для движения. А фибротоми́я — для стабильности. | speed 0.9, пауза в середине сокращена на 0,4 с |

Звуки движений и их время — `tools/sound.py`.
