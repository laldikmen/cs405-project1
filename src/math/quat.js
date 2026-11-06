// Quaternions — for bonus 3, the orbit camera. Filled in from the Lab 3 starter.
//
//   q = (n̂ sin(θ/2), cos(θ/2))          ← the HALF angle
//   q1q2 = (w1v2 + w2v1 + v1×v2,  w1w2 − v1·v2)
//   slerp(a,b,t) = (sin((1−t)Ω)a + sin(tΩ)b) / sin Ω,   Ω = arccos(a·b)
// A quaternion is stored as [x, y, z, w]. Tests: tests/quat.test.js

export const identity = () => [0, 0, 0, 1];

export function fromAxisAngle(axis, angle) {
  const L = Math.hypot(axis[0], axis[1], axis[2]) || 1;
  const s = Math.sin(angle / 2) / L;   // half angle, and the axis normalised in one go
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
}

// q1 · q2 — apply q2 first, then q1. The cross product in the vector part is why
// quaternion multiplication does not commute.
export function multiply(a, b) {
  const [ax, ay, az, aw] = a, [bx, by, bz, bw] = b;
  return [
    aw*bx + ax*bw + ay*bz - az*by,
    aw*by - ax*bz + ay*bw + az*bx,
    aw*bz + ax*by - ay*bx + az*bw,
    aw*bw - ax*bx - ay*by - az*bz,
  ];
}

export const mulAll = (...qs) => qs.reduce(multiply);

export function normalize(q) {
  const L = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0]/L, q[1]/L, q[2]/L, q[3]/L];
}

export const conjugate = q => [-q[0], -q[1], -q[2], q[3]];
export const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2] + a[3]*b[3];
export const negate = q => [-q[0], -q[1], -q[2], -q[3]];

// rotate a vector directly:  v' = q v q*
export function rotateVector(q, v) {
  const [x, y, z, w] = q;
  // t = 2 (qv × v);  v' = v + w t + qv × t     (the cheap expansion)
  const tx = 2 * (y*v[2] - z*v[1]);
  const ty = 2 * (z*v[0] - x*v[2]);
  const tz = 2 * (x*v[1] - y*v[0]);
  return [
    v[0] + w*tx + y*tz - z*ty,
    v[1] + w*ty + z*tx - x*tz,
    v[2] + w*tz + x*ty - y*tx,
  ];
}

// column-major 4×4, like our mat4: m[4*col + row]
export function toMat4(q) {
  const [x, y, z, w] = normalize(q);
  return new Float32Array([
    1 - 2*(y*y + z*z), 2*(x*y + w*z),     2*(x*z - w*y),     0,   // column 0
    2*(x*y - w*z),     1 - 2*(x*x + z*z), 2*(y*z + w*x),     0,   // column 1
    2*(x*z + w*y),     2*(y*z - w*x),     1 - 2*(x*x + y*y), 0,   // column 2
    0, 0, 0, 1,
  ]);
}

export function axisAngleOf(q) {
  const n = normalize(q);
  const angle = 2 * Math.acos(Math.min(1, Math.max(-1, n[3])));
  const s = Math.sqrt(Math.max(0, 1 - n[3]*n[3]));
  if (s < 1e-6) return { axis: [0, 1, 0], angle: 0 };
  return { axis: [n[0]/s, n[1]/s, n[2]/s], angle };
}

// Spherical linear interpolation: constant speed along the shortest arc.
export function slerp(a, b, t) {
  a = normalize(a); b = normalize(b);
  let d = dot(a, b);
  if (d < 0) { b = negate(b); d = -d; }        // q and −q are the same rotation: take the short way
  if (d > 0.9995) return nlerp(a, b, t);       // almost the same: sin Ω ≈ 0, so just lerp
  const O = Math.acos(d);
  const wa = Math.sin((1 - t) * O) / Math.sin(O), wb = Math.sin(t * O) / Math.sin(O);
  return [0, 1, 2, 3].map(i => wa * a[i] + wb * b[i]);
}

// plain lerp + normalize — same path as slerp, but not at constant speed
export function nlerp(a, b, t) {
  if (dot(a, b) < 0) b = negate(b);            // the −q flip here too
  return normalize([0, 1, 2, 3].map(i => a[i] + (b[i] - a[i]) * t));
}
