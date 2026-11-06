/**
 * Part B — scene graph.
 *
 * The pier from the painting as a tree of SceneNodes; each node only knows where it is
 * relative to its parent. The flag swings on the roof, a fisherman casts from the end of the
 * pier (his rod, line and fish follow his arm), and a child on the cliff flies a kite whose
 * string is 6 small pieces, so the small turns add up towards the kite.
 *
 *   shore (no mesh, just a starting point)
 *   ├─ pier
 *   │  ├─ lamp
 *   │  └─ platform
 *   │     ├─ pier house
 *   │     │  └─ roof
 *   │     │     └─ flagpole
 *   │     │        └─ flag        <- animated
 *   │     └─ fisherman
 *   │        └─ arm               <- animated (casting)
 *   │           └─ rod            <- animated (whips a moment later)
 *   │              └─ line        <- animated (hangs down and swings)
 *   │                 └─ fish
 *   └─ child (on the cliff)
 *      └─ arm                     <- animated (tugs the string)
 *         └─ string 1 → … → string 6   <- animated (the wave)
 *            └─ kite              <- animated (bobs)
 *               └─ tail 1 → tail 2 → tail 3   <- animated (flutters)
 *
 * Node matrices only move and turn things. The size of each piece is in its shapes
 * (drawn as world · shape), so scaling a piece never stretches its children.
 * From the starting camera the pier sits right on the painted one: at z = 0.3 things look
 * 1.12× bigger, so everything we measured on the painting is scaled by 2.5 / 2.8 = 0.89.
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
  coat:     [0.93, 0.48, 0.68],   // the fisherman, in pink
  skin:     [0.72, 0.55, 0.40],
  rod:      [0.40, 0.27, 0.15],
  line:     [0.90, 0.90, 0.90],
  fish:     [0.75, 0.78, 0.80],
  shirt:    [0.75, 0.20, 0.15],   // the child with the kite
  trousers: [0.25, 0.27, 0.32],
  kite:     [0.95, 0.75, 0.20],
  bow:      [0.80, 0.15, 0.15],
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
const DEFAULT = { animate: true, angle: 0, casting: true, fishArm: -0.7, flying: true, childArm: -0.7 };

export function createPartB(panel) {
  const st = { ...DEFAULT };
  let time = 0, cast = 0, fly = 0;   // a clock each for the flag, the fisherman and the kite, so each stops where it is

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
  // the fisherman stands on the free end of the platform, past the pier house, facing the sea (+x)
  const fisherman = platform.addChild(node('fisherman', mat4.translate(0.2, 0, 0.04), [
    [part([0, 0.01, 0], [0.012, 0.02, 0.01]), COL.coat],                          // legs
    [part([0, 0.031, 0], [0.016, 0.022, 0.012]), COL.coat],                       // body
    [part([0, 0.048, 0], [0.011, 0.011, 0.011]), COL.skin],                       // head
  ]));
  // arm, rod and line point along their own +y (the line along −y); their matrices are set every frame
  const arm = fisherman.addChild(node('arm', mat4.identity(), [
    [part([0, 0.0125, 0], [0.005, 0.025, 0.005]), COL.coat],
  ]));
  const rod = arm.addChild(node('rod', mat4.identity(), [
    [part([0, 0.045, 0], [0.003, 0.09, 0.003]), COL.rod],
  ]));
  const line = rod.addChild(node('line', mat4.identity(), [
    [part([0, -0.03, 0], [0.0015, 0.06, 0.0015]), COL.line],
  ]));
  const fish = line.addChild(node('fish', mat4.translate(0, -0.06, 0), [          // at the end of the line
    [part([0, 0, 0], [0.018, 0.008, 0.006]), COL.fish],
    [part([-0.012, 0, 0], [0.006, 0.01, 0.002]), COL.fish],                       // tail
  ]));

  // the child stands on the sandy cliff right of the big trunk, closer to the eye than the pier (z = 0.7),
  // so it looks bigger; the kite flies in the patch of sky on the right
  const child = shore.addChild(node('child', mat4.translate(0.495, -0.223, 0.40), [
    [part([-0.009, 0.03, 0], [0.014, 0.06, 0.016]), COL.trousers],                // legs
    [part([0.009, 0.03, 0], [0.014, 0.06, 0.016]), COL.trousers],
    [part([0, 0.09, 0], [0.045, 0.06, 0.025]), COL.shirt],                        // body
    [part([0, 0.137, 0], [0.034, 0.034, 0.03]), COL.skin],                        // head
  ]));
  const kidArm = child.addChild(node('arm', mat4.identity(), [
    [part([0, 0.0275, 0], [0.012, 0.055, 0.012]), COL.shirt],
  ]));
  const SEG = 0.135;   // length of one piece of string
  const strings = [];
  let end = kidArm;
  for (let k = 1; k <= 6; k++) {
    end = end.addChild(node(`string ${k}`, mat4.identity(), [[part([0, SEG / 2, 0], [0.0015, SEG, 0.0015]), COL.line]]));
    strings.push(end);
  }
  const kite = end.addChild(node('kite', mat4.identity(), [
    [mat4.mulAll(mat4.translate(0, 0.05, 0), mat4.rotateZ(Math.PI / 4), mat4.scale(0.07, 0.07, 0.004)), COL.kite],   // a diamond: a square turned 45°
  ]));
  const tails = [];
  end = kite;
  for (let k = 1; k <= 3; k++) {
    end = end.addChild(node(`tail ${k}`, mat4.identity(), [
      [part([0, 0.02, 0], [0.002, 0.04, 0.002]), COL.line],
      [part([0, 0.04, 0], [0.016, 0.008, 0.004]), COL.bow],                       // a little bow at the end
    ]));
    tails.push(end);
  }

  // ------------------------------------------------------------ panel
  const f = panel.folder('Part B · Scene graph');
  const animate = f.toggle('animate flag', st, 'animate');
  const angle = f.slider('flag angle', st, 'angle', -1, 1, 0.01);
  const casting = f.toggle('fisherman casts', st, 'casting');
  const fishArmS = f.slider("fisherman's arm", st, 'fishArm', -1.5, 0.05, 0.01);   // turn them by hand with the animation off
  const flying = f.toggle('kite flies', st, 'flying');
  const childArmS = f.slider("child's arm", st, 'childArm', -1.1, -0.3, 0.01);
  const out = f.text();

  return {
    update(dt) {
      if (st.animate) {
        time += dt;
        st.angle = 0.6 * Math.sin(2.5 * time);    // swings back and forth around the pole
        angle.update();
      }
      // the flag: go to the top of the pole, then turn around it
      flag.local = mat4.mulAll(mat4.translate(0, 0.12, 0), mat4.rotateY(st.angle));

      // the cast: the arm swings from behind his head to out in front (0 = straight up, −π/2 = out to sea),
      // the rod follows a moment later (the whip), and the line undoes both turns so it hangs down, then swings
      if (st.casting) {
        cast += dt;
        st.fishArm = -0.7 + 0.75 * Math.sin(2 * cast);   // back only to upright, so the rod clears the roof
        fishArmS.update();
      }
      const a1 = st.fishArm;
      const a2 = 0.5 * Math.sin(2 * cast - 0.8);
      const a3 = -(a1 + a2) + 0.3 * Math.sin(3 * cast);
      arm.local = mat4.mulAll(mat4.translate(0, 0.04, 0), mat4.rotateZ(a1));     // at the shoulder
      rod.local = mat4.mulAll(mat4.translate(0, 0.025, 0), mat4.rotateZ(a2));    // in the hand, at the end of the arm
      line.local = mat4.mulAll(mat4.translate(0, 0.09, 0), mat4.rotateZ(a3));    // at the tip of the rod

      // the kite: the arm tugs, every piece of string bends a little (0.06, so the string curves up
      // towards the kite) plus a wave that reaches each piece a bit later, and the tail flutters
      if (st.flying) {
        fly += dt;
        st.childArm = -0.7 + 0.12 * Math.sin(1.6 * fly);
        childArmS.update();
      }
      const tug = st.childArm;
      const wave = (k) => 0.035 * Math.sin(1.6 * fly - 0.7 * k);
      kidArm.local = mat4.mulAll(mat4.translate(0.02, 0.11, 0), mat4.rotateZ(tug));       // at the right shoulder
      strings.forEach((n, i) => {
        const at = i === 0 ? 0.055 : SEG;                                                   // first one in the hand, then end to end
        n.local = mat4.mulAll(mat4.translate(0, at, 0), mat4.rotateZ((i === 0 ? -0.33 : 0.06) + wave(i + 1)));
      });
      kite.local = mat4.mulAll(mat4.translate(0, SEG, 0), mat4.rotateZ(0.73 + 0.15 * Math.sin(2.3 * fly)));   // stands upright, bobbing
      tails.forEach((n, i) => {
        const turn = (i === 0 ? Math.PI + 0.5 : 0) + 0.35 * Math.sin(4 * fly - 0.9 * i);  // the first one hangs down from the kite
        n.local = mat4.mulAll(mat4.translate(0, i === 0 ? 0 : 0.04, 0), mat4.rotateZ(turn));
      });
      shore.updateWorld();

      const p = mat4.transformVec4(flag.world, [0, 0, 0, 1]);
      const q = mat4.transformVec4(fish.world, [0, 0, 0, 1]);
      const r = mat4.transformVec4(kite.world, [0, 0, 0, 1]);
      out.set(
`shore  (no mesh)
├─ pier
│  ├─ lamp
│  └─ platform
│     ├─ pier house
│     │  └─ roof
│     │     └─ flagpole
│     │        └─ flag
│     └─ fisherman
│        └─ arm   R_z(${a1.toFixed(2)})
│           └─ rod   R_z(${a2.toFixed(2)})
│              └─ line   R_z(${a3.toFixed(2)})
│                 └─ fish
└─ child
   └─ arm   R_z(${tug.toFixed(2)})
      └─ string 1 → … → string 6
         └─ kite
            └─ tail 1 → tail 2 → tail 3

flag local = T(0, 0.12, 0)·R_y(${st.angle.toFixed(2)})
world(flag) = shore · pier · platform
  · house · roof · pole · flag
${mat4.format(flag.world)}
flag in world: (${p[0].toFixed(3)}, ${p[1].toFixed(3)}, ${p[2].toFixed(3)})
fish in world: (${q[0].toFixed(3)}, ${q[1].toFixed(3)}, ${q[2].toFixed(3)})
kite in world: (${r[0].toFixed(3)}, ${r[1].toFixed(3)}, ${r[2].toFixed(3)})`);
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
      cast = 0;
      fly = 0;
      [animate, angle, casting, fishArmS, flying, childArmS].forEach((c) => c.update());
    },
  };
}
