# CK BIOMECHANICS Studio

## Productions
- [`production/space-bolton`](production/space-bolton/STORYBOARD.md) — Space Analysis × Bolton Analysis (1080×1920, 63 s). Status: storyboard + preview animatic, awaiting approval.

## Preview tooling
```bash
npm install
npm run preview            # interactive player → http://localhost:5178
npm run render:keyframes   # PNG keyframes → production/space-bolton/out/keyframes
npm run render:video       # preview MP4 (540×960, 30 fps)
```
Preview player URL params: `t=<sec>` start time, `res=1` full 1080×1920 buffers, `vo=0` hide the VO guide strip.
