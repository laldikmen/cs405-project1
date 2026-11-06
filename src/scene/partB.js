/**
 * Part B — scene graph.
 *
 * The pier from the painting as a tree of SceneNodes. Each node only knows where it
 * is relative to its parent, and the flag on the pier-house roof swings in the wind.
 *
 *   shore (no mesh, just a starting point)
 *   └─ pier
 *      ├─ lamp
 *      └─ platform
 *         └─ pier house
 *            └─ roof
 *               └─ flagpole
 *                  └─ flag        <- animated
 *
 * Node matrices only move and turn things. The size of each piece is in its shapes
 * (drawn as world · shape), so scaling a piece never stretches its children.
 * From the starting camera the pier sits right on the painted one (at z = 0.3 positions
 * and sizes look 0.89× as big, so everything measured on the painting is scaled by that).
 */
import * as mat4 from '../math/mat4.js';
import { SceneNode } from './node.js';
import { axes } from './geometry.js';

const COL = {
  deck:     [0.67, 0.61, 0.34],   // picked from the painted pier
  platform: [0.60, 0.55, 0.36],
  walls:    [0.84, 0.80, 0.66],   // the pale pier house
  roof:     [0.66, 0.55, 0.32],
  pole:     [0.85, 0.85, 0.80],
  flag:     [0.78, 0.10, 0.10],
  lamp:     [0.20, 0.20, 0.20],
  light:    [1.00, 0.90, 0.60],
};

// one piece of a node: move the cube to its spot, then size it
const part = (t, s) => mat4.multiply(mat4.translate(...t), mat4.scale(...s));

// makes a node and gives it the pieces it draws
function node(name, local, shapes = []) {
  const n = new SceneNode(name, local);
  n.data.shapes = shapes;
  return n;
}

const AXES = axes(0.05);
const DEFAULT = { animate: true, angle: 0 };

export function createPartB(panel) {
  const st = { ...DEFAULT };
  let time = 0;

  // ------------------------------------------------------------ the tree (lengths in world units)
  const shore = node('shore', mat4.translate(-0.409, -0.437, 0.30));          // where the pier meets the land
  const pier = shore.addChild(node('pier', mat4.translate(0.307, 0, 0), [
    [part([0, -0.007, 0], [0.614, 0.014, 0.06]), COL.deck],
  ]));
  pier.addChild(node('lamp', mat4.translate(-0.29, 0, 0.025), [
    [part([0, 0.05, 0], [0.007, 0.10, 0.007]), COL.lamp],
    [part([0, 0.103, 0], [0.018, 0.018, 0.018]), COL.light],
  ]));
  const platform = pier.addChild(node('platform', mat4.translate(0.532, 0, 0), [
    [part([0, -0.031, 0], [0.452, 0.0625, 0.14]), COL.platform],
  ]));
  const house = platform.addChild(node('pier house', mat4.translate(0.025, 0, 0), [
    [part([0, 0.051, 0], [0.2215, 0.102, 0.12]), COL.walls],
  ]));
  const roof = house.addChild(node('roof', mat4.translate(0, 0.102, 0), [         // on top of the walls
    [part([0, 0.01, 0], [0.235, 0.02, 0.13]), COL.roof],
  ]));
  const pole = roof.addChild(node('flagpole', mat4.translate(0.07, 0.02, 0), [
    [part([0, 0.06, 0], [0.005, 0.12, 0.005]), COL.pole],
  ]));
  const flag = pole.addChild(node('flag', mat4.identity(), [
    [part([0.03, -0.017, 0], [0.06, 0.034, 0.003]), COL.flag],                    // sticks out to +x from the pole
  ]));

  // ------------------------------------------------------------ panel
  const f = panel.folder('Part B · Scene graph');
  const animate = f.toggle('animate flag', st, 'animate');
  const angle = f.slider('flag angle', st, 'angle', -1, 1, 0.01);
  const out = f.text();

  return {
    update(dt) {
      if (st.animate) {
        time += dt;
        st.angle = 0.6 * Math.sin(2.5 * time);    // swings back and forth around the pole
        angle.update();
      }
      // the only local matrix that changes: go to the top of the pole, then turn around it
      flag.local = mat4.mulAll(mat4.translate(0, 0.12, 0), mat4.rotateY(st.angle));
      shore.updateWorld();

      const p = mat4.transformVec4(flag.world, [0, 0, 0, 1]);
      out.set(
`shore  (no mesh)
└─ pier
   ├─ lamp
   └─ platform
      └─ pier house
         └─ roof
            └─ flagpole
               └─ flag

flag local = T(0, 0.12, 0)·R_y(${st.angle.toFixed(2)})
world(flag) = shore · pier · platform
  · house · roof · pole · flag
${mat4.format(flag.world)}
flag in world: (${p[0].toFixed(3)}, ${p[1].toFixed(3)}, ${p[2].toFixed(3)})`);
    },

    draw(pass, viewProj, mesh, lines, debugAxes) {
      shore.traverse((n) => {
        for (const [shape, colour] of n.data.shapes) mesh.draw(pass, viewProj, mat4.multiply(n.world, shape), colour);
        if (debugAxes) lines.draw(pass, mat4.multiply(viewProj, n.world), AXES);   // every node's own axes
      });
    },

    reset() {
      Object.assign(st, DEFAULT);
      time = 0;
      animate.update();
      angle.update();
    },
  };
}
