// MARPE · от анатомии к аппарату — timeline. Film seconds. Word onsets come from the single Prince Nuri take
// (src/cues.js, written by scripts/voice_place.py: silence inserted between sentences, no tempo change).
export { clamp01, smooth, easeInOut, easeOut, lerp, ramp, win } from '/legacy/ck-biomechanics-3d/ck-core/web/ease.js';
import { WORDS, SENT } from './cues.js';
export { WORDS, SENT };

export const FPS = 30;
const norm = (s) => s.toLowerCase().replace(/[^а-яёa-z\-]/g, '');
/** onset of the n-th occurrence of word w (film s) */
export function W(w, n = 1, after = 0) {
  let k = 0; for (const x of WORDS) if (x.a >= after && norm(x.w) === w && ++k === n) return x.a;
  throw new Error('cue ' + w);
}
export const VO_END = WORDS[WORDS.length - 1].b;
export const OUTRO_T0 = 60.45;
export const DURATION = OUTRO_T0 + 3.0;

// scenes (brief §5, durations adapted to the real take)
export const SC = { s1: 0, s2: 4.8, s3: 11.6, s4: 18.0, s5: 29.6, s6: 38.6, s7: 50.8, s8: 56.0, end: OUTRO_T0 };

// headline titles: lines, onset, hold (kinetic.js envelope), colour role
const T = (id, lines, at, until, color = 'white', size = 84) => ({ id, lines, text: lines.join(' '), at, hold: until - at, color, size });
export const TITLES = [
  T('hook', ['MARPE НАЧИНАЕТСЯ', 'НЕ С АППАРАТА'], 0.0, 4.35, 'white', 90),
  T('scan', ['ИНТРАОРАЛЬНОЕ', 'СКАНИРОВАНИЕ'], W('интраоральный'), 10.9, 'white', 82),
  T('tz', ['Т-ЗОНА НЁБА'], W('тэ-зона'), 16.75, 'blue', 96),
  T('plan', ['ИНДИВИДУАЛЬНОЕ ПЛАНИРОВАНИЕ', 'КОСТНОЙ ОПОРЫ'], 16.85, 17.85, 'white', 64),
  T('bone', ['ТОЛЩИНА КОСТИ'], W('толщину'), W('направление') - 0.12, 'white', 88),
  T('dir', ['НАПРАВЛЕНИЕ', 'УСТАНОВКИ'], W('направление'), W('индивидуальные') + 0.25, 'blue', 84),
  T('size', ['РАЗМЕР', 'МИНИ-ВИНТА'], W('индивидуальные') + 0.35, 28.9, 'white', 84),
  T('hook2', ['НЕ КАЖДЫЙ УЧАСТОК НЁБА', 'ОБЕСПЕЧИВАЕТ ОДИНАКОВУЮ', 'КОСТНУЮ ОПОРУ'], SC.s5 + 0.1, 31.15, 'white', 62),
  T('bic', ['БИКОРТИКАЛЬНАЯ', 'ФИКСАЦИЯ'], W('бикортикальной'), 38.3, 'green', 88),
  T('adapt', ['АППАРАТ АДАПТИРУЕТСЯ', 'ПОД АНАТОМИЮ ПАЦИЕНТА'], W('таким'), 50.55, 'white', 70),
  T('exp', ['СКЕЛЕТНОЕ РАСШИРЕНИЕ', 'ВЕРХНЕЙ ЧЕЛЮСТИ'], SC.s7 + 0.35, 55.7, 'blue', 70),
  T('res', ['ОТ ЦИФРОВОГО ПЛАНИРОВАНИЯ', 'К КЛИНИЧЕСКОМУ РЕЗУЛЬТАТУ'], W('от'), 60.25, 'white', 64),
];

// CBCT checklist (scene 4): appears one by one with the voice, never all at once before the voice
export const CHECK = [
  { text: 'доступная толщина кости', at: W('толщину') + 0.15, img: 'cor' },
  { text: 'толщина мягких тканей', at: W('кости') + 0.35, img: 'sag' },
  { text: 'угол установки', at: W('направление') + 0.2, img: 'sag' },
  { text: 'длина мини-винта', at: W('индивидуальные') + 0.35, img: 'sag' },
  { text: 'диаметр мини-винта', at: W('индивидуальные') + 0.95, img: 'sag' },
  { text: 'окружающие структуры', at: W('анатомические', 1, 20) + 0.1, img: 'sag' },
  { text: 'возможность бикортикальной фиксации', at: W('особенности') + 0.55, img: 'sag' },
];

// subtitles: phrase chunks of the take (break at punctuation / dash, max ~32 characters)
export const SUBS = (() => {
  const out = []; let cur = [];
  const flush = () => { if (cur.length) out.push({ text: cur.map((x) => x.w).join(' ').replace(' —', ' —'), a: cur[0].a, b: cur[cur.length - 1].b }); cur = []; };
  for (const x of WORDS) {
    const len = cur.map((y) => y.w).join(' ').length;
    if (cur.length && (len + x.w.length > 32 || x.w === '—')) flush();
    cur.push({ ...x, w: x.w === 'МАРПЕ' ? 'MARPE' : x.w === 'МАРПЕ.' ? 'MARPE.' : x.w === 'тэ-зона' ? 'Т-зона' : x.w });
    if (/[.,]$/.test(x.w)) flush();
  }
  flush();
  for (let i = 0; i < out.length; i++) out[i].end = Math.min(out[i].b + 0.35, i + 1 < out.length ? out[i + 1].a - 0.02 : 1e9);
  return out;
})();
