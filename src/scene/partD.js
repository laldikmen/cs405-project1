/**
 * Part D — curves over the painting.
 *
 * We trace the left edge of the big tree trunk with 3 Bézier segments (C¹ at the joints),
 * or with Catmull–Rom through the joints. A black cat climbs up along the curve.
 * Shift + drag moves a point, Shift + click adds a segment.
 *
 * Like on the explorer page, the points are one list: joints at 0, 3, 6, 9… and the
 * handles in between. They sit on the painting (z = 0), in world units.
 */
import * as mat4 from '../math/mat4.js';
import * as curves from '../math/curves.js';
import { curveToJSON, downloadJSON } from './curveExport.js';
import { ribbon } from '../render/lines.js';

// the trunk's left edge, from where it meets the sand up into the leaves, measured on
// the painting (u to the right, v down)
const TRUNK = [
  [0.3688, 0.8063], [0.3774, 0.7797], [0.3842, 0.7521],
  [0.3961, 0.7252], [0.4080, 0.6983], [0.4158, 0.6672],
  [0.4219, 0.6298], [0.4280, 0.5924], [0.4616, 0.5216],
  [0.4844, 0.4771],
];

// sRGB colours, the same ones as on the explorer page
const COL = {
  curve:   [1.00, 0.84, 0.29],
  polygon: [0.75, 0.75, 0.75],
  levels:  [[0.44, 0.70, 0.88], [0.49, 0.77, 0.47], [0.94, 0.48, 0.29]],   // de Casteljau levels 1, 2, 3
  joint:   [0.71, 0.27, 0.11],
  handle:  [1.00, 1.00, 1.00],
  cat:     [0.07, 0.07, 0.08],   // the black cat
  eye:     [0.95, 0.80, 0.20],
};

// ribbons sit a hair in front of the painting, each layer a bit further, so they never hide each other
const Z = { polygon: 0.002, levels: 0.003, curve: 0.004 };
const W = { curve: 0.008, thin: 0.004 };   // ribbon widths: the curve, and the construction lines
const part = (t, s) => mat4.multiply(mat4.translate(...t), mat4.scale(...s));
// the cat looks along +x (so we can turn it with the tangent), back up, paws down at −y
const CAT = [
  [part([0, 0, 0.012], [0.06, 0.024, 0.022]), COL.cat],                                   // body
  [part([0.04, 0.008, 0.012], [0.024, 0.022, 0.022]), COL.cat],                           // head
  [part([0.034, 0.022, 0.012], [0.006, 0.01, 0.006]), COL.cat],                           // ears
  [part([0.046, 0.022, 0.012], [0.006, 0.01, 0.006]), COL.cat],
  [part([0.046, 0.012, 0.0235], [0.005, 0.005, 0.002]), COL.eye],                         // eye (the side we see)
  [part([0.022, -0.016, 0.005], [0.007, 0.014, 0.007]), COL.cat],                         // front legs (arms)
  [part([0.022, -0.016, 0.019], [0.007, 0.014, 0.007]), COL.cat],
  [part([-0.022, -0.016, 0.005], [0.007, 0.014, 0.007]), COL.cat],                        // back legs
  [part([-0.022, -0.016, 0.019], [0.007, 0.014, 0.007]), COL.cat],
  [mat4.mulAll(mat4.translate(-0.040, 0.017, 0.012), mat4.rotateZ(-0.7),
               mat4.scale(0.035, 0.006, 0.006)), COL.cat],                                // tail: starts inside the back, goes up and back
];

const DEFAULT = { mode: 'bezier', t: 0.45, casteljau: true, polygon: true, animate: false, cat: true };

