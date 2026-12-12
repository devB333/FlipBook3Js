// One side of a sheet: a 2D canvas, its persistent texture, the UI tree drawn
// on it and that tree's interaction state. Nothing here knows how the sheet is
// bent, it only ever sees flat canvas pixels.

import { CanvasTexture, SRGBColorSpace, LinearMipmapLinearFilter, LinearFilter } from 'three';
import { CANVAS_WIDTH, CANVAS_HEIGHT } from './config.js';
import { Container } from '../ui/Container.js';
import { COLORS, FONTS, paperPattern } from '../ui/theme.js';

// A pointer that moves this far, mostly vertically, while holding a widget
// inside a scroll area starts scrolling instead.
const SCROLL_TAKEOVER = 14;

export class PageSurface {
  constructor({ side, pageNumber = null, anisotropy = 1 }) {
    this.side = side; // 'front' | 'back'
    this.pageNumber = pageNumber;

    this.canvas = document.createElement('canvas');
    this.canvas.width = CANVAS_WIDTH;
    this.canvas.height = CANVAS_HEIGHT;
    this.ctx = this.canvas.getContext('2d');

    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = anisotropy;
    this.texture.minFilter = LinearMipmapLinearFilter;
    this.texture.magFilter = LinearFilter;
    if (side === 'back') {
      // The back is seen from behind the geometry, flip it so text reads.
      this.texture.repeat.set(-1, 1);
      this.texture.offset.set(1, 0);
    }

    this.root = new Container({ x: 0, y: 0, width: CANVAS_WIDTH, height: CANVAS_HEIGHT });
    this.root.surface = this;

    this.dirty = true;
    this.visible = false;
    this.hovered = null;
    this.captured = null;
    this.downX = 0;
    this.downY = 0;
  }

  markDirty() {
    this.dirty = true;
  }

  /** Advance content animations. Elements mark the surface dirty themselves. */
  update(dt) {
    this.root.updateTree(dt);
  }

  /** Redraw the canvas if anything changed. Returns true when it did. */
  render() {
    if (!this.dirty) return false;
    this.dirty = false;
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.drawPaper(ctx);
    this.root.drawTree(ctx);
    this.texture.needsUpdate = true;
    return true;
  }

  drawPaper(ctx) {
    const w = CANVAS_WIDTH;
    const h = CANVAS_HEIGHT;
    ctx.globalAlpha = 1;
    ctx.fillStyle = COLORS.paper;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = paperPattern(ctx);
    ctx.fillRect(0, 0, w, h);

    // Slightly aged toward the edges.
    const edge = ctx.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, h * 0.78);
    edge.addColorStop(0, 'rgba(120, 90, 50, 0)');
    edge.addColorStop(1, 'rgba(120, 90, 50, 0.13)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, w, h);

    if (this.pageNumber != null) {
      ctx.font = `italic 26px ${FONTS.body}`;
      ctx.fillStyle = COLORS.inkFaint;
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'center';
      ctx.fillText(String(this.pageNumber), w / 2, h - 58);
      ctx.textAlign = 'left';
    }
  }

  // ---- input, all coordinates in canvas pixels ----

  /** The interactive element under a point, or null. */
  pick(x, y) {
    return this.root.hitTest(x, y);
  }

  event(el, x, y, extra) {
    const local = el.toLocal(x, y);
    return { x, y, localX: local.x, localY: local.y, surface: this, inside: true, ...extra };
  }

  // `extra` is merged into the event: the pointer's id and modifier keys.
  pointerDown(x, y, extra) {
    this.downX = x;
    this.downY = y;
    for (let el = this.pick(x, y); el; el = el.parent) {
      if (el.onPointerDown(this.event(el, x, y, extra))) {
        this.captured = el;
        return true;
      }
    }
    return false;
  }

  /** Returns 'yield' when the widget gives the gesture up to the page. */
  pointerMove(x, y, inside = true, extra) {
    const el = this.captured;
    if (!el) return null;
    if (el.yieldsToScroll) {
      const dy = Math.abs(y - this.downY);
      if (dy > SCROLL_TAKEOVER && dy > Math.abs(x - this.downX)) {
        let scroller = el.parent;
        while (scroller && !(scroller.isScrollContainer && scroller.maxScroll > 0)) scroller = scroller.parent;
        if (scroller) {
          el.onPointerCancel();
          this.captured = scroller;
          scroller.onPointerDown(this.event(scroller, x, y));
          return null;
        }
      }
    }
    if (el.onPointerMove(this.event(el, x, y, { inside, ...extra })) === 'yield') {
      this.pointerCancel();
      return 'yield';
    }
    return null;
  }

  pointerUp(x, y, inside = true, extra) {
    const el = this.captured;
    if (!el) return;
    this.captured = null;
    el.onPointerUp(this.event(el, x, y, { inside, ...extra }));
  }

  /** A further finger lands while a multi-touch widget holds the gesture. */
  fingerDown(x, y, extra) {
    const el = this.captured;
    if (!el || !el.multiTouch) return false;
    el.onPointerDown(this.event(el, x, y, extra));
    return true;
  }

  /** One of several fingers lifts; the widget keeps the gesture. */
  fingerUp(x, y, extra) {
    const el = this.captured;
    if (el) el.onPointerUp(this.event(el, x, y, extra));
  }

  pointerCancel() {
    const el = this.captured;
    this.captured = null;
    if (el) el.onPointerCancel();
  }

  hover(x, y) {
    const el = this.pick(x, y);
    if (el !== this.hovered) {
      if (this.hovered) this.hovered.onHoverEnd();
      this.hovered = el;
      if (el) el.onHoverStart();
    }
    if (el) el.onHoverMove(this.event(el, x, y));
    return el;
  }

  hoverEnd() {
    if (this.hovered) this.hovered.onHoverEnd();
    this.hovered = null;
  }

  wheel(x, y, deltaY) {
    for (let el = this.pick(x, y); el; el = el.parent) {
      if (el.onWheel(this.event(el, x, y, { deltaY }))) return true;
    }
    return false;
  }

  /** Offer a key to the content. True when something took it. */
  keyDown(event) {
    return this.root.keyTree(event);
  }

  dispose() {
    this.texture.dispose();
  }
}
