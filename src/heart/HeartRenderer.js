// The poem heart's WebGPU pipeline, run off screen. Each call to render()
// draws one finished frame into `frame`, a plain 2D canvas holding ink on a
// transparent ground, which a page element can paint like any other picture.
//
// Passes (see the .wgsl files):
//   mesh      the beating, rotated anatomy into a normal + depth texture at
//             three times the text grid
//   smooth    joint bilateral filter over normals and depth
//   contours  one value per text cell: lighting, edge direction, cell kind
//   layout    the occupied cells are read back and the poem is flowed
//             through them in reading order (layout.js)
//   glyphs    one poem character per cell, from a glyph atlas

import { layoutText } from './layout.js';
import { decodeHeart } from './model.js';
import { contourLayout } from './contours.js';
import meshCode from './shaders/mesh.wgsl?raw';
import smoothCode from './shaders/smooth.wgsl?raw';
import contourCode from './shaders/contours.wgsl?raw';
import glyphCode from './shaders/shader.wgsl?raw';
import modelUrl from '../assets/models/heart.glb?url';

const UNIFORM_SIZE = 64;

export class HeartRenderer {
  /**
   * @param width, height  size of the frame, in page canvas pixels
   * @param cell           height of one character at zoom 1 and below
   * @param ink            [r, g, b] of the letters, 0 to 1
   * @param dark           true for light letters meant for a dark ground
   */
  constructor({ width, height, cell = 16, poem = '', ink = [1, 1, 1], dark = false }) {
    this.width = width;
    this.height = height;
    this.cell = cell;
    this.poem = poem;
    this.ink = ink;
    this.dark = dark;

    this.frame = document.createElement('canvas');
    this.frame.width = width;
    this.frame.height = height;
    this.frameCtx = this.frame.getContext('2d');

    this.device = null;
    this.lost = null; // reason, once the GPU device is gone
    this.textSize = 0;
    this.columns = 0;
    this.rows = 0;
    this.slotsKey = null;
    this.letterPage = null;
  }

