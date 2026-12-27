# ONE LAST BEND — 2027

Новогодняя 3D-анимация CK BIOMECHANICS STUDIO · 14 с · 1080×1920 · 30 fps · без озвучки.
Уровень: **художественная визуализация (ILLUSTRATIVE)**, не инженерная симуляция; силы не рассчитывались.

| Время | Кадр |
| --- | --- |
| 0–2 с | макро губок 139; захват проволоки; ONE LAST BEND |
| 2–5.3 с | последний изгиб «7» вокруг конуса; второй инструмент ведёт свободный конец; доворот 5° и упругий возврат |
| 5.3–9 с | щипцы A раскрываются и отходят; щипцы B ставят «7» в ряд; камера открывает 2027 |
| 9–14 с | HAPPY NEW YEAR · 2027 (сама проволока) · CK BIOMECHANICS STUDIO; блик 10.3–12.2 с, золотистые частицы |

## Файлы
- `CK_NEW_YEAR_2027.blend` — полная сцена Blender 4.2, движение запечено в ключи (скрипты не нужны).
- `model/CK_plier_angle139.glb` — модель щипцов (две половины, мм).
- `src/params.py` — размеры, кинематика, тайминг, камера (единственный источник чисел).
- `CK_NEW_YEAR_2027_FINAL.mp4`, `.blend` и `.glb` — не в git (правило репозитория о больших файлах), переданы владельцу файлами; `.blend` и `.glb` собираются скриптами ниже.

## Воспроизведение (из корня репозитория; окружения — `scripts/setup_env.sh`)
```bash
P=projects/new-year/2026-12-27-one-last-bend-2027; O=outputs/new-year-2027
.venv-ck/bin/python $P/src/make_plier.py            # модель (npz + glb)
.venv-ck/bin/python $P/src/check_geometry.py 1      # контакт / пересечения по каждому кадру
.venv-blender/bin/python $P/src/build_scene.py      # .blend
node $P/src/overlay.cjs $O/text                     # типографика
.venv-blender/bin/python $P/src/render.py $O/final 100 40 0-419
bash $P/src/encode.sh $O/final $O/text $P/CK_NEW_YEAR_2027_FINAL.mp4
```
