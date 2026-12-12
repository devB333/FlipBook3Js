// One physical sheet of paper: a subdivided plane hinged on the spine, shown
// by two meshes that share its geometry (front face, back face), each mapped
// with its own content surface. Also holds the sheet's turn state; the
// transitions themselves live in BookController.

import * as THREE from 'three';
import { PAGE_WIDTH as W, PAGE_HEIGHT as H, SEGMENTS_X, SEGMENTS_Y } from './config.js';
import { PageSurface } from './PageSurface.js';
import { createPose, solvePose, deformPoint, applyDeformation } from './PageDeformation.js';
import { PAPER_LAYER, addVertexSnap } from '../core/RetroPipeline.js';

export const PageState = Object.freeze({
  RestingRight: 'RestingRight',
  RestingLeft: 'RestingLeft',
  Dragging: 'Dragging',
  SettlingRight: 'SettlingRight',
  SettlingLeft: 'SettlingLeft',
});

const probePose = createPose();

export class Page {
  constructor(index, { anisotropy = 1 } = {}) {
    this.index = index;

    const geometry = new THREE.PlaneGeometry(W, H, SEGMENTS_X, SEGMENTS_Y);
    geometry.translate(W / 2, 0, 0); // hinge on the spine
    const position = geometry.attributes.position;
    position.setUsage(THREE.DynamicDrawUsage);
    geometry.attributes.normal.setUsage(THREE.DynamicDrawUsage);

    // Rest positions. Never written after this line.
    this.rest = Float32Array.from(position.array);

    // The gutter is in shade. Baked into vertex colours so it follows the
    // paper without touching the content canvas.
    const colors = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const x = this.rest[i * 3];
      const shade = 1 - 0.42 * Math.exp(-x / 0.16) - 0.1 * Math.exp(-x / 0.7);
      colors[i * 3] = shade;
      colors[i * 3 + 1] = shade;
      colors[i * 3 + 2] = shade;
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.geometry = geometry;

    this.front = new PageSurface({ side: 'front', pageNumber: index * 2 + 1, anisotropy });
    this.back = new PageSurface({ side: 'back', pageNumber: index * 2 + 2, anisotropy });

    // The part of a sheet that is off the book wobbles on the pixel grid.
    const material = (surface, side) =>
      addVertexSnap(
        new THREE.MeshStandardMaterial({
          map: surface.texture,
          side,
          roughness: 0.92,
          metalness: 0,
          vertexColors: true,
          shadowSide: THREE.DoubleSide,
        }),
        { byHeight: true },
      );

    this.frontMesh = new THREE.Mesh(geometry, material(this.front, THREE.FrontSide));
    this.backMesh = new THREE.Mesh(geometry, material(this.back, THREE.BackSide));
    this.frontMesh.userData = { page: this, surface: this.front };
    this.backMesh.userData = { page: this, surface: this.back };
    this.frontMesh.receiveShadow = true;
    this.backMesh.receiveShadow = true;
    // Layer 0 for picking and shadows, the paper layer for drawing.
    this.frontMesh.layers.enable(PAPER_LAYER);
    this.backMesh.layers.enable(PAPER_LAYER);

    this.group = new THREE.Group();
    this.group.add(this.frontMesh, this.backMesh);

    // Turn state.
    this.state = PageState.RestingRight;
    this.t = 0; // 0 flat on the right, 1 flat on the left
    this.velocity = 0;
    this.conicity = 0;
    this.mirror = false; // true while the sheet moves in the lifted-from-left family
    this.peek = 0;
    this.peekTarget = 0;
    this.peekConicity = 0;
    this.zOffset = 0;

    this.pose = createPose();
    this.applied = { t: NaN, conicity: NaN, mirror: false, zOffset: NaN };
  }

  /** True when the sheet lies exactly flat on one side. */
  get flat() {
    return this.t === 0 || this.t === 1;
  }

  /**
   * Show one side ('front' or 'back') exactly as its canvas is drawn,
   * untouched by the room's light, so a black page stays black. The canvas
   * becomes the side's own glow, over a black metal that reflects nothing.
   */
  setUnlit(side) {
    const material = (side === 'back' ? this.backMesh : this.frontMesh).material;
    material.emissiveMap = material.map;
    material.emissive.set(0xffffff);
    material.map = null;
    material.color.set(0x000000);
    material.metalness = 1;
    material.needsUpdate = true;
  }

  /** Rebuild the vertices if the pose changed. Returns true when it did. */
  updateGeometry() {
    const a = this.applied;
    if (a.t === this.t && a.conicity === this.conicity && a.mirror === this.mirror && a.zOffset === this.zOffset) {
      return false;
    }
    a.t = this.t;
    a.conicity = this.conicity;
    a.mirror = this.mirror;
    a.zOffset = this.zOffset;

    solvePose(this.pose, this.t, this.conicity, this.mirror, this.zOffset);
    const position = this.geometry.attributes.position;
    applyDeformation(this.pose, this.rest, position.array);
    position.needsUpdate = true;
    this.geometry.computeVertexNormals();
    this.geometry.computeBoundingBox();
    this.geometry.computeBoundingSphere();
    return true;
  }

  /**
   * World position the rest point (x, y) would have at turn progress t,
   * without touching the mesh. Used by the drag solver.
   */
  pointAt(t, conicity, x, y, out) {
    solvePose(probePose, t, conicity, this.mirror, this.zOffset);
    deformPoint(probePose, x, y, out);
    return this.group.localToWorld(out);
  }

  dispose() {
    this.geometry.dispose();
    this.frontMesh.material.dispose();
    this.backMesh.material.dispose();
    this.front.dispose();
    this.back.dispose();
  }
}
