// The physical book: cover boards, spine, the two blocks of paper and the
// turnable sheets. Owns stacking order, visibility and the per-frame hand-off
// from sheet state to geometry and from content to textures.
//
// The front board, the block of paper pasted to it and its endpaper form one
// rigid half that swings about the spine: closed it lies on top of the pages,
// open it lies flat on the left.

import * as THREE from 'three';
import { PAGE_WIDTH as W, PAGE_HEIGHT as H, SHEET_GAP, CANVAS_WIDTH, CANVAS_HEIGHT } from './config.js';
import { Page, PageState } from './Page.js';
import { COLORS, FONTS, paperPattern } from '../ui/theme.js';
import { PAPER_LAYER, OCCLUDER_LAYER, pixelTexture } from '../core/RetroPipeline.js';

const BLOCK_THICKNESS = 0.14;
const COVER_THICKNESS = 0.07;
const COVER_OVERHANG = 0.16;

/** Height of the surface the book lies on, in book coordinates. */
export const DESK_Z = -(BLOCK_THICKNESS + COVER_THICKNESS);

export class Book {
  constructor({ sheetCount, anisotropy = 1, cover = {} }) {
    this.group = new THREE.Group();
    this.pages = [];
    // Everything drawn in the full-resolution paper pass.
    this.paperMaterials = [];
    // Binding materials, which hide paper that lies behind them.
    this.occluderMaterials = [];
    this.openAmount = 1;

    this.buildBinding(sheetCount, anisotropy, cover);

    for (let i = 0; i < sheetCount; i++) {
      const page = new Page(i, { anisotropy });
      this.pages.push(page);
      this.group.add(page.group);
      this.paperMaterials.push(page.frontMesh.material, page.backMesh.material);
    }
    this.layout();
  }

  buildBinding(sheetCount, anisotropy, cover) {
    const leather = new THREE.MeshLambertMaterial({ map: leatherTexture() });
    const coverArt = new THREE.MeshLambertMaterial({ map: coverTexture(cover) });
    const spineLeather = new THREE.MeshLambertMaterial({ color: 0x47190f });
    const boardWidth = W + COVER_OVERHANG;
    const boardHeight = H + COVER_OVERHANG * 2;
    const boardZ = -BLOCK_THICKNESS - COVER_THICKNESS / 2;

    const edges = edgeTexture();
    const edgesTurned = edges.clone();
    edgesTurned.center.set(0.5, 0.5);
    edgesTurned.rotation = Math.PI / 2;
    const sideA = new THREE.MeshLambertMaterial({ map: edgesTurned });
    const sideB = new THREE.MeshLambertMaterial({ map: edges });
    const top = new THREE.MeshLambertMaterial({ color: 0xd9c8a4 });
    this.occluderMaterials.push(leather, coverArt, spineLeather, sideA, sideB, top);

    // The hinge runs along the spine, half-way up the loose sheets, so the
    // front half lands just clear of them when the book shuts.
    const hingeZ = ((sheetCount + 1.5) * SHEET_GAP) / 2;
    this.frontHalf = new THREE.Group();
    this.frontHalf.position.z = hingeZ;
    this.group.add(this.frontHalf);
    this.closedShift = boardWidth / 2;

    const solid = (mesh) => {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.layers.enable(OCCLUDER_LAYER);
      return mesh;
    };

    for (const side of [-1, 1]) {
      const parent = side === -1 ? this.frontHalf : this.group;
      const lift = side === -1 ? -hingeZ : 0;

      // The outside of the front board carries the title.
      const outside = side === -1 ? coverArt : leather;
      const board = solid(
        new THREE.Mesh(new THREE.BoxGeometry(boardWidth, boardHeight, COVER_THICKNESS), [
          leather,
          leather,
          leather,
          leather,
          leather,
          outside,
        ]),
      );
      board.position.set((side * boardWidth) / 2, 0, boardZ + lift);
      parent.add(board);

      // Paper block under the loose sheets.
      const block = solid(
        new THREE.Mesh(new THREE.BoxGeometry(W, H, BLOCK_THICKNESS), [sideA, sideA, sideB, sideB, top, sideB]),
      );
      block.position.set((side * W) / 2, 0, -BLOCK_THICKNESS / 2 + lift);
      parent.add(block);

      // The endpaper pasted on top of each block. It is paper, so it is drawn
      // sharp with the sheets rather than with the binding.
      const endpaper = new THREE.Mesh(
        new THREE.PlaneGeometry(W, H),
        new THREE.MeshStandardMaterial({ map: endpaperTexture(side === -1, anisotropy), roughness: 0.95 }),
      );
      endpaper.position.set((side * W) / 2, 0, SHEET_GAP * 0.25 + lift);
      endpaper.receiveShadow = true;
      endpaper.layers.set(PAPER_LAYER);
      parent.add(endpaper);
    }

    // The spine swings half as far as the front board: flat inside the gutter
    // when the book is open, upright along its back when it is shut.
    const thickness = 2 * (hingeZ + BLOCK_THICKNESS + COVER_THICKNESS);
    this.spine = new THREE.Group();
    this.spine.position.z = hingeZ;
    const slab = solid(new THREE.Mesh(new THREE.BoxGeometry(thickness, boardHeight, 0.05), spineLeather));
    slab.position.z = -0.05;
    this.spine.add(slab);
    this.group.add(this.spine);
  }

