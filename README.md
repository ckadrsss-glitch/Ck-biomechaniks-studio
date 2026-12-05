# CK BIOMECHANICS Studio

## Productions
- `production/space-bolton` — Space Analysis × Bolton Analysis.
  - **Final (RU, 75 s):** `production/space-bolton/v2/out/final/` — master + Instagram (≤ 25 MB), cover `out/cover_model-analysis_space-bolton.png`. Docs: [script](production/space-bolton/v2/docs/SCRIPT.md) · [QA](production/space-bolton/v2/docs/QA.md) · [storyboard](production/space-bolton/v2/docs/STORYBOARD.md) · [asset audit](production/space-bolton/v2/docs/AUDIT.md).
  - Rebuild: `node production/space-bolton/v2/tools/audio.mjs` · `node production/space-bolton/v2/tools/render.mjs video 1 30` (F0/F1/PORT for parallel workers) · `production/space-bolton/v2/tools/encode.sh` · `node production/space-bolton/v2/tools/cover.mjs`.
  - v1 (rejected, kept for history): [storyboard](production/space-bolton/STORYBOARD.md).

v2 player: `npm run preview`, then open http://localhost:5178/production/space-bolton/v2/

## Preview tooling
```bash
npm install
npm run preview            # interactive player → http://localhost:5178
npm run render:keyframes   # PNG keyframes → production/space-bolton/out/keyframes
npm run render:video       # preview MP4 (540×960, 30 fps)
```
Preview player URL params: `t=<sec>` start time, `res=1` full 1080×1920 buffers, `vo=0` hide the VO guide strip.
