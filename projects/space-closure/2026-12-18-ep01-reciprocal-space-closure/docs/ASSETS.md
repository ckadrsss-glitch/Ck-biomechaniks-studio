# ASSETS — использованные ассеты — EP01 — RECIPROCAL SPACE CLOSURE WITHOUT INCISOR EXTRUSION

| ID реестра | Ассет | Откуда (ck-assets / построен в ролике) | Система координат / матрица | Лицензия · атрибуция |
| --- | --- | --- | --- | --- |
| AN-09 | Зубы 31–37, 41–47 (calibrated) | `ck-assets/anatomy/teeth/zanatomy/` (`tooth.glb` + manifest) | локальная система зуба → дуга по осям AN-10, выравнивание по окклюзионной плоскости (`src/arch.js`) | Z-Anatomy / BodyParts3D © DBCLS · CC BY-SA 4.0 |
| AN-10 | Оси нижних зубов (положение черепа) | `ck-assets/anatomy/dentition/zanatomy/manifest.json` | матрицы `placements` → только направления длинных осей | Z-Anatomy · CC BY-SA 4.0 |
| — | Брекеты, компактные двойные трубки 36/46, трубки 37/47, лигатуры | построены в ролике (`src/arch.js`) | система дуги ролика (x мезиально, y гингивально) | собственная геометрия |
| — | Дуга TMA с двумя T-петлями, SS-сегменты | построены в ролике (`src/film.js`, движок `engines/wire-lab`, `assets/tloop.json`) | рама механики α / β | собственная геометрия |
| — | Кость (прокси), фон, логотип | прокси — `src/arch.js`; фон и логотип — `ck-core/web/brand.js` (импорт, не перерисован) | — | собственная геометрия / бренд CK |
| — | Звук | процедурный синтез `tools/sound/` (без сэмплов) | — | собственный |

Атрибуция Z-Anatomy (CC BY-SA 4.0) — из `ck-assets/ATTRIBUTION.md`, также в описание публикации.
