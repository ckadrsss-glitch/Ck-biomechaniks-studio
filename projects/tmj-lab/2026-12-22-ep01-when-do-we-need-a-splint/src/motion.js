// TMJ LAB EP01 - jaw motion of the two patients (no DOM, importable from node for the SFX events)
import { CUE as C } from './cues.js';
// jaw opening u(t) and disc displacement k(t): keys [t, u]; the click = k jumps 1 -> 0 while opening, 0 -> 1 near closing
export const LEFT = [[-0.5, 0.25], [0.32, 0.47], [0.9, 0.8], [1.15, 0.78], [2.3, 0.02], [6.6, 0.02], [7.9, 0.7], [C.l4 - 0.2, 0.05], [C.l4 + 0.5, 0.0],
  [C.smesh, 0.12], [C.repos + 0.12, 0.47], [C.repos + 0.95, 0.95], [C.l5 + 0.7, 0.95], [C.l5 + 2.2, 0.0], [C.l5 + 2.5, 0.0], [C.l6 + 0.3, 0.6], [C.l6 + 1.5, 0.1],
  [C.l9 - 0.4, 0.0], [C.l9 + 1.3, 0.8], [C.l9 + 1.6, 0.8], [C.l9 + 3.0, 0.02], [C.l10 + 0.1, 0.02], [C.l10 + 1.1, 0.8], [C.l11 - 0.15, 0.02], [C.l12 + 1, 0.02]];
export const RIGHT = [[-0.5, 0.0], [2.6, 0.0], [4.4, 0.8], [4.7, 0.8], [6.3, 0.02], [6.6, 0.02], [8.2, 0.7], [C.l4 + 0.5, 0.1], [C.l9 - 0.4, 0.4], [C.l9 + 1.0, 0.8], [C.l9 + 2.8, 0.02], [C.l11 - 0.2, 0.02], [C.l11 + 1.3, 0.8], [C.l12, 0.1]];
export const U_OPEN = 0.45, U_CLOSE = 0.16, SNAP = 0.1;

/** monotone cubic (Fritsch-Carlson) through [t, v] keys: no overshoot, so u never leaves its keyed range */
export function curve(K, t) {
  const n = K.length; if (t <= K[0][0]) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1];
  let i = 0; while (K[i + 1][0] < t) i++;
  const d = (j) => (K[j + 1][1] - K[j][1]) / (K[j + 1][0] - K[j][0]);
  const m = (j) => { if (j === 0 || j === n - 1) return 0; const a = d(j - 1), b = d(j); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const h = K[i + 1][0] - K[i][0], s = (t - K[i][0]) / h, s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * K[i][1] + (s3 - 2 * s2 + s) * h * m(i) + (-2 * s3 + 3 * s2) * K[i + 1][1] + (s3 - s2) * h * m(i + 1);
}
/** click events of the left patient: { t, open } */
export function clicks(K = LEFT) {
  const ev = []; let k = 1, pu = curve(K, 0);
  for (let t = 0; t < K[K.length - 1][0]; t += 0.005) {
    const u = curve(K, t);
    if (k === 1 && u >= U_OPEN && pu < U_OPEN) { ev.push({ t, open: true }); k = 0; } else if (k === 0 && u <= U_CLOSE && pu > U_CLOSE) { ev.push({ t, open: false }); k = 1; }
    pu = u;
  }
  return ev;
}
const EV = clicks();
export const events = EV;
export function kLeft(t) {
  let k = 1;
  for (const e of EV) { if (t < e.t - SNAP) break; const s = Math.min(1, Math.max(0, (t - e.t + SNAP * 0.5) / SNAP)); const q = s * s * (3 - 2 * s); k = e.open ? 1 - q : q; }
  return k;
}
