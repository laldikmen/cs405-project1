/**
 * The scene: puts all the parts together.
 * main.js calls update() and draw() every frame, and reset() from the reset button.
 *
 *   Part A  scene/partA.js — the three objects and the T·R·S / S·R·T switch
 *   Part B  scene/partB.js — the pier as a scene graph, with a swinging flag
 *
 *   Part C  scene/camera.js — the main camera's frustum, drawn here when given
 *   Part D  scene/partD.js — the curve traced over the tree trunk
 *   Bonus   scene/painterView.js — the painter's camera and the 3D stand-ins
 *
 * Boxes are drawn with render/mesh.js and lines with render/lines.js.
 */
import { MeshRenderer } from '../render/mesh.js';
import { LineRenderer } from '../render/lines.js';
import { createPartA } from './partA.js';
import { createPartB } from './partB.js';
import { createPartD } from './partD.js';
import { createPainterView } from './painterView.js';

export function createScene({ gpu, renderer, painting, panel, paintingId }) {
  const mesh = new MeshRenderer(gpu, renderer);
  const lines = new LineRenderer(gpu, renderer);
  const state = {
    debugAxes: false,
  };

  const partA = createPartA(panel);
  const partB = createPartB(panel);
  const partD = createPartD(panel, painting, paintingId);
  const painter = createPainterView(panel);

  const f = panel.folder('Debug');
  f.toggle('debug axes', state, 'debugAxes');

  return {
    update(dt) {
      partA.update();
      partB.update(dt);
      partD.update(dt);
    },

    // viewProj is P · V; frustum is only given when we look from the inspection camera
    draw(pass, viewProj, frustum) {
      mesh.begin();
      lines.begin();
      if (!painter.st.on) {   // with the stand-ins on we hide A and B, so the painting shows underneath
        partA.draw(pass, viewProj, mesh, lines, state.debugAxes);
        partB.draw(pass, viewProj, mesh, lines, state.debugAxes);
      }
      painter.draw(pass, viewProj, lines);
      partD.draw(pass, viewProj, mesh, lines);
      if (frustum) lines.draw(pass, viewProj, frustum);   // already in world space, so no M
    },

    reset() {
      partA.reset();
      partB.reset();
      partD.reset();
      painter.reset();
    },

    // Part D: the mouse on the painting (hit = [x, y])
    grab: (hit) => partD.grab(hit),
    move: (hit) => partD.move(hit),
    release: () => partD.release(),
  };
}
