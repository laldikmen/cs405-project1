/**
 * Draws lines: the debug axes and the frustum. Vertices are [x, y, z, r, g, b], same as
 * axes() in geometry.js, and every two vertices make one line. Like mesh.js, every draw
 * gets its own buffers.
 *
 * WebGPU lines are always 1 pixel wide, so the curves are drawn as thin flat ribbons
 * instead (ribbon() below), with the same shader but as triangles.
 */
import linesWGSL from './shaders/lines.wgsl?raw';
import { createShader, fragmentConstants } from './shader.js';
import { DEPTH_FORMAT } from './renderer.js';

export class LineRenderer {
  constructor(gpu, renderer) {
    const { device } = gpu;
    this.gpu = gpu;
    this.renderer = renderer;

    // one layout for both pipelines, so the same bind group works for lines and ribbons
    this.bindGroupLayout = device.createBindGroupLayout({
      entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX, buffer: {} }],
    });
    const layout = device.createPipelineLayout({ bindGroupLayouts: [this.bindGroupLayout] });
    const module = createShader(device, linesWGSL, 'lines');
    const make = (topology) => device.createRenderPipeline({
      label: topology,
      layout,
      vertex: {
        module, entryPoint: 'vs',
        buffers: [{
          arrayStride: 6 * 4,
          attributes: [
            { shaderLocation: 0, offset: 0, format: 'float32x3' },     // position
            { shaderLocation: 1, offset: 3 * 4, format: 'float32x3' }, // colour
          ],
        }],
      },
      fragment: {
        module, entryPoint: 'fs',
        targets: [{ format: gpu.viewFormat }],
        constants: fragmentConstants(gpu),
      },
      primitive: { topology },
      depthStencil: { format: DEPTH_FORMAT, depthWriteEnabled: true, depthCompare: 'less' },
    });
    this.pipelines = { 'line-list': make('line-list'), 'triangle-list': make('triangle-list') };

    this.slots = [];
    this.slot = 0;
  }

  /** Call once every frame before drawing. */
  begin() { this.slot = 0; }

  /** Draws lines (or, with 'triangle-list', a ribbon) with the given P · V · M. */
  draw(pass, mvp, vertices, topology = 'line-list') {
    const { device } = this.gpu;
    if (this.slot === this.slots.length) {
      const uniforms = device.createBuffer({
        label: `lines uniforms ${this.slot}`,
        size: 64,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      });
      const bindGroup = device.createBindGroup({
        layout: this.bindGroupLayout,
        entries: [{ binding: 0, resource: { buffer: uniforms } }],
      });
      this.slots.push({ uniforms, bindGroup, vertices: null });
    }
    const s = this.slots[this.slot++];
    if (!s.vertices || s.vertices.size < vertices.byteLength) {   // make the vertex buffer bigger if needed
      s.vertices?.destroy();
      s.vertices = device.createBuffer({
        label: 'lines vertices',
        size: vertices.byteLength,
        usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
      });
    }
    device.queue.writeBuffer(s.uniforms, 0, mvp);
    device.queue.writeBuffer(s.vertices, 0, vertices);

    const count = vertices.length / 6;
    pass.setPipeline(this.pipelines[topology]);
    pass.setBindGroup(0, s.bindGroup);
    pass.setVertexBuffer(0, s.vertices);
    pass.draw(count);
    this.renderer.countDraw(count);
  }
}

/**
 * A flat band of the given width through 2D points, lying in the plane z: one thin
 * rectangle (two triangles) per step, pushed out sideways by half the width.
 */
export function ribbon(points, width, col, z) {
  const out = [];
  const v = (x, y) => out.push(x, y, z, ...col);
  for (let k = 0; k + 1 < points.length; k++) {
    const [ax, ay] = points[k], [bx, by] = points[k + 1];
    const L = Math.hypot(bx - ax, by - ay) || 1;
    const nx = -(by - ay) / L * width / 2, ny = (bx - ax) / L * width / 2;   // sideways, half the width
    v(ax + nx, ay + ny); v(ax - nx, ay - ny); v(bx + nx, by + ny);
    v(bx + nx, by + ny); v(ax - nx, ay - ny); v(bx - nx, by - ny);
  }
  return new Float32Array(out);
}
