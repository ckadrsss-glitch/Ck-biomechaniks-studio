# CK BIOMECHANICS Studio

## Productions
- `production/space-bolton` — Space Analysis × Bolton Analysis.
  - **v2** (current): [storyboard](production/space-bolton/v2/docs/STORYBOARD.md) · [asset audit](production/space-bolton/v2/docs/AUDIT.md) · [VO script](production/space-bolton/v2/docs/SCRIPT.md) — anatomical Z-Anatomy teeth from CK-BIOMECHANICS-3D, 16 keyframes for approval.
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