export function createPartD(panel, painting, paintingId) {
  const st = { ...DEFAULT };
  const a = () => painting.aspect;
  const fromUV = ([u, v]) => [(2 * u - 1) * a(), 1 - 2 * v];   // painting → world
  let pts = TRUNK.map(fromUV);
  let drag = -1;

  const segments = () => {
    const s = [];
    for (let i = 0; i + 3 < pts.length; i += 3) s.push(pts.slice(i, i + 4));
    return s;
  };
  const joints = () => pts.filter((_, i) => i % 3 === 0);
  // which Bézier segment u is on, and how far along it
  const locate = (u) => {
    const S = segments(), s = Math.min(S.length - 1e-9, u * S.length), i = Math.floor(s);
    return { seg: S[i], t: s - i };
  };

  // the point on the curve at u ∈ [0, 1], for either curve type
  function curveAt(u) {
    if (st.mode === 'bezier') return curves.evalPiecewise(segments(), u);
    const K = joints(), n = K.length - 1, s = Math.min(n - 1e-9, u * n), i = Math.floor(s);
    return curves.catmullRom(K[Math.max(0, i - 1)], K[i], K[i + 1], K[Math.min(n, i + 2)], s - i);   // at the ends we reuse the end joint
  }
  function tangentAt(u) {
    if (st.mode === 'bezier') { const { seg, t } = locate(u); return curves.cubicBezierTangent(...seg, t); }
    const p = curveAt(Math.min(1, u + 1e-3)), q = curveAt(Math.max(0, u - 1e-3));   // Catmull–Rom: a tiny step either side
    return [p[0] - q[0], p[1] - q[1]];
  }

  // C¹: after dragging a handle next to a joint, the handle on the other side mirrors it
  function enforceC1(moved) {
    if (st.mode !== 'bezier') return;
    for (let k = 3; k < pts.length - 1; k += 3) {
      if (moved === k - 1) pts[k + 1] = curves.c1NextControl(pts[k - 1], pts[k]);
      else if (moved === k + 1) pts[k - 1] = curves.c1NextControl(pts[k + 1], pts[k]);
    }
  }

  // ------------------------------------------------------------ panel
  const f = panel.folder('Part D · Curves');
  const mode = f.select('curve', [{ value: 'bezier', label: 'Bézier (piecewise, C¹)' },
    { value: 'cr', label: 'Catmull–Rom (through the joints)' }], st.mode, (v) => (st.mode = v));
  const toggles = [f.toggle('de Casteljau', st, 'casteljau'), f.toggle('control polygon', st, 'polygon'),
    f.toggle('animate', st, 'animate'), f.toggle('cat', st, 'cat')];   // hide the cat to see de Casteljau clearly
  const tSlider = f.slider('t', st, 't', 0, 1, 0.005);
  f.button('export JSON', () => downloadJSON(curveToJSON({
    painting: paintingId(), kind: st.mode === 'bezier' ? 'bezier-c1' : 'catmull-rom',
    segments: segments(), points: joints(), aspect: a(),
  })));
  f.note('Shift + drag a point to move it · Shift + click to add a segment');
  const out = f.text();

  return {
    update(dt) {
      if (st.animate) { st.t = (st.t + 0.12 * dt) % 1; tSlider.update(); }
      const c = curveAt(st.t);
      out.set(
`curve    ${st.mode === 'bezier' ? 'piecewise cubic Bézier' : 'Catmull–Rom'}
segments ${st.mode === 'bezier' ? segments().length : joints().length - 1}
t        ${st.t.toFixed(3)}
C(t)     (${((c[0] + a()) / (2 * a())).toFixed(3)}, ${((1 - c[1]) / 2).toFixed(3)}) on the painting`);
    },

    draw(pass, viewProj, mesh, lines) {
      // the curve itself, 200 little lines
      const samples = [];
      for (let k = 0; k <= 200; k++) samples.push(curveAt(k / 200));
      lines.draw(pass, viewProj, ribbon(samples, W.curve, COL.curve, Z.curve), 'triangle-list');

      if (st.mode === 'bezier') {
        if (st.polygon) lines.draw(pass, viewProj, ribbon(pts, W.thin, COL.polygon, Z.polygon), 'triangle-list');
        if (st.casteljau) {   // every level of de Casteljau for the segment that t is on
          const { seg, t } = locate(st.t);
          const levels = curves.deCasteljau(seg, t);
          for (let d = 1; d < levels.length; d++) {
            if (levels[d].length > 1) lines.draw(pass, viewProj, ribbon(levels[d], W.thin, COL.levels[d - 1], Z.levels), 'triangle-list');
            for (const p of levels[d]) mesh.draw(pass, viewProj, part([...p, 0.007], [0.012, 0.012, 0.012]), COL.levels[d - 1]);
          }
        }
      }

      // control points: joints a bit bigger than handles (Catmull–Rom only uses the joints)
      pts.forEach((p, i) => {
        const joint = i % 3 === 0;
        if (!joint && st.mode !== 'bezier') return;
        const size = joint ? 0.03 : 0.022;
        mesh.draw(pass, viewProj, part([...p, size / 2 + 0.001], [size, size, size]), joint ? COL.joint : COL.handle);
      });

      // the cat at C(t), turned so that it looks along the tangent
      if (!st.cat) return;
      const p = curveAt(st.t), tg = tangentAt(st.t);
      const M = mat4.mulAll(mat4.translate(p[0], p[1], 0), mat4.rotateZ(Math.atan2(tg[1], tg[0])), mat4.scale(1.5, 1.5, 1.5));   // T·R·S, 1.5× bigger
      for (const [shape, colour] of CAT) mesh.draw(pass, viewProj, mat4.multiply(M, shape), colour);
    },

    // mouse on the painting at hit = [x, y]: grab the closest point, or add a segment
    grab(hit) {
      let best = -1, bd = 0.04;   // only points closer than 0.04 to the mouse
      pts.forEach((q, i) => {
        if (i % 3 !== 0 && st.mode !== 'bezier') return;
        const d = Math.hypot(q[0] - hit[0], q[1] - hit[1]);
        if (d < bd) { bd = d; best = i; }
      });
      if (best >= 0) { drag = best; return true; }
      const n = pts.length - 1;   // nothing close: a new segment from the last joint to here, C¹ at the joint
      const p1 = curves.c1NextControl(pts[n - 1], pts[n]);
      pts.push(p1, [(p1[0] + hit[0]) / 2, (p1[1] + hit[1]) / 2], hit);
      drag = pts.length - 1;
      return true;
    },
    move(hit) {
      if (drag < 0) return;
      if (drag % 3 === 0) {   // a joint takes its two handles with it
        const dx = hit[0] - pts[drag][0], dy = hit[1] - pts[drag][1];
        for (const i of [drag - 1, drag + 1]) if (pts[i]) pts[i] = [pts[i][0] + dx, pts[i][1] + dy];
      }
      pts[drag] = hit;
      enforceC1(drag);
    },
    release() { drag = -1; },

    reset() {
      Object.assign(st, DEFAULT);
      pts = TRUNK.map(fromUV);
      mode.set(st.mode);
      toggles.forEach((t) => t.update());
      tSlider.update();
    },
  };
}
