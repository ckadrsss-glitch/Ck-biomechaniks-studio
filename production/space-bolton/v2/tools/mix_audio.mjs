// CK BIOMECHANICS — final soundtrack mix (the series' mixing chain, film-independent).
// Voice lines are placed at their start times; the music + SFX bed is side-chain ducked under the voice;
// voice −15 LUFS, music −27, SFX −24, final mix −15 LUFS integrated, true peak −1.5 dBTP; AAC 160k.
// The film makes its own music.wav / sfx.wav (procedural, licence-free) — this only mixes.
// usage: node ck-core/tools/mix_audio.mjs <config.json>
//   config: { "duration": 60, "voice": [{ "file": "assets/voice/v01.wav", "start": 0.1 }, …],
//             "music": "build/music.wav", "sfx": "build/sfx.wav", "build": "build", "out": "assets/audio" }
//   paths are relative to the config file's folder. Outputs <out>/{voiceover,mix}.m4a (+ music/sfx .m4a if given).
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const cfgPath = process.argv[2]; if (!cfgPath) { console.error('usage: mix_audio.mjs <config.json>'); process.exit(2); }
const base = path.dirname(path.resolve(cfgPath));
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
const P = (p) => path.resolve(base, p);
const D = cfg.duration, BUILD = P(cfg.build || 'build'), OUT = P(cfg.out || 'assets/audio');
fs.mkdirSync(BUILD, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
const ff = (args) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...args]);

const V = cfg.voice;
const ins = V.flatMap((v) => ['-i', P(v.file)]);
const chains = V.map((v, i) => `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${Math.round(v.start * 1000)}|${Math.round(v.start * 1000)}[v${i}]`).join(';');
ff([...ins, '-filter_complex', `${chains};${V.map((_, i) => `[v${i}]`).join('')}amix=inputs=${V.length}:normalize=0,apad,atrim=0:${D}[vo]`, '-map', '[vo]', `${BUILD}/voiceover.wav`]);

const bed = [cfg.music && P(cfg.music), cfg.sfx && P(cfg.sfx)].filter(Boolean);
if (bed.length === 2) {
  ff(['-i', `${BUILD}/voiceover.wav`, '-i', bed[0], '-i', bed[1], '-filter_complex',
    `[0:a]loudnorm=I=-15:TP=-2:LRA=9,apad,atrim=0:${D},asplit=2[vo][sc];` +
    '[1:a]loudnorm=I=-27:TP=-8:LRA=11[mu];[2:a]loudnorm=I=-24:TP=-5:LRA=14[fx];' +
    `[mu][fx]amix=inputs=2:normalize=0,apad,atrim=0:${D}[bed];` +
    '[bed][sc]sidechaincompress=threshold=0.025:ratio=6:attack=12:release=380[duck];' +
    `[vo][duck]amix=inputs=2:normalize=0:duration=longest,loudnorm=I=-15:TP=-1.5:LRA=11,apad,atrim=0:${D}[out]`,
    '-map', '[out]', '-ar', '48000', `${BUILD}/mix.wav`]);
} else {
  ff(['-i', `${BUILD}/voiceover.wav`, '-filter_complex', `[0:a]loudnorm=I=-15:TP=-1.5:LRA=11,apad,atrim=0:${D}[out]`, '-map', '[out]', '-ar', '48000', `${BUILD}/mix.wav`]);
}
const enc = (src, name) => ff(['-i', src, '-c:a', 'aac', '-b:a', '160k', `${OUT}/${name}.m4a`]);
enc(`${BUILD}/voiceover.wav`, 'voiceover'); enc(`${BUILD}/mix.wav`, 'mix');
if (cfg.music) enc(P(cfg.music), 'music'); if (cfg.sfx) enc(P(cfg.sfx), 'sfx');
console.log(`${OUT}/{voiceover,mix${cfg.music ? ',music' : ''}${cfg.sfx ? ',sfx' : ''}}.m4a`);
