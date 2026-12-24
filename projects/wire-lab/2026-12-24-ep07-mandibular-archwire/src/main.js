// Player + headless render contract (window.ready, window.CK) used by ck-core/tools/{render,frames}.cjs.
import { Film } from './film.js';
import { DURATION, FPS, OUTRO_T0 } from './timeline.js';

const RENDER = new URLSearchParams(location.search).has('render');
if (RENDER) document.body.classList.add('render');
const film = new Film();
document.getElementById('stage').appendChild(film.out);
await film.init();
window.CK = { duration: DURATION, fps: FPS, outro: OUTRO_T0, film, renderFrame: (i) => film.renderFrame(i), renderTime: (t) => film.renderTime(t), grab: (m, q) => film.grab(m, q), qa: (t) => film.qa(t), angles: () => film.angles(), info: () => ({ designErr: film.designErr, play: film.constructor.PLAY }) };
window.ready = true;

if (!RENDER) {
  let t = 0, playing = false, last = 0;
  const scrub = document.getElementById('scrub');
  const draw = () => { film.renderTime(t); scrub.value = t / DURATION * 1000; };
  document.getElementById('play').onclick = () => { playing = !playing; last = performance.now(); };
  scrub.oninput = () => { t = scrub.value / 1000 * DURATION; draw(); };
  const loop = (now) => { if (playing) { t += (now - last) / 1000; last = now; if (t >= DURATION) { t = 0; playing = false; } draw(); } requestAnimationFrame(loop); };
  draw(); requestAnimationFrame(loop);
}