  /** Load the model and build the pipelines. Rejects where WebGPU is missing. */
  async init() {
    if (!navigator.gpu) throw new Error('WebGPU is not available in this browser.');
    const [adapter, model] = await Promise.all([
      navigator.gpu.requestAdapter(),
      fetch(modelUrl).then((r) => {
        if (!r.ok) throw new Error('The heart model could not be loaded.');
        return r.arrayBuffer();
      }),
    ]);
    if (!adapter) throw new Error('No compatible GPU adapter is available.');
    const device = await adapter.requestDevice();
    device.lost.then((info) => {
      this.lost = info.message || 'The GPU device was lost.';
    });

    const format = navigator.gpu.getPreferredCanvasFormat();
    this.gpuCanvas = document.createElement('canvas');
    this.gpuCanvas.width = this.width;
    this.gpuCanvas.height = this.height;
    this.context = this.gpuCanvas.getContext('webgpu');
    this.context.configure({ device, format, alphaMode: 'premultiplied' });

    const modules = [meshCode, glyphCode, contourCode, smoothCode].map((code) => device.createShaderModule({ code }));
    for (const module of modules) {
      const info = await module.getCompilationInfo();
      const errors = info.messages.filter((m) => m.type === 'error');
      if (errors.length) throw new Error(errors.map((e) => e.message).join('\n'));
    }
    this.meshPipeline = await device.createRenderPipelineAsync({
      layout: 'auto',
      vertex: {
        module: modules[0],
        entryPoint: 'vs',
        buffers: [
          {
            arrayStride: 24,
            attributes: [
              { shaderLocation: 0, offset: 0, format: 'float32x3' },
              { shaderLocation: 1, offset: 12, format: 'float32x3' },
            ],
          },
        ],
      },
      fragment: { module: modules[0], entryPoint: 'fs', targets: [{ format: 'rgba16float' }] },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
    });
    this.glyphPipeline = await device.createRenderPipelineAsync({
      layout: 'auto',
      vertex: { module: modules[1], entryPoint: 'vs' },
      fragment: { module: modules[1], entryPoint: 'fs', targets: [{ format }] },
    });
    this.contourPipeline = await device.createComputePipelineAsync({
      layout: 'auto',
      compute: { module: modules[2], entryPoint: 'detect' },
    });
    this.smoothPipeline = await device.createComputePipelineAsync({
      layout: 'auto',
      compute: { module: modules[3], entryPoint: 'smoothGeometry' },
    });

    const upload = (data, usage) => {
      const buffer = device.createBuffer({ size: data.byteLength, usage: usage | GPUBufferUsage.COPY_DST });
      device.queue.writeBuffer(buffer, 0, data);
      return buffer;
    };
    this.parts = decodeHeart(model).map((p) => ({
      vertices: upload(p.vertices, GPUBufferUsage.VERTEX),
      indices: upload(p.indices, GPUBufferUsage.INDEX),
      count: p.indices.length,
    }));
    this.uniform = device.createBuffer({
      size: UNIFORM_SIZE,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    this.meshGroup = device.createBindGroup({
      layout: this.meshPipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer: this.uniform } }],
    });
    this.atlas = createAtlas(device);
    this.sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
    this.device = device;
  }

  setPoem(poem) {
    this.poem = poem;
    this.slotsKey = null; // flow it again on the next frame
  }

  /** Rebuild everything that depends on the size of the text grid. */
  resize() {
    const device = this.device;
    const size = this.textSize;
    const columns = Math.max(1, Math.floor(this.width / ((size * 2) / 3)));
    const rows = Math.max(1, Math.floor(this.height / size));
    this.columns = columns;
    this.rows = rows;
    this.stride = Math.ceil((columns * 4) / 256) * 256;

    for (const item of [this.target, this.geometry, this.filtered, this.depth, this.readback, this.letters]) {
      item?.destroy();
    }
    const fine = [columns * 3, rows * 3];
    this.target = device.createTexture({
      size: [columns, rows],
      format: 'rgba8unorm',
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC,
    });
    this.geometry = device.createTexture({
      size: fine,
      format: 'rgba16float',
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });
    this.filtered = device.createTexture({
      size: fine,
      format: 'rgba16float',
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
    });
    this.depth = device.createTexture({
      size: fine,
      format: 'depth24plus',
      usage: GPUTextureUsage.RENDER_ATTACHMENT,
    });
    this.readback = device.createBuffer({
      size: this.stride * rows,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    });
    this.letters = device.createBuffer({
      size: columns * rows * 4,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });

    this.smoothGroup = device.createBindGroup({
      layout: this.smoothPipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: this.geometry.createView() },
        { binding: 1, resource: this.filtered.createView() },
      ],
    });
    this.contourGroup = device.createBindGroup({
      layout: this.contourPipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: this.filtered.createView() },
        { binding: 1, resource: this.target.createView() },
      ],
    });
    this.glyphGroup = device.createBindGroup({
      layout: this.glyphPipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: this.uniform } },
        { binding: 1, resource: this.target.createView() },
        { binding: 2, resource: this.atlas.createView() },
        { binding: 3, resource: this.sampler },
        { binding: 4, resource: { buffer: this.letters } },
      ],
    });
    this.slotsKey = null;
  }

  /** Flow the poem through the occupied cells, left to right, top to bottom. */
  reflow(slots) {
    let page = null;
    if (slots.some((row) => row.length)) {
      try {
        page = layoutText(this.poem, slots, this.columns).pages[0];
      } catch (error) {
        console.warn(error); // too long to place: leave the heart empty
      }
    }
    this.device.queue.writeBuffer(this.letters, 0, page ?? new Uint32Array(this.columns * this.rows));
  }

  /**
   * Draw one frame into `frame`. Do not call again before it resolves.
   * @param view  { yaw, pitch, zoom, panX, panY }
   * @param beat  contraction strength, from heartbeat.js
   */
  async render(view, beat) {
    if (this.lost) throw new Error(this.lost);
    const device = this.device;

    // Zoomed in past 1 the letters grow with the heart instead of multiplying.
    const size = this.cell * Math.max(1, view.zoom);
    if (size !== this.textSize) {
      this.textSize = size;
      this.resize();
    }
    const { columns, rows, stride } = this;

    const data = new ArrayBuffer(UNIFORM_SIZE);
    const u = new DataView(data);
    u.setUint32(0, columns, true);
    u.setUint32(4, rows, true);
    [this.width, this.height, view.yaw, view.pitch, view.zoom, beat].forEach((v, i) => u.setFloat32(8 + i * 4, v, true));
    u.setUint32(32, 1, true);
    u.setFloat32(40, view.panX, true);
    u.setFloat32(44, view.panY, true);
    this.ink.forEach((v, i) => u.setFloat32(48 + i * 4, v, true));
    u.setFloat32(60, this.dark ? 1 : 0, true);
    device.queue.writeBuffer(this.uniform, 0, data);

    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        { view: this.geometry.createView(), clearValue: [0, 0, 0, 0], loadOp: 'clear', storeOp: 'store' },
      ],
      depthStencilAttachment: {
        view: this.depth.createView(),
        depthClearValue: 1,
        depthLoadOp: 'clear',
        depthStoreOp: 'store',
      },
    });
    pass.setPipeline(this.meshPipeline);
    pass.setBindGroup(0, this.meshGroup);
    for (const part of this.parts) {
      pass.setVertexBuffer(0, part.vertices);
      pass.setIndexBuffer(part.indices, 'uint32');
      pass.drawIndexed(part.count);
    }
    pass.end();
    const smoothing = encoder.beginComputePass();
    smoothing.setPipeline(this.smoothPipeline);
    smoothing.setBindGroup(0, this.smoothGroup);
    smoothing.dispatchWorkgroups(Math.ceil((columns * 3) / 8), Math.ceil((rows * 3) / 8));
    smoothing.end();
    const detection = encoder.beginComputePass();
    detection.setPipeline(this.contourPipeline);
    detection.setBindGroup(0, this.contourGroup);
    detection.dispatchWorkgroups(Math.ceil(columns / 8), Math.ceil(rows / 8));
    detection.end();
    encoder.copyTextureToBuffer({ texture: this.target }, { buffer: this.readback, bytesPerRow: stride }, [columns, rows]);
    device.queue.submit([encoder.finish()]);

    // Small, cell-resolution mask readback preserves CPU word wrapping.
    // Awaiting it also keeps characters and anatomy from different frames
    // from mixing.
    await this.readback.mapAsync(GPUMapMode.READ);
    const pixels = new Uint8Array(this.readback.getMappedRange());
    const { slots } = contourLayout(pixels, columns, rows, stride);
    this.readback.unmap();
    const key = JSON.stringify(slots);
    if (key !== this.slotsKey) {
      this.slotsKey = key;
      this.reflow(slots);
    }

    const output = device.createCommandEncoder();
    const final = output.beginRenderPass({
      colorAttachments: [
        {
          view: this.context.getCurrentTexture().createView(),
          clearValue: [0, 0, 0, 0],
          loadOp: 'clear',
          storeOp: 'store',
        },
      ],
    });
    final.setPipeline(this.glyphPipeline);
    final.setBindGroup(0, this.glyphGroup);
    final.draw(3);
    final.end();
    device.queue.submit([output.finish()]);

    // The GPU canvas only holds its picture until this task ends. Keep it.
    this.frameCtx.clearRect(0, 0, this.width, this.height);
    this.frameCtx.drawImage(this.gpuCanvas, 0, 0);
  }
}

// Printable ASCII in a 16 by 6 grid of 32 by 48 pixel cells.
function createAtlas(device) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 288;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white';
  ctx.font = 'bold 44px Courier, "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let code = 32; code <= 126; code++) {
    const i = code - 32;
    ctx.fillText(String.fromCharCode(code), (i % 16) * 32 + 16, Math.floor(i / 16) * 48 + 24);
  }
  const texture = device.createTexture({
    size: [512, 288],
    format: 'rgba8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
  });
  device.queue.copyExternalImageToTexture({ source: canvas }, { texture }, [512, 288]);
  return texture;
}
