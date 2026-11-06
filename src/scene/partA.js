/**
 * Part A — transformations.
 *
 * Three objects in front of the painting (z > 0):
 *   • a rowboat with a rower, moved with the sliders, with a T·R·S / S·R·T switch,
 *     turning about its centre or about its bow
 *   • a mooring post at the water's edge
 *   • a bench on the sandy cliff, under the trees
 *
 * Each object is a few cubes. M places the whole object, and each piece's own
 * offset and size go on the right of M. Colours are picked from the painting.
 */
import * as mat4 from '../math/mat4.js';
import { axes } from './geometry.js';

const COL = {
  hull:  [0.88, 0.80, 0.63],   // the rowboat on the water, right of the pier
  wood:  [0.47, 0.33, 0.20],
  post:  [0.44, 0.36, 0.16],   // the shadowed side of the tree trunks
  bench: [0.66, 0.55, 0.22],   // the ochre of the pier-house roof
  rower: [0.24, 0.18, 0.12],   // the small dark figure sitting in the rowboat
  skin:  [0.72, 0.55, 0.40],
};

// one piece of an object: move the cube to its spot, then size it
const part = (t, s) => mat4.multiply(mat4.translate(...t), mat4.scale(...s));

// the rowboat is about 0.3 long, front pointing to +x, bottom at y = 0
const ROWBOAT = [
  [part([0, 0.02, 0], [0.24, 0.04, 0.10]), COL.hull],                                   // hull
  [mat4.mulAll(mat4.translate(0.12, 0.02, 0), mat4.rotateY(Math.PI / 4),
               mat4.scale(0.07, 0.04, 0.07)), COL.hull],                                // pointed front: a box turned 45°
  [part([-0.02, 0.045, 0], [0.025, 0.01, 0.09]), COL.wood],                             // seat
  [part([-0.02, 0.085, 0], [0.04, 0.07, 0.05]), COL.rower],                             // rower's body
  [part([-0.02, 0.14, 0], [0.03, 0.03, 0.03]), COL.skin],                               // rower's head
];
const POST = [
  [part([0, 0.09, 0], [0.035, 0.18, 0.035]), COL.post],
  [part([0, 0.185, 0], [0.05, 0.012, 0.05]), COL.wood],                                 // cap
];
const BENCH = [
  [part([0, 0.06, 0], [0.24, 0.012, 0.07]), COL.bench],                                 // seat
  [part([0, 0.105, -0.03], [0.24, 0.05, 0.01]), COL.bench],                             // back
  [part([-0.105, 0.03, 0], [0.015, 0.06, 0.06]), COL.wood],                             // legs
  [part([0.105, 0.03, 0], [0.015, 0.06, 0.06]), COL.wood],
];

// the post and the bench don't move, we place them once (the post keeps its size, so no S)
const POST_M = mat4.mulAll(mat4.translate(-0.15, -0.80, 0.35), mat4.rotateY(0.3));
const BENCH_M = mat4.mulAll(mat4.translate(-0.80, -0.72, 0.40), mat4.rotateY(0.35), mat4.scale(1.2, 1.2, 1.2));

const AXES = axes(0.15);

// starting values: from the starting camera the boat sits right on the painted rowboat
// (painted one is at (0.97, −0.42); at z = 0.5 things look 1.22× as far from the centre, so × 0.82).
// Scale 0.5 is about twice the painted boat (0.2 matches it). In S·R·T it jumps to
// about (0.23, −0.17, 0.41), next to the pier house and still in front of the painting.
const DEFAULT = { tx: 0.80, ty: -0.34, tz: 0.5, angle: -0.5, s: 0.5, order: 'T·R·S', pivot: 'centre' };
const BOW = [0.155, 0, 0];   // the tip of the bow, in the boat's own units

export function createPartA(panel) {
  const st = { ...DEFAULT };

  const f = panel.folder('Part A · Transformations');
  const sliders = [
    f.slider('translate x', st, 'tx', -1.5, 1.5, 0.01),
    f.slider('translate y', st, 'ty', -1, 1, 0.01),
    f.slider('translate z', st, 'tz', 0, 1.5, 0.01),
    f.slider('rotate y', st, 'angle', -Math.PI, Math.PI, 0.01),
    f.slider('scale', st, 's', 0.2, 2.5, 0.01),
  ];
  const order = f.select('order', ['T·R·S', 'S·R·T'], st.order, (v) => (st.order = v));
  const pivot = f.select('rotate about', ['centre', 'bow'], st.pivot, (v) => (st.pivot = v));
  f.note('about the bow: R becomes T(c) · R · T(−c), c = the bow after scaling');
  f.note('M = T · R · S   — scale, then rotate, then translate');
  const trsOut = f.text();
  f.note('M = S · R · T   — translate first, so R and S act on the offset too');
  const srtOut = f.text();

  let boatM = mat4.identity();

  return {
    update() {
      const T = mat4.translate(st.tx, st.ty, st.tz);
      // turning about a point c that is not the origin: move c to the origin, turn, move it back
      const c = BOW.map((v) => v * st.s);
      const R = st.pivot === 'bow'
        ? mat4.mulAll(mat4.translate(...c), mat4.rotateY(st.angle), mat4.translate(-c[0], -c[1], -c[2]))
        : mat4.rotateY(st.angle);
      const S = mat4.scale(st.s, st.s, st.s);
      const TRS = mat4.mulAll(T, R, S);
      const SRT = mat4.mulAll(S, R, T);
      boatM = st.order === 'T·R·S' ? TRS : SRT;
      trsOut.set(mat4.format(TRS));
      srtOut.set(mat4.format(SRT));
      trsOut.el.classList.toggle('warn', st.order === 'T·R·S');   // the one in use turns yellow
      srtOut.el.classList.toggle('warn', st.order === 'S·R·T');
    },

    draw(pass, viewProj, mesh, lines, debugAxes) {
      for (const [M, parts] of [[boatM, ROWBOAT], [POST_M, POST], [BENCH_M, BENCH]]) {
        for (const [shape, colour] of parts) mesh.draw(pass, viewProj, mat4.multiply(M, shape), colour);
        if (debugAxes) lines.draw(pass, mat4.multiply(viewProj, M), AXES);   // show each object's axes
      }
    },

    reset() {
      Object.assign(st, DEFAULT);
      sliders.forEach((s) => s.update());
      order.set(st.order);
      pivot.set(st.pivot);
    },
  };
}
