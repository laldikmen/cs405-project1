/**
 * curves — Part D.
 *
 * Points are plain arrays of any dimension: [x, y] in the plane of the
 * painting, or [x, y, z] in world space. Every function must work for both
 * (the tests use 2D and 3D). Return new arrays; never modify the inputs.
 *
 * A piecewise cubic Bézier curve is an array of segments, each segment being
 * four control points [P0, P1, P2, P3]. Consecutive segments share a joint:
 * segments[i][3] equals segments[i + 1][0].
 *
 * Tests: tests/curves.test.js
 */
import { todo } from './todo.js';

// a + (b − a) t, for points of any dimension
const lerp = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);

/* ---------------------------------------------------------- Bézier ------ */

/** The four cubic Bernstein basis values [B0(t), B1(t), B2(t), B3(t)]. */
export function bernstein3(t) {
  const u = 1 - t;
  return [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
}

/** Point on the cubic Bézier curve with control points p0..p3 at t ∈ [0, 1]. */
export function cubicBezier(p0, p1, p2, p3, t) {
  const [b0, b1, b2, b3] = bernstein3(t);
  return p0.map((_, i) => b0 * p0[i] + b1 * p1[i] + b2 * p2[i] + b3 * p3[i]);
}

/** First derivative dB/dt of the cubic Bézier at t (not normalised). */
export function cubicBezierTangent(p0, p1, p2, p3, t) {
  // derivative of B(t): 3(1−t)²(P1−P0) + 6(1−t)t(P2−P1) + 3t²(P3−P2)
  const u = 1 - t;
  return p0.map((_, i) => 3 * u * u * (p1[i] - p0[i]) + 6 * u * t * (p2[i] - p1[i]) + 3 * t * t * (p3[i] - p2[i]));
}

/**
 * de Casteljau's construction for any number of control points.
 * Returns every level, for drawing the construction:
 *   levels[0] = the input points (n points)
 *   levels[1] = n − 1 interpolated points
 *   …
 *   levels[n − 1] = [the point on the curve]
 */
export function deCasteljau(points, t) {
  const levels = [points.map((p) => [...p])];
  // keep blending neighbours by t until one point is left: that point is B(t)
  while (levels[levels.length - 1].length > 1) {
    const prev = levels[levels.length - 1];
    levels.push(prev.slice(1).map((p, k) => lerp(prev[k], p, t)));
  }
  return levels;
}

/* ----------------------------------------------- piecewise, C¹ joints --- */

/**
 * Given the last two control points P2, P3 of one segment, return the P1 of
 * the NEXT segment that makes the joint at P3 C¹-continuous.
 */
export function c1NextControl(p2, p3) {
  return p3.map((x, i) => 2 * x - p2[i]);   // mirror P2 through the joint: same direction, same length
}

/**
 * Evaluate a piecewise cubic Bézier at a global parameter u ∈ [0, 1] that
 * runs over the whole curve: with n segments, segment i covers
 * u ∈ [i/n, (i+1)/n]. u = 0 is the first P0, u = 1 the last P3.
 */
export function evalPiecewise(segments, u) {
  const n = segments.length;
  const s = Math.min(n - 1e-9, Math.max(0, u) * n), i = Math.floor(s);   // which segment, and how far along it
  return cubicBezier(...segments[i], s - i);
}

/* ---------------------------- second curve family: implement ONE -------- */
/* The tests skip whichever of the two you leave as a TODO, and fail only   */
/* if you implement neither.                                                */

/**
 * Uniform Catmull–Rom: the segment between p1 and p2 (passes through both),
 * t ∈ [0, 1], with tangents (p2 − p0)/2 at p1 and (p3 − p1)/2 at p2.
 */
export function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return p0.map((_, i) => f(p0[i], p1[i], p2[i], p3[i]));
}

/** Uniform cubic B-spline basis values [N0(t), N1(t), N2(t), N3(t)]. */
export function bsplineBasis(t) { return todo('curves.bsplineBasis'); }

/** Point on the uniform cubic B-spline segment controlled by p0..p3. */
export function bspline(p0, p1, p2, p3, t) { return todo('curves.bspline'); }

/* ---------------------------------------------- bonus · least-squares fit */

/** A t for each traced point: how far along the stroke it is, from 0 to 1 (chord length). */
export function chordLengths(points) {
  const d = [0];
  for (let i = 1; i < points.length; i++) d.push(d[i - 1] + Math.hypot(...points[i].map((x, k) => x - points[i - 1][k])));
  return d.map((x) => x / (d[d.length - 1] || 1));
}

/**
 * The t on the Bézier [p0, p1, p2, p3] closest to point d. We try 100 values of t, then
 * look again more finely around the best one, three times.
 */
export function closestT(ctrl, d) {
  const dist = (t) => Math.hypot(...cubicBezier(...ctrl, t).map((x, i) => x - d[i]));
  let best = 0, step = 0.01;
  for (let k = 0; k <= 100; k++) if (dist(k * step) < dist(best)) best = k * step;
  for (let round = 0; round < 3; round++) {
    const from = best - step;
    step /= 10;
    for (let k = 0; k <= 20; k++) {
      const t = Math.min(1, Math.max(0, from + k * step));
      if (dist(t) < dist(best)) best = t;
    }
  }
  return best;
}

// P0, P3 fixed at the ends; P1, P2 minimise Σ |B(tᵢ) − dᵢ|². Setting the derivatives to 0
// gives a 2×2 system (the same one for x and for y), solved with Cramer's rule.
function solveP1P2(points, ts) {
  const p0 = points[0], p3 = points[points.length - 1];
  let a11 = 0, a12 = 0, a22 = 0;
  const r1 = p0.map(() => 0), r2 = p0.map(() => 0);
  points.forEach((d, i) => {
    const [b0, b1, b2, b3] = bernstein3(ts[i]);
    a11 += b1 * b1; a12 += b1 * b2; a22 += b2 * b2;
    d.forEach((x, k) => { const r = x - b0 * p0[k] - b3 * p3[k]; r1[k] += b1 * r; r2[k] += b2 * r; });
  });
  const det = a11 * a22 - a12 * a12;
  if (Math.abs(det) < 1e-12) return [p0, lerp(p0, p3, 1 / 3), lerp(p0, p3, 2 / 3), p3];   // too few points: a straight line
  return [p0, r1.map((x, k) => (a22 * x - a12 * r2[k]) / det), r2.map((x, k) => (a11 * x - a12 * r1[k]) / det), p3];
}

/**
 * Least-squares fit of ONE cubic Bézier to points traced by hand. Returns [P0, P1, P2, P3].
 * First fit with chord-length t's, then `passes` times: give each point the t of its closest
 * spot on the curve and fit again. On a tight bend this takes the error from ~15 px to ~0.
 */
export function fitCubicBezier(points, passes = 20) {
  let ctrl = solveP1P2(points, chordLengths(points));
  for (let k = 0; k < passes; k++) ctrl = solveP1P2(points, points.map((d) => closestT(ctrl, d)));
  return ctrl;
}
