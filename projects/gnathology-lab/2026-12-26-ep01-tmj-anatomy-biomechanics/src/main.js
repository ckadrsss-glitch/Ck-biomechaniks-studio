// Player + headless render contract (window.ready, window.CK) used by ck-core/tools/{render,frames}.cjs. ?s=0.5 = half-size draft.
import { Film } from './film.js';
import { DURATION, FPS, curve } from './motion.js';
const Q = new URLSearchParams(location.search), RENDER = Q.has('render'); if (RENDER) document.body.classList.add('render');
const film = new Film(+(Q.get('s') || window.CK_SCALE || 1)); document.getElementById('stage').appendChild(film.out); await film.init();
window.CK = { duration: DURATION, fps: FPS, film, renderFrame: (i) => film.renderTime(i / FPS), renderTime: (t) => film.renderTime(t), // opening test 7.5 s: one full opening and closing on the fixed section camera, no captions
  testDuration: 7.5, renderTest: (t) => { film.uFix = curve([[0, 0], [0.4, 0], [3.7, 1], [4.2, 1], [7.1, 0], [7.5, 0]], t); film.renderTime(50.5); film.uFix = null; }, grab: (m, q) => film.out.toDataURL(m, q) }; window.ready = true;
if (!RENDER) { let t = 0, playing = false, last = 0; const scrub = document.getElementById('scrub'), draw = () => { film.renderTime(t); scrub.value = t / DURATION * 1000; };
  document.getElementById('play').onclick = () => { playing = !playing; last = performance.now(); }; scrub.oninput = () => { t = scrub.value / 1000 * DURATION; draw(); };
  const loop = (n) => { if (playing) { t += (n - last) / 1000; last = n; if (t >= DURATION) { t = 0; playing = false; } draw(); } requestAnimationFrame(loop); }; draw(); requestAnimationFrame(loop); }
