# CS405 Project 1 — Moda İskelesi in 3D

CS405 Introduction to Computer Graphics · Fall 2026 · İnci Lal Dikmen

Painting: **Hoca Ali Rıza — *Moda İskelesi*** (Sakıp Sabancı Museum collection).
The painting hangs in the scene as a textured quad, and in front of it we placed a rowboat,
a mooring post, a bench, the pier with a fisherman on it, a child flying a kite, moved a camera around them and traced the big tree
trunk with curves. Everything is WebGPU + WGSL, with our own maths (no libraries).

## Run it

Needs Node.js 20.19 or newer and a browser with WebGPU (we used Chrome on a MacBook Air M2).

```bash
npm install
npm run dev     # opens http://localhost:5173
npm test        # unit tests for the maths
```

All tests pass. The B-spline test is skipped on purpose: for the second curve type we did Catmull–Rom.

## Mouse

| | |
|---|---|
| drag | orbit the main camera around the painting (quaternion based, so it can go over the top) |
| mouse wheel | zoom in / out |
| **Shift** + drag a curve point | move it (Part D) |
| **Shift** + click on the painting | add a Bézier segment that ends there (Part D) |
| **Shift** + drag, with *freehand* on | draw a stroke; letting go fits one cubic Bézier to it (bonus) |

Dragging always moves the main camera, also while you look from the inspection camera.

## Panel

| Folder | Control | What it does |
|---|---|---|
| (top) | frame / cpu / draws / vertices | frame time and what we submit each frame |
| Painting | painting | switch the painting (ours is Moda İskelesi) |
| Camera | projection | perspective or orthographic |
| | readout | eye, target, fovY, near and far of the main camera |
| | near, far | change them: a tiny near hurts depth precision, a big near cuts the objects off |
| View | view | look through the **main** camera, the fixed **inspection** camera that shows the main camera's frustum and its own u, v, w axes, or the **painter** camera (bonus) |
| | reset | puts the camera, the view and every part back to the start |
| Bonus · Quaternion camera | fly: front / side / above / painter | the main camera slerps smoothly to that viewpoint (1.5 s); dragging stops it |
| | readout | the camera's quaternion, and the same rotation as an angle about an axis |
| Part A · Transformations | translate x / y / z, rotate y, scale | move the rowboat |
| | order | build the boat's matrix as T·R·S or S·R·T |
| | rotate about | turn the boat about its centre, or about its bow: R becomes T(c)·R·T(−c) |
| | two matrices | both matrices on screen, the one in use is yellow |
| Part B · Scene graph | animate flag | the flag on the pier-house roof swings |
| | flag angle | set the flag by hand (turn animate off first) |
| | fisherman casts | the fisherman at the end of the pier casts his rod: arm → rod → line → fish all follow |
| | fisherman's arm | turn his arm by hand (turn casting off first): the rod, line and fish follow |
| | kite flies | a child on the cliff flies a kite: a wave runs up the 6-piece string, the kite bobs, its tail flutters |
| | child's arm | turn the child's arm by hand (turn the kite off first): the whole string and the kite follow |
| | readout | the tree, and the world matrix of the flag |
| Part D · Curves | curve | piecewise Bézier (C¹) or Catmull–Rom through the joints |
| | de Casteljau | draw every level of the construction at t |
| | control polygon | draw the lines between the control points |
| | animate | the black cat climbs the trunk |
| | cat | show / hide the cat (hide it to see de Casteljau better) |
| | t | where on the curve we are |
| | export JSON | download the curve as `curve.json` |
| Bonus · Painter's view | stand-ins | 3D wireframes of the pier, pier house and water (Parts A and B hide); with View → painter they sit right on the painting |
| | readout | what we measured and worked out: horizon, eye height, distance, fov, and our two guesses |
| Bonus · Curve fit | freehand | draw by hand on the painting instead of editing the Part D curve (Part D hides) |
| | clear | remove the stroke and the fit |
| | readout | how many points, the RMS and max error in painting pixels, and the fitted control points |
| Debug | debug axes | draw the local axes of every object and every scene-graph node |

## What is where

```
src/
  math/     vec3.js, mat4.js, curves.js       our maths (tested in tests/), curves.js also has the fit
            quat.js                            quaternions, filled in from the Lab 3 starter (bonus 3)
  scene/    camera.js                          orbit, zoom, inspection camera, frustum, mouse picking, flyTo
            partA.js                           rowboat, post, bench, T·R·S vs S·R·T
            partB.js, node.js                  the pier as a scene graph: swinging flag, fisherman, kite
            partD.js, curveExport.js           trunk curve, de Casteljau, C¹, Catmull–Rom, cat, JSON
            painterView.js                     bonus: camera matched to the painting, 3D stand-ins
            curveFit.js                        bonus: least-squares Bézier fit to a hand-drawn stroke
            scene.js                           puts the parts together
  render/   mesh.js, lines.js + shaders/      our box, line and ribbon pipelines (painting.js etc. from the starter)
  ui/       panel, stats, input                from the starter
  main.js                                      wiring, mouse, render loop
curve.json                                     the traced trunk (normalised painting coordinates)
screenshots/                                   the screenshots used in the report
demo.mp4                                       a 2-minute demo of everything above
```

Conventions: column-major `mat4`, column vectors (`M · p`), WebGPU depth z ∈ [0, 1],
near 0.5 and far 10. The painting is the quad z = 0, objects stand in front of it (z > 0).
