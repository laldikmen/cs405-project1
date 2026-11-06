/**
 * Draws our boxes. Every object is the cube from geometry.js, drawn with its own matrix.
 * Built the same way as painting.js.
 *
 * Each draw gets its own uniform buffer (writeBuffer runs before the frame, so sharing
 * one buffer would give every box the last matrix). begin() resets them every frame.
 */
import meshWGSL from './shaders/mesh.wgsl?raw';
import { createShader, fragmentConstants } from './shader.js';
import { DEPTH_FORMAT } from './renderer.js';
import { cube } from '../scene/geometry.js';
import * as mat4 from '../math/mat4.js';

const UNIFORM_FLOATS = 16 + 16 + 4;   // mvp, model, colour

export class MeshRenderer {
  constructor(gpu, renderer) {
    const { device } = gpu;
    this.gpu = gpu;
    this.renderer = renderer;

    const verts = cube();                 // 36 vertices, position + normal
    this.count = verts.length / 6;
    this.vertices = device.createBuffer({
      label: 'cube',
      size: verts.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(this.vertices, 0, verts);

    const module = createShader(device, meshWGSL, 'mesh');
    this.pipeline = device.createRenderPipeline({
      label: 'mesh',
      layout: 'auto',
      vertex: {
        module, entryPoint: 'vs',
        buffers: [{
          arrayStride: 6 * 4,
          attributes: [
            { shaderLocation: 0, offset: 0, format: 'float32x3' },     // position
            { shaderLocation: 1, offset: 3 * 4, format: 'float32x3' }, // normal
          ],
        }],
      },
      fragment: {
        module, entryPoint: 'fs',
        targets: [{ format: gpu.viewFormat }],
        constants: fragmentConstants(gpu),
      },
      primitive: { topology: 'triangle-list', frontFace: 'ccw', cullMode: 'back' },
      depthStencil: { format: DEPTH_FORMAT, depthWriteEnabled: true, depthCompare: 'less' },
    });

    this.slots = [];
    this.slot = 0;
  }

  /** Call once every frame before drawing. */
  begin() { this.slot = 0; }

  /** Draws one box with its model matrix and sRGB colour [r, g, b]. */
  draw(pass, viewProj, model, colour) {
    const { device } = this.gpu;
    if (this.slot === this.slots.length) {      // first time we need this many: make a new buffer
      const buffer = device.createBuffer({
        label: `mesh uniforms ${this.slot}`,
        size: UNIFORM_FLOATS * 4,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      });
      const bindGroup = device.createBindGroup({
        layout: this.pipeline.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: { buffer } }],
      });
      this.slots.push({ buffer, bindGroup });
    }
    const s = this.slots[this.slot++];

    const data = new Float32Array(UNIFORM_FLOATS);
    data.set(mat4.multiply(viewProj, model), 0);    // P · V · M
    data.set(model, 16);
    data.set([...colour, 1], 32);
    device.queue.writeBuffer(s.buffer, 0, data);

    pass.setPipeline(this.pipeline);
    pass.setBindGroup(0, s.bindGroup);
    pass.setVertexBuffer(0, this.vertices);
    pass.draw(this.count);
    this.renderer.countDraw(this.count);
  }
}
