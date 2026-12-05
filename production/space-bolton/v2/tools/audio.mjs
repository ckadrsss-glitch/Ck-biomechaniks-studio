// Procedural, licence-free soundtrack bed for the final film: soft pad (music.wav) + delicate SFX (sfx.wav),
// then the CK series mix chain (ck-core/tools/mix_audio.mjs, copied as tools/mix_audio.mjs).
// usage: node tools/audio.mjs   → build/{music,sfx}.wav, assets/audio/{voiceover,mix}.m4a
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { VO, DURATION } from '../src/data.js';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SR = 48000, N = Math.round(DURATION * SR);
const BUILD = path.join(ROOT, 'build'); fs.mkdirSync(BUILD, { recursive: true });
function wav(file, L, R) {
  const b = Buffer.alloc(44 + N * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + N * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 4, 40);
  let pk = 0; for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
  const g = pk > 0 ? 0.89 / pk : 1;
  for (let i = 0; i < N; i++) { b.writeInt16LE(Math.round(L[i] * g * 32767), 44 + i * 4); b.writeInt16LE(Math.round(R[i] * g * 32767), 46 + i * 4); }
  fs.writeFileSync(file, b);
}
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 * 2 - 1; };

// ---------------------------------------------------------------- music: slow pad, Dm – Bb – F – C, gentle swell, ends into the logo
const mL = new Float32Array(N), mR = new Float32Array(N);
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const chords = [[50, 57, 62, 65], [46, 53, 58, 62], [41, 53, 57, 60], [48, 55, 60, 64]];
const bar = 6.0;
for (let i = 0; i < N; i++) {
  const t = i / SR, ci = Math.floor(t / bar), f = (t % bar) / bar;
  const xf = Math.min(1, f / 0.25);
  const env = Math.min(1, t / 2.5) * Math.min(1, (DURATION - t) / 2.0);
  let l = 0, r = 0;
  for (const [w, idx] of [[1 - xf, ci - 1], [xf, ci]]) {
    if (idx < 0 || w <= 0) continue;
    chords[idx % 4].forEach((m, k) => {
      const ph = 2 * Math.PI * hz(m) * t, lfo = 1 + 0.003 * Math.sin(2 * Math.PI * (0.13 + k * 0.05) * t);
      const v = (Math.sin(ph * lfo) + 0.25 * Math.sin(2 * ph) + 0.08 * Math.sin(3 * ph)) * w * 0.12;
      l += v * (k % 2 ? 0.8 : 1.0); r += v * (k % 2 ? 1.0 : 0.8);
    });
  }
  // soft pulse on the beat (0.5 s), very low
  const beat = (t % 0.5) / 0.5, pulse = Math.exp(-beat * 9) * Math.sin(2 * Math.PI * hz(38) * t) * 0.06 * (t > 7 && t < 62 ? 1 : 0.3);
  mL[i] = (l + pulse) * env; mR[i] = (r + pulse) * env;
}
wav(path.join(BUILD, 'music.wav'), mL, mR);

// ---------------------------------------------------------------- SFX
const sL = new Float32Array(N), sR = new Float32Array(N);
const add = (t0, dur, fn, gain = 1, pan = 0) => { const i0 = Math.round(t0 * SR); for (let j = 0; j < dur * SR; j++) { const i = i0 + j; if (i >= N) break; const v = fn(j / SR) * gain; sL[i] += v * (1 - Math.max(0, pan)); sR[i] += v * (1 + Math.min(0, pan)); } };
const tick = (t, g = 0.5, f = 2400) => add(t, 0.09, (x) => Math.sin(2 * Math.PI * f * x) * Math.exp(-x * 60) + 0.4 * Math.sin(2 * Math.PI * f * 1.5 * x) * Math.exp(-x * 90), g);
const click = (t, g = 0.45) => add(t, 0.05, (x) => rnd() * Math.exp(-x * 160) * 0.6 + Math.sin(2 * Math.PI * 1300 * x) * Math.exp(-x * 120), g);
const whoosh = (t, d = 0.8, g = 0.35) => { let lp = 0; add(t - d * 0.5, d, (x) => { const u = x / d, a = Math.sin(Math.PI * u) ** 2, c = 0.02 + 0.25 * Math.sin(Math.PI * u); lp += (rnd() - lp) * c; return lp * a * 2.2; }, g); };
const thud = (t, g = 0.5) => add(t, 0.45, (x) => Math.sin(2 * Math.PI * (70 - 20 * x) * x) * Math.exp(-x * 9), g);
const chime = (t, g = 0.35, base = 880) => add(t, 2.2, (x) => [1, 1.5, 2.0].reduce((s, k, i) => s + Math.sin(2 * Math.PI * base * k * x) * Math.exp(-x * (2.2 + i)) / (i + 1), 0), g);
const grit = (t, d = 0.9, g = 0.12) => add(t, d, (x) => rnd() * (0.5 + 0.5 * Math.sin(2 * Math.PI * 38 * x)) * Math.sin(Math.PI * x / d), g);

[2.5, 4.0, 7.4, 8.6, 10.9, 11.9, 19.4, 20.6, 23.9, 26.4, 29.0, 32.0, 37.2, 40.6, 55.8, 57.7, 59.9, 62.5, 64.6, 66.9, 70.0].forEach((t) => whoosh(t));
[[4.6, 0.4], [9.5, 0.3], [11.95, 0.35], [12.35, 0.55], [13.05, 0.55], [13.75, 0.55], [30.4, 0.55], [27.2, 0.4], [67.4, 0.4]].forEach(([t, g]) => tick(t, g));
[31.8, 32.07, 32.34, 32.61, 32.88].forEach((t) => tick(t, 0.4, 2600));
[32.95, 33.2, 33.45, 33.7, 33.95, 34.2].forEach((t) => tick(t, 0.35, 2200));
[12.45, 13.15, 13.85, 14.75, 20.4, 20.7, 20.9, 21.1, 34.9, 35.1, 35.0, 35.7, 37.7, 38.4, 43.0, 44.6, 46.4, 50.6, 52.4, 53.3, 58.0].forEach((t) => click(t, 0.4));
[15.2, 20.2, 47.0].forEach((t) => thud(t, 0.55));
chime(25.6, 0.22, 1046); chime(68.0, 0.18, 784); chime(72.95, 0.3, 659);
grit(55.9); grit(58.1, 0.8, 0.09);
wav(path.join(BUILD, 'sfx.wav'), sL, sR);

// ---------------------------------------------------------------- mix (CK series chain)
const cfg = { duration: DURATION, voice: VO.map((v) => ({ file: v.file, start: v.start })), music: 'build/music.wav', sfx: 'build/sfx.wav', build: 'build', out: 'assets/audio' };
fs.writeFileSync(path.join(ROOT, 'audio.config.json'), JSON.stringify(cfg, null, 2));
execFileSync('node', [path.join(ROOT, 'tools/mix_audio.mjs'), path.join(ROOT, 'audio.config.json')], { stdio: 'inherit' });
