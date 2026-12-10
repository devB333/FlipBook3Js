// Scene graph around the book: camera, lights and the room it lies in.
// The room is built the way a 1990s console would have it: a few flat-shaded
// polygons and tiny unfiltered textures.

import * as THREE from 'three';
import { PAGE_WIDTH as W, PAGE_HEIGHT as H } from '../book/config.js';
import { PAPER_LAYER, addVertexSnap, pixelTexture } from './RetroPipeline.js';

const TILT = (16 * Math.PI) / 180; // camera lean away from straight down
const FOV = 32;
const CANDLE_POWER = 3.2;

export class Scene {
  constructor({ deskZ }) {
    this.scene = new THREE.Scene();
    this.time = 0;

    this.camera = new THREE.PerspectiveCamera(FOV, 1, 1, 80);
    this.camera.up.set(0, 1, 0);
    this.target = new THREE.Vector3(0, 0.3, 0);

    // Cool fill, and one warm lamp whose cone ends just beyond the book so
    // the floor falls away into the dark.
    const fill = new THREE.HemisphereLight(0xc9d6ff, 0x2a2238, 1.25);
    this.addLight(fill);

    const key = new THREE.SpotLight(0xfff0dc, 3.0, 0, 0.5, 0.45, 0);
    key.position.set(-4.5, 5.5, 10);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 4;
    key.shadow.camera.far = 24;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.012;
    key.shadow.radius = 3;
    key.shadow.intensity = 0.75;
    this.addLight(key);
    this.key = key;

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(48, 48),
      new THREE.MeshLambertMaterial({ map: tileTexture(24) }),
    );
    floor.position.z = deskZ;
    floor.receiveShadow = true;
    this.scene.add(floor);

    this.buildCandle(deskZ);
    this.buildCrystal(deskZ);
  }

  add(object) {
    this.scene.add(object);
  }

  // Lights must be on the paper layer too, or the sheets would render unlit.
  addLight(light) {
    light.layers.enable(PAPER_LAYER);
    this.scene.add(light);
  }

  buildCandle(deskZ) {
    const flat = (color, emissive = 0x000000) =>
      addVertexSnap(new THREE.MeshLambertMaterial({ color, emissive, flatShading: true }));
    const upright = (geometry) => geometry.rotateX(Math.PI / 2); // cylinders stand along Z

    const candle = new THREE.Group();
    candle.position.set(-3.68, 1.62, deskZ);

    const dish = new THREE.Mesh(upright(new THREE.CylinderGeometry(0.3, 0.22, 0.08, 8)), flat(0x7d6233));
    dish.position.z = 0.04;
    const wax = new THREE.Mesh(upright(new THREE.CylinderGeometry(0.1, 0.125, 0.46, 6)), flat(0xe6dcc0, 0x5e5238));
    wax.position.z = 0.08 + 0.23;
    dish.castShadow = true;
    wax.castShadow = true;

    this.flame = new THREE.Mesh(
      upright(new THREE.ConeGeometry(0.07, 0.22, 4)),
      addVertexSnap(new THREE.MeshBasicMaterial({ color: 0xffc860 })),
    );
    this.flame.position.z = 0.08 + 0.46 + 0.12;

    this.candleLight = new THREE.PointLight(0xff9a4a, CANDLE_POWER, 7, 2);
    this.candleLight.position.z = 1.5;
    this.candleLight.layers.enable(PAPER_LAYER);

    candle.add(dish, wax, this.flame, this.candleLight);
    this.scene.add(candle);
  }

  buildCrystal(deskZ) {
    this.crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.21),
      addVertexSnap(new THREE.MeshLambertMaterial({ color: 0x5fe3d2, emissive: 0x0d5560, flatShading: true })),
    );
    this.crystal.scale.set(1, 1, 1.7);
    this.crystal.position.set(3.66, 1.7, deskZ + 0.7);
    this.scene.add(this.crystal);

    // Nothing says 1997 like a round shadow that ignores the light.
    const blob = new THREE.Mesh(
      new THREE.CircleGeometry(0.24, 8),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false }),
    );
    blob.position.set(3.66, 1.7, deskZ + 0.004);
    this.scene.add(blob);
    this.blob = blob;

    const glow = new THREE.PointLight(0x58e0d0, 1.1, 3, 2);
    glow.position.set(3.66, 1.7, deskZ + 0.6);
    glow.layers.enable(PAPER_LAYER);
    this.scene.add(glow);
    this.crystalBase = deskZ + 0.7;
  }

  update(dt) {
    this.time += dt;
    const t = this.time;

    const flicker = 0.82 + 0.1 * Math.sin(t * 11.3) + 0.08 * Math.sin(t * 23.7 + 1.3) * Math.sin(t * 3.1);
    this.candleLight.intensity = CANDLE_POWER * flicker;
    this.flame.scale.set(0.9 + 0.2 * flicker, 0.9 + 0.2 * flicker, 0.6 + 0.5 * flicker);

    const bob = Math.sin(t * 1.5) * 0.09;
    this.crystal.position.z = this.crystalBase + bob;
    this.crystal.rotation.z = t * 1.1;
    this.blob.scale.setScalar(1 - bob * 1.5);
  }

  /** Fit the open book, with headroom for a page in mid-turn. */
  resize(width, height) {
    const aspect = width / height;
    const tan = Math.tan((FOV * Math.PI) / 360);
    const halfH = H / 2 + 0.62;
    const halfW = W + 0.6;
    const distance = Math.max(halfH / tan, halfW / (tan * aspect));
    this.camera.aspect = aspect;
    this.camera.position.set(
      this.target.x,
      this.target.y - Math.sin(TILT) * distance,
      this.target.z + Math.cos(TILT) * distance,
    );
    this.camera.lookAt(this.target);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }
}

// 64x64 stone tiles, two by two.
function tileTexture(repeat) {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  const tones = [
    [58, 68, 96],
    [38, 44, 70],
  ];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tone = tones[((x >> 5) + (y >> 5)) & 1];
      let k = 1 + (Math.random() - 0.5) * 0.22;
      if (Math.random() < 0.05) k *= 0.72; // pits
      if (x % 32 === 0 || y % 32 === 0) k *= 0.5; // grout
      else if (x % 32 === 1 || y % 32 === 1) k *= 1.15; // worn edge
      const i = (y * size + x) * 4;
      image.data[i] = tone[0] * k;
      image.data[i + 1] = tone[1] * k;
      image.data[i + 2] = tone[2] * k;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = pixelTexture(canvas);
  texture.repeat.set(repeat, repeat);
  return texture;
}
