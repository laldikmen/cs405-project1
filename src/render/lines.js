/**
 * Draws lines: the debug axes now, later the frustum and the curves.
 * Vertices are [x, y, z, r, g, b], same as axes() in geometry.js.
 * 'line-list' draws pairs, 'line-strip' draws one connected line.
 * Like mesh.js, every draw gets its own buffers.
 */
import linesWGSL from './shaders/lines.wgsl?raw';
import { createShader, fragmentConstants } from './shader.js';
import { DEPTH_FORMAT } from './renderer.js';

export class LineRenderer {
  constructor(gpu, renderer) {
    const { device } = gpu;
    this.gpu = gpu;
    this.renderer = renderer;

    // both pipelines share one layout, so the same bind group works for both
    this.bindGroupLayout = device.createBindGroupLayout({
      entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX, buffer: {} }],
    });
    const layout = device.createPipelineLayout({ bindGroupLayouts: [this.bindGroupLayout] });
    const module = createShader(device, linesWGSL, 'lines');
    const make = (topology) => device.createRenderPipeline({
      label: `lines (${topology})`,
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
    this.pipelines = { 'line-list': make('line-list'), 'line-strip': make('line-strip') };

    this.slots = [];
    this.slot = 0;
  }

  /** Call once every frame before drawing. */
  begin() { this.slot = 0; }

  /** Draws some lines with the given P · V · M. */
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
