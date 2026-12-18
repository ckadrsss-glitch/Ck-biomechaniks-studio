// Sound cues of EP01 V2, derived from the film timeline (single source of timing): node tools/sound/cues.mjs > cues.json
// kinds: whoosh (scene change), accent (vector / label appears), tink (metal part seated), slide (wire sliding in a lumen
// or slot), click (ligature / cinch), sting (CK logo). Every cue names the on-screen event it is synced to.
import { SC, UNC, WHY, SEG, ACT, CLO, SUP, OUTRO_T0, DURATION } from '../../src/timeline.js';
const c = [];
const add = (kind, t, o = {}) => c.push({ kind, t: +t.toFixed(3), ...o });
for (const [k, [t0]] of Object.entries(SC)) if (t0 > 0 && k !== 'outro') add('whoosh', t0, { ev: `scene ${k}` });
// S01
add('accent', 1.0, { note: 'A5', ev: 'extraction-space markers' }); add('accent', 3.4, { note: 'D5', ev: 'incisal level line', soft: 1 });
// S02 uncontrolled (darker accents)
add('accent', UNC.forces[0], { note: 'F4', dark: 1, ev: 'red force arrows' }); add('accent', 8.3, { note: 'E4', dark: 1, ev: 'extrusion arrow' });
// S03
add('accent', WHY.line[0], { note: 'A4', ev: 'line of force' }); add('accent', WHY.cr[0], { note: 'D5', ev: 'CR 33-43' });
add('accent', WHY.arm[0], { note: 'E5', ev: 'lever arm d', soft: 1 }); add('accent', WHY.mom[0], { note: 'F5', dark: 1, ev: 'moment M = F x d' });
// S04 installation
add('tink', SEG.left[0] + 0.35, { f0: 2650, ev: 'SS segment 35-37 seated' }); add('tink', SEG.right[0] + 0.35, { f0: 2500, ev: 'SS segment 45-47 seated' });
add('slide', SEG.tma[0] + 0.15, { dur: SEG.tma[1] - SEG.tma[0] - 0.25, ev: 'TMA archwire approaches the slots' });
add('tink', SEG.tma[1] - 0.08, { f0: 2050, big: 1, ev: 'TMA archwire seated in slots and auxiliary tubes' });
for (let i = 0; i < 8; i++) add('click', SEG.lig[0] + i * (SEG.lig[1] - SEG.lig[0] - 0.2) / 8 + 0.1, { ev: `ligature ${i + 1}/8` });
add('accent', SEG.close[0] + 0.4, { note: 'A5', soft: 1, ev: 'centering dimensions' });
// S05 activation and force system
add('slide', ACT.pull[0], { dur: ACT.pull[1] - ACT.pull[0], pull: 1, ev: 'posterior end pulled distally through the auxiliary tube, loop opens' });
add('click', ACT.pull[1] - 0.02, { metal: 1, ev: 'pull stops' });
add('click', (ACT.cinch[0] + ACT.cinch[1]) / 2, { metal: 1, ev: 'cinch-back' });
add('accent', ACT.forces[0], { note: 'D5', ev: 'opposite horizontal forces F' }); add('accent', ACT.moments[0], { note: 'F5', ev: 'moments M-alpha / M-beta' });
add('accent', ACT.cr[0], { note: 'A5', soft: 1, ev: 'group CRs' }); add('accent', ACT.mf[0], { note: 'C6', soft: 1, ev: 'M/F gauge' });
add('accent', ACT.vert[0], { note: 'E5', ev: 'vertical-control panels' });
// S06 closure, S07 superimposition, logo
add('accent', CLO.p[0], { note: 'D5', soft: 1, ev: 'closure starts' }); add('accent', CLO.p[0] + 0.6, { note: 'A4', soft: 1, ev: 'long axes' });
add('accent', SUP.line[0], { note: 'A5', ev: 'incisal level line' });
add('sting', OUTRO_T0 + 0.55, { ev: 'CK logo circle' });
// music: one chord per scene (D minor colour), resolving at the logo
const music = [[0, 'Dm9'], [SC.s2[0], 'Bbmaj7'], [SC.s3[0], 'Gm9'], [SC.s4[0], 'Fmaj7'], [SC.s5[0], 'Dm9'], [ACT.mf[0], 'Am7'], [SC.s6[0], 'Bbmaj9'], [42.2, 'C6'], [SC.s7[0], 'Fmaj9'], [OUTRO_T0 + 0.55, 'Dadd9']];
console.log(JSON.stringify({ duration: DURATION, cues: c.sort((a, b) => a.t - b.t), music }, null, 1));
