// A clipped viewport onto a column of content. Scrolls by wheel, by dragging
// the content (with inertia) or by its scrollbar. Add children to `.content`.

import { UIElement } from './UIElement.js';
import { Container } from './Container.js';
import { Scrollbar } from './Scrollbar.js';

const FADE = 44;

export class ScrollContainer extends UIElement {
  constructor(options = {}) {
    super(options);
    this.clip = true;
    this.interactive = true;
    this.isScrollContainer = true;
    this.fadeColor = options.fadeColor ?? '243, 234, 214';

    this.scrollY = 0;
    this.velocity = 0;
    this.dragging = false;
    this.lastY = 0;

    const barWidth = 26;
    this.content = new Container({
      layout: 'column',
      gap: options.gap ?? 0,
      padding: options.padding ?? 0,
      width: this.width - barWidth - 8,
    });
    // Only draw the rows that are in view.
    this.content.drawChildren = (ctx) => {
      const top = this.scrollY;
      const bottom = this.scrollY + this.height;
      for (const child of this.content.children) {
        if (child.y + child.height < top || child.y > bottom) continue;
        child.drawTree(ctx);
      }
    };
    this.scrollbar = new Scrollbar(this, { x: this.width - barWidth, y: 0, height: this.height });
    super.add(this.content);
    super.add(this.scrollbar);
  }

  get maxScroll() {
    return Math.max(0, this.content.height - this.height);
  }

  /** The content grew or shrank. */
  relayout() {
    this.setScroll(this.scrollY);
  }

  setScroll(y) {
    const next = Math.min(this.maxScroll, Math.max(0, y));
    if (next === this.scrollY && this.content.y === -next) return;
    this.scrollY = next;
    this.content.y = -next;
    this.markDirty();
  }

  onPointerDown(e) {
    if (this.maxScroll <= 0) return false; // nothing to scroll, let the page have it
    this.dragging = true;
    this.velocity = 0;
    this.lastY = e.y;
    this.downX = e.x;
    this.downY = e.y;
    this.committed = false;
    return true;
  }

  onPointerMove(e) {
    if (!this.dragging || !e.inside) return;
    if (!this.committed) {
      // A sideways pull is not a scroll, hand the gesture back to the page.
      const dx = Math.abs(e.x - this.downX);
      const travel = Math.abs(e.y - this.downY);
      if (dx > 22 && dx > travel * 1.6) return 'yield';
      if (travel > 12) this.committed = true;
    }
    const dy = e.y - this.lastY;
    this.lastY = e.y;
    this.setScroll(this.scrollY - dy);
    this.velocity = this.velocity * 0.6 - dy * 60 * 0.4; // pixels per second, smoothed
  }

  onPointerUp() {
    this.dragging = false;
  }

  onPointerCancel() {
    this.dragging = false;
    this.velocity = 0;
  }

  onWheel(e) {
    if (this.maxScroll <= 0) return false;
    this.velocity = 0;
    this.setScroll(this.scrollY + e.deltaY);
    return true;
  }

  update(dt) {
    if (this.dragging || Math.abs(this.velocity) < 4) {
      if (!this.dragging) this.velocity = 0;
      return;
    }
    const before = this.scrollY;
    this.setScroll(this.scrollY + this.velocity * dt);
    this.velocity *= Math.exp(-dt * 4.5);
    if (this.scrollY === before) this.velocity = 0; // hit an end
  }

  drawOverlay(ctx) {
    // Fade the content out where more lies beyond the edge.
    const w = this.content.width + 8;
    if (this.scrollY > 0.5) {
      const g = ctx.createLinearGradient(0, 0, 0, FADE);
      g.addColorStop(0, `rgba(${this.fadeColor}, 1)`);
      g.addColorStop(1, `rgba(${this.fadeColor}, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, FADE);
    }
    if (this.scrollY < this.maxScroll - 0.5) {
      const g = ctx.createLinearGradient(0, this.height - FADE, 0, this.height);
      g.addColorStop(0, `rgba(${this.fadeColor}, 0)`);
      g.addColorStop(1, `rgba(${this.fadeColor}, 1)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, this.height - FADE, w, FADE);
    }
  }
}
