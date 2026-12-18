// CK WIRE LAB — wire kinematics core (no rendering dependency: runs in the browser and in Node for QA).
//
// A wire is ONE material strip of fixed length L, described in its own plane by curvature as a function of the
// material coordinate s (0…L). Nothing is morphed: every shape is the exact integral of a curvature program.
//   * plastic bends  (fabrication): arcs that start at a material point s0 and wrap around a beak of radius R.
//     While the plier closes, theta grows and the arc occupies [s0, s0 + R|theta|] — the wire wraps around the
//     working surface; the material length never changes. After release the arc stays (plastic set).
//   * elastic regions (activation / tooth movement): extra rotation spread uniformly over a FIXED material
//     interval. They vanish when the load is removed; plastic arcs do not.
// Positions are integrated exactly (piecewise-constant curvature -> straight lines and circular arcs).
// Units: mm, radians. Evidence level of any shape computed here: ILLUSTRATIVE (kinematic, not FEM / not
// beam theory) — see docs/scientific_review.md of the film.

export const INCH = 25.4;

/** Nominal rectangular section "0.017x0.025" (inches) -> half-sizes in mm.
 *  Convention (edgewise slot): the SMALL dimension lies in the bending plane of loops (occluso-gingival),
 *  the LARGE dimension is perpendicular to it (labio-lingual). a = in-plane half thickness, b = out-of-plane half width. */
export function section(spec) {
  const [p, q] = String(spec).toLowerCase().replace(/["in ]/g, '').split('x').map(Number);
  const small = Math.min(p, q), large = Math.max(p, q);
  return { name: `${small.toFixed(3).replace(/^0/, '0')} × ${large.toFixed(3).replace(/^0/, '0')} in`, a: small * INCH / 2, b: large * INCH / 2, inch: [small, large] };
}

/** Plastic bend. angle > 0 = turn to the left (counter-clockwise in the wire plane, travelling toward +s). */
export const bend = (id, s0, R, angle, meta = {}) => ({ id, s0, R, angle, ...meta });

/** Build the piecewise-constant curvature program for the current state.
 *  arcs:    [{s0, R, theta}] — theta = current plastic angle (0 … final)
 *  regions: [{s0, s1, dTheta}] — elastic rotation spread over a fixed material interval */
export function program(L, arcs, regions = []) {
  const pts = new Set([0, L]);
  const A = arcs.filter((a) => Math.abs(a.theta) > 1e-9).map((a) => ({ a: a.s0, b: a.s0 + a.R * Math.abs(a.theta), k: Math.sign(a.theta) / a.R }));
  const E = regions.filter((r) => Math.abs(r.dTheta) > 1e-12 && r.s1 > r.s0).map((r) => ({ a: r.s0, b: r.s1, k: r.dTheta / (r.s1 - r.s0) }));
  for (const x of [...A, ...E]) { pts.add(Math.max(0, Math.min(L, x.a))); pts.add(Math.max(0, Math.min(L, x.b))); }
  const bp = [...pts].sort((x, y) => x - y);
  const iv = [];
  for (let i = 0; i + 1 < bp.length; i++) {
    const a = bp[i], b = bp[i + 1]; if (b - a < 1e-9) continue;
    const m = (a + b) / 2; let k = 0;
    for (const x of A) if (m > x.a && m < x.b) k += x.k;
    for (const x of E) if (m > x.a && m < x.b) k += x.k;
    iv.push({ a, b, k });
  }
  // prefix states at interval starts (wire starts at origin, heading 0)
  let x = 0, y = 0, h = 0;
  for (const s of iv) { s.x = x; s.y = y; s.h = h; [x, y, h] = step(x, y, h, s.k, s.b - s.a); }
  return { L, iv, end: { x, y, h } };
}

function step(x, y, h, k, d) {
  if (Math.abs(k) < 1e-12) return [x + d * Math.cos(h), y + d * Math.sin(h), h];
  const h2 = h + k * d;
  return [x + (Math.sin(h2) - Math.sin(h)) / k, y - (Math.cos(h2) - Math.cos(h)) / k, h2];
}

/** State {x, y, h} at material coordinate s (raw program frame). */
export function stateAt(P, s) {
  s = Math.max(0, Math.min(P.L, s));
  let lo = 0, hi = P.iv.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (P.iv[m].a <= s) lo = m; else hi = m - 1; }
  const v = P.iv[lo]; const [x, y, h] = step(v.x, v.y, v.h, v.k, s - v.a); return { x, y, h };
}

/** Rigid 2D placement: returns f(s) -> {x,y,h} such that material point sRef sits at pose `at` = {x, y, h}. */
export function placed(P, sRef, at) {
  const r = stateAt(P, sRef), dh = at.h - r.h, c = Math.cos(dh), sn = Math.sin(dh);
  const f = (s) => { const q = stateAt(P, s), dx = q.x - r.x, dy = q.y - r.y; return { x: at.x + c * dx - sn * dy, y: at.y + sn * dx + c * dy, h: q.h + dh }; };
  f.P = P; f.sRef = sRef; f.at = at; return f;
}

/** Uniform samples of a placed wire in [sa, sb]. */
export function samples(f, sa, sb, ds = 0.05) {
  const n = Math.max(2, Math.ceil((sb - sa) / ds) + 1), out = [];
  for (let i = 0; i < n; i++) { const s = sa + (sb - sa) * i / (n - 1); out.push({ s, ...f(s) }); }
  return out;
}

/** Interpolate two rigid poses (shortest angle). */
export function lerpPose(p, q, u) {
  let dh = q.h - p.h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
  return { x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u, h: p.h + dh * u };
}

/** Newton solve: find unknowns u (array) such that g(u) = 0 (array, same size). Numeric Jacobian. */
export function newton(g, u0, { iters = 40, tol = 1e-7, h = 1e-5 } = {}) {
  let u = u0.slice();
  for (let it = 0; it < iters; it++) {
    const r = g(u); const err = Math.hypot(...r); if (err < tol) break;
    const n = u.length, J = [];
    for (let j = 0; j < n; j++) { const v = u.slice(); v[j] += h; const r2 = g(v); for (let i = 0; i < n; i++) { (J[i] ||= [])[j] = (r2[i] - r[i]) / h; } }
    const d = solveLinear(J, r.map((x) => -x)); if (!d) break;
    let lam = 1; for (let k = 0; k < 12; k++) { const v = u.map((x, i) => x + lam * d[i]); if (Math.hypot(...g(v)) < err) { u = v; break; } lam /= 2; if (k === 11) u = v; }
  }
  return u;
}
function solveLinear(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-14) return null; [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}

/** Minimum distance between two polylines of samples (for self-crossing checks), skipping neighbours within gap mm of s. */
export function selfClearance(pts, gap = 1.5) {
  let best = { d: Infinity };
  for (let i = 0; i < pts.length; i += 2) for (let j = i + 2; j < pts.length; j += 2) {
    if (Math.abs(pts[j].s - pts[i].s) < gap) continue;
    const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y); if (d < best.d) best = { d, si: pts[i].s, sj: pts[j].s };
  }
  return best;
}
