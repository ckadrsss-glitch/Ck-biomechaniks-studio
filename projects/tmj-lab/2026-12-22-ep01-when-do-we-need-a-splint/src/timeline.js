// TMJ LAB EP01 - timeline. Every event is keyed to a spoken word (cues.js); all times in film seconds.
export { clamp01, smooth, easeInOut, easeOut, lerp, ramp, win } from '/legacy/ck-biomechanics-3d/ck-core/web/ease.js';
import { CUE as C } from './cues.js';
export const CUE = C, FPS = 30, OUTRO_T0 = C.end + 0.75, DURATION = Math.round((C.end + 0.75 + 3.0) * 30) / 30;
export const SC = { s2: C.l4 - 0.35, s3: C.l6 - 0.15, s4: C.l7 - 0.25, s5: C.l9 - 0.1, s6: C.l12 - 0.25 };
export * from './motion.js';
