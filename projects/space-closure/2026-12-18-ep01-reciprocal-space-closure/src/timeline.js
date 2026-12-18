// EP01 RECIPROCAL SPACE CLOSURE — timeline (single source of timing). No voice-over (brief §7).
import { clamp01, smooth, easeInOut, easeOut, lerp } from '../../../../legacy/ck-biomechanics-3d/ck-core/web/ease.js';
export { clamp01, smooth, easeInOut, easeOut, lerp };
export const win = (t, a, b, fi = 0.3, fo = 0.3) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));

export const FPS = 30, DURATION = 54, OUTRO_T0 = 51;
// scenes = brief §5 (S07 46-53 is split: superimposition 46-51, logo + handle 51-54)
export const SC = { s1: [0, 5], s2: [5, 12], s3: [12, 19], s4: [19, 27], s5: [27, 38], s6: [38, 46], s7: [46, OUTRO_T0], outro: [OUTRO_T0, DURATION] };
// S02: schematic closing force without counter-moment -> tipping (ILLUSTRATIVE amounts)
export const UNC = { forces: [5.6, 6.4], move: [6.6, 10.4] };
// S03 side view: force line, CR, lever arm, moment, then the incisal edge change replayed
export const WHY = { reset: [12.0, 12.8], line: [13.0, 13.6], cr: [13.6, 14.2], arm: [14.3, 14.9], mom: [15.0, 15.6], tip: [16.0, 18.2] };
// S04: back to the initial position; segments one by one, then the two loops; close-up of the loop
export const SEG = { back: [19.0, 19.8], ant: [20.0, 20.7], left: [20.8, 21.5], right: [21.6, 22.3], loops: [22.6, 23.4], close: [23.6, 26.8] };
// S05: neutral -> activation (posterior arm pulled distally through the molar auxiliary tube, end cinched) -> force system
export const ACT = { neutral: [27.2, 28.6], pull: [28.6, 30.0], cinch: [30.0, 30.5], forces: [30.6, 31.4], moments: [31.6, 32.4], cr: [32.5, 33.1], mf: [33.2, 35.2], vert: [35.3, 37.9] };
// S06: reciprocal closure (time-lapse), loops deactivate with the movement
export const CLO = { p: [38.6, 45.4] };
// S07: superimposition
export const SUP = { ghost: [46.2, 47.0], line: [47.0, 47.8] };
export const HANDLE = '@dr.ck.ortho';
export const COAUTHOR = null;   // brief §7: co-author line reserved; set after the author's approval (drawn under the handle)

// [text, t0, t1, style]
export const TYPE = [
  ['RECIPROCAL SPACE CLOSURE', 0.4, 4.85, 'title'], ['WITHOUT INCISOR EXTRUSION', 0.8, 4.85, 'title_b'],
  ['UNCONTROLLED RETRACTION', 5.3, 11.9, 'h_red'], ['INCISOR EXTRUSION', 8.2, 11.9, 'sub_red'], ['LOSS OF VERTICAL CONTROL', 9.2, 11.9, 'sub_red2'],
  ['ONE POSSIBLE SCENARIO · SCHEMATIC', 5.6, 11.9, 'note'],
  ['LINE OF FORCE', 13.0, 18.9, 'list1'], ['CENTER OF RESISTANCE', 13.6, 18.9, 'list2'], ['MOMENT CONTROL', 15.0, 18.9, 'list3'],
  ['SCHEMATIC CR · NOT MEASURED', 13.7, 18.9, 'note'],
  ['SEGMENTAL MECHANICS', 19.9, 26.9, 'h'], ['SS 0.019 × 0.025″', 20.0, 22.5, 'spec'], ['TMA 0.017 × 0.025″', 22.6, 26.9, 'spec'], ['CENTERED T-LOOP', 23.6, 26.9, 'spec2'],
  ['RECIPROCAL FORCE SYSTEM', 30.6, 33.1, 'h'], ['MOMENT-TO-FORCE RATIO', 33.2, 35.25, 'h'], ['VERTICAL CONTROL', 35.3, 37.95, 'h'],
  ['NEUTRAL', 27.3, 28.6, 'tag'], ['ACTIVATION', 28.7, 30.5, 'tag'],
  ['ANTERIOR RETRACTION', 38.5, 45.9, 'list1'], ['POSTERIOR MESIALIZATION', 39.3, 45.9, 'list2'], ['VERTICAL POSITION MAINTAINED', 41.5, 45.9, 'list3t'],
  ['SPACE CLOSURE', 47.2, OUTRO_T0 + 0.4, 'title'], ['WITHOUT LOSS OF VERTICAL CONTROL', 47.6, OUTRO_T0 + 0.4, 'title_b2'],
];
