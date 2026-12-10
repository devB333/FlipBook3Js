// PlayStation-era presentation for the scene.
//
// The frame is built from two layers and one final pass:
//   world  the floor, props and binding, rendered at roughly 270 lines and
//          scaled up with square pixels
//   paper  the sheets and endpapers, rendered at full resolution so the
//          content on them stays readable
//   final  both layers composited, then reduced to 15-bit colour with the
//          console's 4x4 ordered dither, on the same chunky pixel grid
//
// Geometry can also opt into vertex snapping (addVertexSnap), the wobble of
// hardware without sub-pixel precision.

import * as THREE from 'three';

/** Objects on this layer are drawn in the full-resolution paper pass. */
export const PAPER_LAYER = 1;
/**
 * World objects on this layer can hide paper (the cover closing over the
 * pages). They are drawn into the paper pass as depth only.
 */
export const OCCLUDER_LAYER = 2;

// Look. Lower LINES for chunkier pixels, raise COLOR_LEVELS toward 256 for
// less banding, set DITHER to 0 for hard bands.
const LINES = 270;
const COLOR_LEVELS = 32; // per channel, 32 is 15-bit colour
const DITHER = 1;
const VIGNETTE = 0.55;
const BACKGROUND = 0x07060c;

const snapResolution = { value: new THREE.Vector2(320, 240) };

/**
 * Make a material snap its vertices to the low-resolution pixel grid.
 * With `byHeight`, only vertices lifted off the book snap, so a sheet wobbles
 * while it is in the air and its text holds still once it lies flat.
 */
export function addVertexSnap(material, { byHeight = false } = {}) {
  const amount = byHeight ? 'smoothstep(0.06, 0.5, position.z)' : '1.0';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSnapResolution = snapResolution;
    shader.vertexShader =
      'uniform vec2 uSnapResolution;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        {
          vec2 snapGrid = uSnapResolution * 0.5;
          vec2 snapped = floor(gl_Position.xy / gl_Position.w * snapGrid + 0.5) / snapGrid;
          gl_Position.xy = mix(gl_Position.xy, snapped * gl_Position.w, ${amount});
        }`,
      );
  };
  material.customProgramCacheKey = () => `vertex-snap-${byHeight}`;
  return material;
}

/** Mark a small canvas texture as unfiltered, the way the hardware drew it. */
export function pixelTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D tWorld;
  uniform sampler2D tPaper;
  uniform vec2 uWorldSize;   // world layer size in its own pixels
  uniform float uPixel;      // screen pixels per world pixel
  uniform float uLevels;
  uniform float uDither;
  uniform float uVignette;
  varying vec2 vUv;

  // The console's dither table, in 8-bit colour steps.
  const float BAYER[16] = float[16](
    -4.0,  0.0, -3.0,  1.0,
     2.0, -2.0,  3.0, -1.0,
    -3.0,  1.0, -4.0,  0.0,
     3.0, -1.0,  2.0, -2.0
  );

  vec3 toDisplay(vec3 c) {
    c = clamp(c, 0.0, 1.0);
    return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  }

  void main() {
    vec2 cell = floor(gl_FragCoord.xy / uPixel);
    vec3 world = texture2D(tWorld, (cell + 0.5) / uWorldSize).rgb;
    vec4 paper = texture2D(tPaper, vUv); // premultiplied by its coverage
    vec3 color = toDisplay(world * (1.0 - paper.a) + paper.rgb);

    vec2 fromCentre = (vUv - vec2(0.5, 0.52)) * vec2(1.25, 1.45);
    color *= 1.0 - uVignette * smoothstep(0.42, 1.05, length(fromCentre));

    int index = int(mod(cell.x, 4.0)) + int(mod(cell.y, 4.0)) * 4;
    float step8 = 256.0 / uLevels;
    vec3 c8 = clamp(color * 255.0 + BAYER[index] * uDither * step8 / 8.0, 0.0, 255.0);
    gl_FragColor = vec4(floor(c8 / step8) / (uLevels - 1.0), 1.0);
  }
`;

export class RetroPipeline {
  constructor(renderer) {
    this.renderer = renderer;
    renderer.shadowMap.autoUpdate = false; // once per frame, not once per pass

    this.world = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    });
    this.world.texture.colorSpace = THREE.SRGBColorSpace;

    this.paper = new THREE.WebGLRenderTarget(1, 1, { samples: 4 });
    this.paper.texture.colorSpace = THREE.SRGBColorSpace;

    this.uniforms = {
      tWorld: { value: this.world.texture },
      tPaper: { value: this.paper.texture },
      uWorldSize: { value: new THREE.Vector2(1, 1) },
      uPixel: { value: 1 },
      uLevels: { value: COLOR_LEVELS },
      uDither: { value: DITHER },
      uVignette: { value: VIGNETTE },
    };
    this.screen = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.screen.frustumCulled = false;
    this.screenScene = new THREE.Scene();
    this.screenScene.add(this.screen);
    this.screenCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.full = new THREE.Vector2(1, 1);
    this.pixel = 1;
  }

  /** Call after the renderer has been resized. */
  setSize(cssHeight) {
    const renderer = this.renderer;
    renderer.getDrawingBufferSize(this.full);
    // Whole screen pixels per world pixel, so every world pixel is square.
    this.pixel = Math.max(1, Math.round((cssHeight / LINES) * renderer.getPixelRatio()));
    const w = Math.ceil(this.full.x / this.pixel);
    const h = Math.ceil(this.full.y / this.pixel);
    this.world.setSize(w, h);
    this.paper.setSize(this.full.x, this.full.y);
    this.uniforms.uWorldSize.value.set(w, h);
    this.uniforms.uPixel.value = this.pixel;
  }

  /**
   * @param paperMaterials materials of everything that is also on PAPER_LAYER;
   *   they are kept out of the world layer's colour but still cast shadows.
   * @param occluderMaterials materials of everything on OCCLUDER_LAYER.
   */
  render(scene, camera, paperMaterials, occluderMaterials = []) {
    const renderer = this.renderer;
    const { full, pixel, world } = this;
    renderer.shadowMap.needsUpdate = true;

    // World. The layer is a whole number of pixels, so it may reach slightly
    // past the screen; widen the view to match, anchored bottom-left.
    for (const m of paperMaterials) {
      m.colorWrite = false;
      m.depthWrite = false;
    }
    const viewW = world.width * pixel;
    const viewH = world.height * pixel;
    camera.setViewOffset(full.x, full.y, 0, full.y - viewH, viewW, viewH);
    camera.layers.set(0);
    snapResolution.value.set(world.width, world.height);
    renderer.setRenderTarget(world);
    renderer.setClearColor(BACKGROUND, 1);
    renderer.render(scene, camera);

    // Paper, over a transparent background.
    for (const m of paperMaterials) {
      m.colorWrite = true;
      m.depthWrite = true;
    }
    for (const m of occluderMaterials) m.colorWrite = false;
    camera.clearViewOffset();
    camera.layers.set(PAPER_LAYER);
    camera.layers.enable(OCCLUDER_LAYER);
    snapResolution.value.set(full.x / pixel, full.y / pixel);
    renderer.setRenderTarget(this.paper);
    renderer.setClearColor(0x000000, 0);
    renderer.render(scene, camera);
    camera.layers.set(0);
    for (const m of occluderMaterials) m.colorWrite = true;

    renderer.setRenderTarget(null);
    renderer.render(this.screenScene, this.screenCamera);
  }

  dispose() {
    this.world.dispose();
    this.paper.dispose();
    this.screen.geometry.dispose();
    this.screen.material.dispose();
  }
}
