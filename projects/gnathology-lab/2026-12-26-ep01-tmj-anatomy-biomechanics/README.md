# CK GNATHOLOGY LAB · EP01 — TMJ ANATOMY & BIOMECHANICS

9:16, 1080×1920, 30 fps, 88 с, английский текст, без озвучки. Статус: анатомия и биомеханика утверждены владельцем 2026-12-27; финал — `outputs/gnath01/EP01_FINAL.mp4` (вне git).

## Сборка (из корня студии; результаты — `outputs/gnath01/`, вне git)
```bash
.venv-blender/bin/python $P/tools/extract_extra.py …       # мышцы и связки из Z-Anatomy
.venv-ck/bin/python $P/tools/build_joint.py                # диск, путь мыщелка, зазоры
.venv-ck/bin/python $P/tools/build_soft.py                 # капсула, ретродискальная ткань, прикрепления, полости
.venv-ck/bin/python $P/tools/build_assets.py <папка skull> # данные для Three.js и Blender
.venv-ck/bin/python $P/tools/validate_timeline.py          # проверка каждого кадра фильма
.venv-blender/bin/python $P/tools/build_blend.py           # TMJ_MASTER.blend
.venv-blender/bin/python $P/tools/check_blend.py
.venv-blender/bin/python $P/tools/render_stills.py section out.png 100 128
node $P/tools/render.cjs film outputs/gnath01/f_draft 0.5 4   # кадры черновика; test — тест открывания; масштаб 1 — финал
```
`$P` — эта папка. `build_soft.py` и `build_assets.py` запускать заново после любого изменения геометрии.

## Для следующих серий
- Одно значение `u` (0 — смыкание, 1 — конец пути) управляет всем: `src/motion.js` в фильме, свойство `opening` объекта `CTRL_MANDIBLE` в Blender.
- Все кости, диски, мышцы и связки в `.blend` — отдельные именованные объекты (`_L` / `_R`).
- Для смещения диска (EP02) нужна новая таблица поз в `build_joint.py`: текущая описывает только норму.
