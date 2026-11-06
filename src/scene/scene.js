/**
 * The scene: puts all the parts together.
 * main.js calls update() and draw() every frame, and reset() from the reset button.
 *
 *   Part A  scene/partA.js — the three objects and the T·R·S / S·R·T switch
 *   Part B  scene/partB.js — the pier as a scene graph, with a swinging flag
 *
 * Boxes are drawn with render/mesh.js and lines with render/lines.js.
 */
import { MeshRenderer } from '../render/mesh.js';
import { LineRenderer } from '../render/lines.js';
import { createPartA } from './partA.js';
import { createPartB } from './partB.js';

export function createScene({ gpu, renderer, painting, panel }) {
  const mesh = new MeshRenderer(gpu, renderer);
  const lines = new LineRenderer(gpu, renderer);
  const state = {
    debugAxes: false,
  };

  const partA = createPartA(panel);
  const partB = createPartB(panel);

  const f = panel.folder('Debug');
  f.toggle('debug axes', state, 'debugAxes');

  return {
    state,

    update(dt) {
      partA.update();
      partB.update(dt);
    },

    /** @param {GPURenderPassEncoder} pass  @param {Float32Array} viewProj  P · V */
    draw(pass, viewProj) {
      mesh.begin();
      lines.begin();
      partA.draw(pass, viewProj, mesh, lines, state.debugAxes);
      partB.draw(pass, viewProj, mesh, lines, state.debugAxes);
    },

    reset() {
      partA.reset();
      partB.reset();
    },
  };
}