  /** 0 is shut, 1 is lying open. */
  setOpen(amount) {
    this.openAmount = amount;
    this.frontHalf.rotation.y = Math.PI * (1 - amount);
    this.spine.rotation.y = (Math.PI / 2) * (1 - amount);
    // Shut, the book sits in the middle of the view; open, the gutter does.
    const k = amount * amount * (3 - 2 * amount);
    this.group.position.x = -this.closedShift * (1 - k);
    this.group.updateMatrixWorld(true);
  }

  /** The front half of the binding, for hit-testing the cover. */
  coverTargets() {
    return this.frontHalf.children;
  }

  /** Meshes that can be hit by the pointer, visible sheets only. */
  raycastTargets() {
    const out = [];
    for (const page of this.pages) {
      if (page.group.visible) out.push(page.frontMesh, page.backMesh);
    }
    return out;
  }

  /** Stack height, visibility and shadow casting from the turn states. */
  layout() {
    const pages = this.pages;
    const n = pages.length;
    let topRight = -1;
    let topLeft = -1;
    for (let i = 0; i < n; i++) {
      const p = pages[i];
      if (p.state === PageState.RestingRight && p.t === 0 && topRight < 0) topRight = i;
      if (p.state === PageState.RestingLeft && p.t === 1) topLeft = i;
    }

    for (let i = 0; i < n; i++) {
      const p = pages[i];
      const zRight = (n - i) * SHEET_GAP;
      const zLeft = (i + 1) * SHEET_GAP;
      const k = p.t * p.t * (3 - 2 * p.t);
      p.zOffset = zRight + (zLeft - zRight) * k;

      const moving = !p.flat;
      // A flat sheet under another flat sheet cannot be seen, and nothing can
      // while the book is shut.
      p.group.visible = this.openAmount > 0 && (moving || i === topRight || i === topLeft);
      p.frontMesh.castShadow = moving;
      p.front.visible = p.group.visible && p.t < 1;
      p.back.visible = p.group.visible && p.t > 0;
    }
  }

  /** Content animation, canvas redraws and geometry rebuilds for this frame. */
  update(dt) {
    this.layout();
    for (const page of this.pages) {
      if (!page.group.visible) continue;
      page.updateGeometry();
      for (const surface of [page.front, page.back]) {
        if (!surface.visible) continue;
        surface.update(dt);
        surface.render();
      }
    }
  }
}

// Fine lines for the cut edges of the paper blocks.
function edgeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 8;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e9dfc8';
  ctx.fillRect(0, 0, 8, 16);
  for (let y = 0; y < 16; y += 2) {
    ctx.fillStyle = `rgba(110, 90, 60, ${0.2 + Math.random() * 0.3})`;
    ctx.fillRect(0, y, 8, 1);
  }
  return pixelTexture(canvas);
}

// Grainy oxblood leather, 32 pixels square.
function leatherTexture() {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const k = 0.82 + Math.random() * 0.36;
    image.data[i * 4] = 104 * k;
    image.data[i * 4 + 1] = 42 * k;
    image.data[i * 4 + 2] = 28 * k;
    image.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  const texture = pixelTexture(canvas);
  texture.repeat.set(9, 6);
  return texture;
}

