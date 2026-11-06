/**
 * Bonus · painter's view — a camera matched to the painting's own perspective.
 *
 * The painting is the painter's window (Alberti). We assume the painter looked level, so the
 * horizon is at eye height, and use similar triangles with the pier house to find the eye.
 * One guess sets the scale: the house (with its platform) is 9 m tall and 200 m away.
 *
 * The 3D stand-ins are built in metres around the eye, then T(eye) · S(k) shrinks them
 * towards the eye so they fit in front of the canvas. Each point only slides along its own
 * ray, so from the eye they look exactly the same.
 */
import * as mat4 from '../math/mat4.js';

// measured on the painting, in pixels (1280 × 1048)
const PX = { horizon: 649, roof: 709, walls: 777, water: 816, houseL: 842, houseR: 971,
  platformL: 640, platformR: 1027, pierL: 400, deckTop: 780, deckBottom: 788 };
const HOUSE_H = 9;   // guess: from the water to the roof of the pier house, in metres
const DIST = 200;    // guess: from the painter to the pier house, in metres

const a = 1280 / 1048;
const px = (x) => (2 * x / 1280 - 1) * a;   // pixels → painting units, like the painting quad
const py = (y) => 1 - 2 * y / 1048;

const yH = py(PX.horizon);
const f = (py(PX.roof) - py(PX.water)) * DIST / HOUSE_H;   // how far the eye is from the canvas
const toM = DIST / f;                                       // painting units → metres at the pier
const eyeHeight = (yH - py(PX.water)) * toM;                // above the water

const EYE = [0, yH, f];                   // level with the horizon, in front of the middle of the canvas
const FOV = 2 * Math.atan((1 - yH) / f);  // just wide enough for the top of the painting
const k = (f - 0.5) / DIST;               // shrink so the house front ends up at z = 0.5
const M = mat4.multiply(mat4.translate(...EYE), mat4.scale(k, k, k));

export function createPainterCamera() {
  return {
    eye: [...EYE], target: [0, yH, 0], up: [0, 1, 0],
    fovY: FOV,
    near: 0.5, far: 10, projection: 'perspective',
  };
}

// ------------------------------------------------------------ stand-ins, in metres, around the eye (it looks down −z)
const X = (x) => px(x) * toM;
const Y = (y) => (py(y) - yH) * toM;

// a box as 12 lines
function box(x0, x1, y0, y1, z0, z1, col) {
  const c = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
  return edges.flatMap(([i, j]) => [...c[i], ...col, ...c[j], ...col]);
}

// a grid on the water, so you can see it run off towards the horizon
function water(col) {
  const out = [];
  for (let x = -90; x <= 90; x += 15) out.push(x, -eyeHeight, -40, ...col, x, -eyeHeight, -DIST - 20, ...col);
  for (let z = -40; z >= -DIST - 20; z -= 20) out.push(-90, -eyeHeight, z, ...col, 90, -eyeHeight, z, ...col);
  return out;
}

const CYAN = [0.3, 0.9, 1.0], BLUE = [0.3, 0.55, 1.0], PINK = [1.0, 0.3, 0.8];
const STAND_INS = new Float32Array([
  ...box(X(PX.houseL), X(PX.houseR), Y(PX.walls), Y(PX.roof), -DIST - 10, -DIST, CYAN),              // pier house
  ...box(X(PX.platformL), X(PX.platformR), Y(PX.water), Y(PX.walls), -DIST - 15, -DIST + 5, CYAN),   // platform
  ...box(X(PX.pierL), X(PX.platformL), Y(PX.deckBottom), Y(PX.deckTop), -DIST - 2, -DIST + 2, CYAN), // pier deck
  ...water(BLUE),
]);
// the horizon: everything at eye height meets the canvas on this line
const HORIZON = new Float32Array([-a, yH, 0.003, ...PINK, a, yH, 0.003, ...PINK]);

export function createPainterView(panel) {
  const st = { on: false };

  const folder = panel.folder("Bonus · Painter's view");
  const on = folder.toggle('stand-ins', st, 'on');
  folder.note('then View → painter (Parts A and B hide, so the painting shows)');
  folder.text(
`horizon    y = ${yH.toFixed(3)}  (${PX.horizon} px)
eye        ${eyeHeight.toFixed(1)} m above the water
distance   f = ${f.toFixed(2)} from the canvas
fovY       ${(FOV * 180 / Math.PI).toFixed(1)}°
guesses    house ${HOUSE_H} m tall, ${DIST} m away`);

  return {
    st,
    draw(pass, viewProj, lines) {
      if (!st.on) return;
      lines.draw(pass, mat4.multiply(viewProj, M), STAND_INS);
      lines.draw(pass, viewProj, HORIZON);
    },
    reset() { st.on = false; on.update(); },
  };
}
