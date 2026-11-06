/**
 * Camera — Part C.
 *
 * The camera is plain data. viewProjection() turns it into P · V using YOUR
 * mat4.lookAt / mat4.perspective / mat4.orthographic / mat4.multiply.
 *
 * Until those exist it falls back to a fixed "fit the painting to the window"
 * matrix, so the starter shows your painting from the first `npm run dev`.
 * The panel tells you which of the two is active.
 *
 * Added for Part C: orbiting and zooming the main camera, a fixed inspection
 * camera, and the main camera's frustum as lines to look at from it.
 * Added for Part D: pickPainting(), to find where the mouse points on the painting.
 * Bonus 3: the orbit keeps the camera's orientation as a quaternion, and flyTo() slerps
 * smoothly to a saved viewpoint.
 */
import * as mat4 from '../math/mat4.js';
import * as Q from '../math/quat.js';
import { NotImplemented } from '../math/todo.js';
import { createPainterCamera } from './painterView.js';

export function createCamera() {
  return {
    eye: [0, 0, 2.8],
    target: [0, 0, 0],
    up: [0, 1, 0],
    fovY: Math.PI / 4, // radians
    near: 0.5,  // pushed out as far as we can (closest object is ~1.7 away), better depth precision
    far: 10,    // everything fits, even when we orbit and zoom out
    projection: 'perspective', // or 'orthographic'
    orthoHeight: 2.2, // world units visible vertically in orthographic mode
    // orbit around the target: the eye is worked out from these (see updateEye)
    rot: Q.identity(),   // the camera's orientation, as a quaternion (identity = in front, looking down −z)
    radius: 2.8,         // distance from the target
    fly: null,           // a slerp to a viewpoint, while it runs
  };
}

/** The fixed camera we use to look at the main camera and its frustum. */
export function createInspectionCamera() {
  return {
    eye: [5.2, 2.9, 5.2],   // front, right and above, far enough back to fit the whole frustum
    target: [0, 0, -3],
    up: [0, 1, 0],
    fovY: Math.PI / 3,
    near: 0.5,
    far: 60,
    projection: 'perspective',
  };
}

// puts the eye at radius from the target, turned by the quaternion; up turns with it,
// so it can never end up parallel to the view direction (no clamp needed)
function updateEye(cam) {
  const back = Q.rotateVector(cam.rot, [0, 0, cam.radius]);
  cam.eye = [cam.target[0] + back[0], cam.target[1] + back[1], cam.target[2] + back[2]];
  cam.up = Q.rotateVector(cam.rot, [0, 1, 0]);
}

/** Mouse drag: turns the camera around the target. dx, dy in pixels. */
export function orbit(cam, dx, dy) {
  cam.fly = null;   // dragging stops a flight
  const yaw = Q.fromAxisAngle([0, 1, 0], -dx * 0.01);     // left/right: about the world's y, so it goes first
  const pitch = Q.fromAxisAngle([1, 0, 0], -dy * 0.01);   // up/down: about the camera's own x, so it goes last
  cam.rot = Q.normalize(Q.mulAll(yaw, cam.rot, pitch));
  updateEye(cam);
}

// saved viewpoints: an orientation, a target, a distance and a fov
const painter = createPainterCamera();
const VIEWPOINTS = {
  front:   { rot: Q.identity(), target: [0, 0, 0], radius: 2.8, fovY: Math.PI / 4 },
  side:    { rot: Q.mulAll(Q.fromAxisAngle([0, 1, 0], -1.1), Q.fromAxisAngle([1, 0, 0], -0.25)), target: [0, 0, 0], radius: 3.2, fovY: Math.PI / 4 },
  above:   { rot: Q.fromAxisAngle([1, 0, 0], -1.0), target: [0, -0.3, 0], radius: 3.2, fovY: Math.PI / 4 },
  painter: { rot: Q.identity(), target: painter.target, radius: painter.eye[2], fovY: painter.fovY },
};
export const VIEWPOINT_NAMES = Object.keys(VIEWPOINTS);

/** Starts a smooth flight from where the camera is now to a saved viewpoint. */
export function flyTo(cam, name) {
  cam.fly = { from: { rot: cam.rot, target: cam.target, radius: cam.radius, fovY: cam.fovY }, to: VIEWPOINTS[name], t: 0 };
}

/** Call every frame: moves the flight on (it takes 1.5 s). */
export function updateFlight(cam, dt) {
  if (!cam.fly) return;
  const { from, to } = cam.fly;
  cam.fly.t = Math.min(1, cam.fly.t + dt / 1.5);
  const s = cam.fly.t * cam.fly.t * (3 - 2 * cam.fly.t);   // ease in and out (smoothstep)
  const mix = (a, b) => a + (b - a) * s;
  cam.rot = Q.slerp(from.rot, to.rot, s);                  // the shortest turn between the two orientations
  cam.target = from.target.map((v, i) => mix(v, to.target[i]));
  cam.orthoHeight *= mix(from.radius, to.radius) / cam.radius;   // keep orthographic zoom in step
  cam.radius = mix(from.radius, to.radius);
  cam.fovY = mix(from.fovY, to.fovY);
  updateEye(cam);
  if (cam.fly.t === 1) cam.fly = null;
}