// The front of the book: tooled leather with the title stamped in gold.
// Small and unfiltered, like everything else in the room.
function coverTexture({ title = '', subtitle = '' }) {
  const w = 152;
  const h = 208;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Gold work on its own layer, then hardened to solid pixels.
  const gold = document.createElement('canvas');
  gold.width = w;
  gold.height = h;
  const g = gold.getContext('2d');
  g.strokeStyle = '#fff';
  g.fillStyle = '#fff';
  g.lineWidth = 2;
  g.strokeRect(9, 9, w - 18, h - 18);
  g.lineWidth = 1;
  g.strokeRect(14.5, 14.5, w - 29, h - 29);
  for (const [cx, cy] of [[20, 20], [w - 20, 20], [20, h - 20], [w - 20, h - 20]]) {
    g.fillRect(cx - 3, cy - 3, 6, 6);
  }

  // Sunburst device.
  const cx = w / 2;
  const cy = 66;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const outer = i % 2 ? 24 : 30;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * 40, cy + Math.sin(a) * 15);
    g.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    g.stroke();
  }
  g.beginPath();
  g.arc(cx, cy, 5, 0, Math.PI * 2);
  g.fill();

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const words = title.toUpperCase().split(' ');
  const lines = [];
  for (const word of words) {
    const last = lines[lines.length - 1];
    if (last && (last + ' ' + word).length <= 11) lines[lines.length - 1] = last + ' ' + word;
    else lines.push(word);
  }
  g.font = `bold 17px ${FONTS.display}`;
  lines.slice(0, 3).forEach((line, i) => g.fillText(line, cx, 120 + i * 20, w - 40));
  g.fillRect(cx - 22, 120 + lines.length * 20 - 6, 44, 1);
  g.font = `bold 11px ${FONTS.sans}`;
  g.fillText(subtitle.toUpperCase().split('').join(' '), cx, h - 31, w - 36);

  const image = ctx.createImageData(w, h);
  const mask = g.getImageData(0, 0, w, h).data;
  for (let i = 0; i < w * h; i++) {
    const k = 0.82 + Math.random() * 0.36;
    let r = 104 * k;
    let gr = 42 * k;
    let b = 28 * k;
    if (mask[i * 4 + 3] > 96) {
      const shine = 0.85 + Math.random() * 0.3;
      r = 214 * shine;
      gr = 170 * shine;
      b = 78 * shine;
    }
    image.data[i * 4] = r;
    image.data[i * 4 + 1] = gr;
    image.data[i * 4 + 2] = b;
    image.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return pixelTexture(canvas);
}

// The pasted-down sheets inside each cover. Drawn once.
function endpaperTexture(withPlate, anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_WIDTH / 2;
  canvas.height = CANVAS_HEIGHT / 2;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = '#d9c8a4';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = paperPattern(ctx);
  ctx.fillRect(0, 0, w, h);

  // Quiet repeating diamond pattern.
  ctx.strokeStyle = 'rgba(122, 43, 23, 0.16)';
  ctx.lineWidth = 1;
  const step = 36;
  for (let y = -step; y < h + step; y += step) {
    for (let x = -step; x < w + step; x += step) {
      const ox = (Math.round(y / step) % 2) * (step / 2);
      ctx.beginPath();
      ctx.moveTo(x + ox, y - 9);
      ctx.lineTo(x + ox + 9, y);
      ctx.lineTo(x + ox, y + 9);
      ctx.lineTo(x + ox - 9, y);
      ctx.closePath();
      ctx.stroke();
    }
  }

  // Shade toward the gutter.
  const gutterX = withPlate ? w : 0;
  const shade = ctx.createLinearGradient(gutterX, 0, gutterX + (withPlate ? -90 : 90), 0);
  shade.addColorStop(0, 'rgba(40, 25, 10, 0.45)');
  shade.addColorStop(1, 'rgba(40, 25, 10, 0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);

  if (withPlate) {
    const pw = 300;
    const ph = 190;
    const px = (w - pw) / 2;
    const py = h * 0.36;
    ctx.fillStyle = COLORS.paper;
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 9, py + 9, pw - 18, ph - 18);
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 14, py + 14, pw - 28, ph - 28);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.accent;
    ctx.font = `600 13px ${FONTS.sans}`;
    ctx.fillText('H O W   T O   R E A D', w / 2, py + 52);
    ctx.fillStyle = COLORS.ink;
    ctx.font = `italic 21px ${FONTS.body}`;
    ctx.fillText('Take a page by its outer edge', w / 2, py + 92);
    ctx.fillText('and turn it over.', w / 2, py + 120);
    ctx.fillStyle = COLORS.inkSoft;
    ctx.font = `15px ${FONTS.body}`;
    ctx.fillText('Click here to shut the book.', w / 2, py + 154);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}
