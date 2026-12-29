# CORTICOTOMY vs FIBEROTOMY — Movement vs Stability

Ролик 60 с, 1080×1920, 30 fps, без голоса и музыки. Уровень: ILLUSTRATIVE.

Пересборка из корня студии (`P` — эта папка; результаты — в `outputs/csf/`, не в git):

1. Геометрия: `.venv-ck/bin/python P/src/geom.py B`, затем `A`, `E`, `L`, `P` (можно параллельно), затем `G`, затем `C i 4` и `M i 4` для i = 0…3.
2. Проверка геометрии: `.venv-blender/bin/python P/src/qa.py` → `docs/qa_geometry.json`.
3. Кадры Blender: `bash P/tools/render_plates.sh outputs/csf/final 0.6667 8 1` (продолжает с места остановки). Для пластин 1080×1920 — масштаб `1`.
4. Текст и сборка: `node P/tools/compose.cjs final 1 outputs/csf/frames 0-1800`.
5. Кодирование: `bash P/tools/encode.sh outputs/csf/frames P/export/CK_CORTICOTOMY_VS_FIBEROTOMY_FINAL.mp4`.

Текст и тайминг — `src/overlay.js`; сцены, камера, движение — `src/film.py`; материалы и свет — `src/stage.py`.

6. Озвученная версия: `.venv-ck/bin/python P/tools/sound.py outputs/csf/audio P/export/CK_CORTICOTOMY_VS_FIBEROTOMY_FINAL.mp4 P/export/CK_CORTICOTOMY_VS_FIBEROTOMY_FINAL_RU_SOUND_V3.mp4`. Исходные клипы не в git, они лежат в ElevenLabs (flow «Corticotomy vs Fiberotomy - RU voice and SFX»).