/** Mouse wheel: moves the camera closer or further. */
export function zoom(cam, delta) {
  cam.fly = null;
  const r = Math.max(1.5, Math.min(8, cam.radius * Math.exp(delta * 0.001)));   // not too close, not too far (near 0.5, far 10)
  cam.orthoHeight *= r / cam.radius;   // orthographic has no perspective, so zoom by showing less
  cam.radius = r;
  updateEye(cam);
}

/**
 * The camera's frustum as 12 lines: the near rectangle, the far rectangle and 4 edges,
 * plus the camera's own axes at the eye (u red, v green, w blue: the rows of the view matrix).
 * We make everything in view space and move it into the world with invertRigid(view).
 */
export function frustumLines(cam, aspect) {
  const toWorld = mat4.invertRigid(mat4.lookAt(cam.eye, cam.target, cam.up));
  const corners = (d) => {   // the 4 corners at distance d in front of the camera
    const h = cam.projection === 'orthographic' ? cam.orthoHeight / 2 : d * Math.tan(cam.fovY / 2);
    const w = h * aspect;
    return [[-w, -h, -d], [w, -h, -d], [w, h, -d], [-w, h, -d]]
      .map((p) => mat4.transformVec4(toWorld, [...p, 1]).slice(0, 3));
  };
  const n = corners(cam.near), f = corners(cam.far);
  const NEAR = [1.0, 0.85, 0.1], FAR = [1.0, 0.35, 0.05];   // yellow near plane, orange for the rest
  const out = [];
  const line = (a, b, col) => out.push(...a, ...col, ...b, ...col);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    line(n[i], n[j], NEAR);
    line(f[i], f[j], FAR);
    line(n[i], f[i], FAR);
  }
  const at = (p) => mat4.transformVec4(toWorld, [...p, 1]).slice(0, 3);
  const eye = at([0, 0, 0]);
  line(eye, at([0.4, 0, 0]), [1, 0.2, 0.2]);   // u, right
  line(eye, at([0, 0.4, 0]), [0.2, 1, 0.2]);   // v, up
  line(eye, at([0, 0, 0.4]), [0.3, 0.5, 1]);   // w, back (the camera looks down −w)
  return new Float32Array(out);   // 30 vertices
}

/**
 * Where the mouse points on the painting (the plane z = 0), as [x, y], or null.
 * We shoot a ray from the camera through the mouse (ndc), move it into the world with
 * invertRigid(view), and see where it reaches z = 0.
 */
export function pickPainting(cam, aspect, ndc) {
  const toWorld = mat4.invertRigid(mat4.lookAt(cam.eye, cam.target, cam.up));
  let o, d;   // the ray in view space: start point (w = 1) and direction (w = 0)
  if (cam.projection === 'orthographic') {
    const h = cam.orthoHeight / 2;
    o = [ndc[0] * h * aspect, ndc[1] * h, 0, 1];   // parallel rays, each from its own spot
    d = [0, 0, -1, 0];
  } else {
    const h = Math.tan(cam.fovY / 2);
    o = [0, 0, 0, 1];                               // every ray starts at the eye
    d = [ndc[0] * h * aspect, ndc[1] * h, -1, 0];
  }
  const O = mat4.transformVec4(toWorld, o), D = mat4.transformVec4(toWorld, d);
  if (Math.abs(D[2]) < 1e-6) return null;           // looking along the painting
  const s = -O[2] / D[2];
  if (s < 0) return null;                           // the painting is behind us
  return [O[0] + s * D[0], O[1] + s * D[1]];
}

/**
 * @param {object} cam     from createCamera()
 * @param {number} aspect  canvas width / height
 * @param {number} paintingAspect  image width / height (only used by the fallback)
 * @returns {{ matrix: Float32Array, fallback: boolean, missing?: string }}
 */
export function viewProjection(cam, aspect, paintingAspect = 1) {
  try {
    const view = mat4.lookAt(cam.eye, cam.target, cam.up);
    let proj;
    if (cam.projection === 'orthographic') {
      const h = cam.orthoHeight / 2, w = h * aspect;
      proj = mat4.orthographic(-w, w, -h, h, cam.near, cam.far);
    } else {
      proj = mat4.perspective(cam.fovY, aspect, cam.near, cam.far);
    }
    return { matrix: mat4.multiply(proj, view), fallback: false };
  } catch (e) {
    if (!(e instanceof NotImplemented)) throw e;
    return { matrix: fitMatrix(aspect, paintingAspect), fallback: true, missing: e.message };
  }
}

/**
 * Placeholder used until Part C works: scales the painting quad (height 2,
 * width 2·paintingAspect, centred at the origin in the z = 0 plane) to fit
 * the canvas, and maps world z to depth so that +z is in front.
 * There is no camera here — do not build on this.
 */
function fitMatrix(aspect, paintingAspect) {
  const s = 0.92 * Math.min(1, aspect / paintingAspect);
  return new Float32Array([
    s / aspect, 0, 0, 0,
    0, s, 0, 0,
    0, 0, -0.05, 0,
    0, 0, 0.5, 1,
  ]);
}
