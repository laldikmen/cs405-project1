/**
 * Bonus · least-squares curve fit.
 *
 * With "freehand" on, Shift + drag draws a stroke on the painting (along a shape, like the
 * trunk). When you let go, we fit one cubic Bézier to the stroke with fitCubicBezier()
 * and show how far the stroke is from the curve, in painting pixels.
 */
import * as mat4 from '../math/mat4.js';
import * as curves from '../math/curves.js';

const COL = { stroke: [1, 1, 1], curve: [1.0, 0.3, 0.8], polygon: [0.75, 0.75, 0.75], end: [1.0, 0.3, 0.8], handle: [1, 1, 1] };
const Z = 0.002;   // lines sit a hair in front of the painting
const part = (t, s) => mat4.multiply(mat4.translate(...t), mat4.scale(...s));

// turns a list of points into line pairs: p0-p1, p1-p2, p2-p3…
function strip(points, col) {
  const out = [];
  for (let k = 0; k + 1 < points.length; k++) out.push(...points[k], Z, ...col, ...points[k + 1], Z, ...col);
  return new Float32Array(out);
}

export function createCurveFit(panel, painting) {
  const st = { on: false };
  let stroke = [], ctrl = null, drawing = false;

  const f = panel.folder('Bonus · Curve fit');
  const on = f.toggle('freehand', st, 'on');
  f.note('Shift + drag on the painting to draw, let go to fit (Part D hides meanwhile)');
  f.button('clear', () => { stroke = []; ctrl = null; out.set('draw a stroke'); });
  const out = f.text('draw a stroke');

  // how far each traced point is from the curve, in painting pixels (2 world units = 1048 px)
  const errors = (c) => stroke.map((d) => {
    const p = curves.cubicBezier(...c, curves.closestT(c, d));
    return Math.hypot(p[0] - d[0], p[1] - d[1]) * painting.size[1] / 2;
  });
  const rms = (e) => Math.sqrt(e.reduce((s, x) => s + x * x, 0) / e.length);

  function fit() {
    if (stroke.length < 4) { ctrl = null; out.set('draw a longer stroke'); return; }
    const first = curves.fitCubicBezier(stroke, 0);   // chord length only, to compare
    ctrl = curves.fitCubicBezier(stroke);
    const e = errors(ctrl), a = painting.aspect;
    const uv = ([x, y]) => `(${((x + a) / (2 * a)).toFixed(3)}, ${((1 - y) / 2).toFixed(3)})`;
    out.set(
`traced     ${stroke.length} points
RMS error  ${rms(errors(first)).toFixed(2)} px  (chord length only)
           ${rms(e).toFixed(2)} px  (after 20 re-fits)
max error  ${Math.max(...e).toFixed(2)} px
P0 ${uv(ctrl[0])}  P1 ${uv(ctrl[1])}
P2 ${uv(ctrl[2])}  P3 ${uv(ctrl[3])}`);
  }

  return {
    st,
    draw(pass, viewProj, mesh, lines) {
      if (!st.on) return;
      if (stroke.length > 1) lines.draw(pass, viewProj, strip(stroke, COL.stroke));
      if (!ctrl) return;
      const samples = [];
      for (let k = 0; k <= 100; k++) samples.push(curves.cubicBezier(...ctrl, k / 100));
      lines.draw(pass, viewProj, strip(samples, COL.curve));
      lines.draw(pass, viewProj, strip(ctrl, COL.polygon));
      ctrl.forEach((p, i) => {
        const size = i % 3 === 0 ? 0.03 : 0.022;
        mesh.draw(pass, viewProj, part([...p, size / 2 + 0.001], [size, size, size]), i % 3 === 0 ? COL.end : COL.handle);
      });
    },

    // Shift + press starts a new stroke, dragging adds points, letting go fits
    grab(hit) { stroke = [hit]; ctrl = null; drawing = true; return true; },
    move(hit) {
      const last = stroke[stroke.length - 1];
      if (drawing && Math.hypot(hit[0] - last[0], hit[1] - last[1]) > 0.005) stroke.push(hit);   // skip tiny steps
    },
    release() { if (drawing) { drawing = false; fit(); } },

    reset() { st.on = false; on.update(); stroke = []; ctrl = null; out.set('draw a stroke'); },
  };
}
