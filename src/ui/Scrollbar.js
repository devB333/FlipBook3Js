// Draggable scrollbar for a ScrollContainer.

import { UIElement } from './UIElement.js';

const MIN_THUMB = 48;

export class Scrollbar extends UIElement {
  constructor(scroller, options = {}) {
    super({ width: 26, ...options });
    this.scroller = scroller;
    this.interactive = true;
    this.grabPriority = true;
    this.cursor = 'pointer';
    this.hovered = false;
    this.dragging = false;
    this.grabOffset = 0;
    this.glow = 0;
  }

  get thumb() {
    const s = this.scroller;
    const size = Math.max(MIN_THUMB, (this.height * s.height) / Math.max(s.content.height, 1));
    const travel = this.height - size;
    const y = s.maxScroll > 0 ? (s.scrollY / s.maxScroll) * travel : 0;
    return { y, size, travel };
  }

  onHoverStart() {
    this.hovered = true;
  }

  onHoverEnd() {
    this.hovered = false;
  }

  onPointerDown(e) {
    if (this.scroller.maxScroll <= 0) return false;
    const { y, size } = this.thumb;
    // A press on the track jumps the thumb there, then drags it.
    this.grabOffset = e.localY >= y && e.localY <= y + size ? e.localY - y : size / 2;
    this.dragging = true;
    this.scroller.velocity = 0;
    this.moveTo(e.localY);
    return true;
  }

  onPointerMove(e) {
    if (this.dragging) this.moveTo(e.localY);
  }

  onPointerUp() {
    this.dragging = false;
  }

  onPointerCancel() {
    this.dragging = false;
  }

  moveTo(localY) {
    const { travel } = this.thumb;
    if (travel <= 0) return;
    this.scroller.setScroll(((localY - this.grabOffset) / travel) * this.scroller.maxScroll);
  }

  update(dt) {
    const want = this.hovered || this.dragging ? 1 : 0;
    if (Math.abs(want - this.glow) > 0.004) {
      this.glow += (want - this.glow) * (1 - Math.exp(-dt * 14));
      this.markDirty();
    } else {
      this.glow = want;
    }
  }

  draw(ctx) {
    if (this.scroller.maxScroll <= 0) return;
    const { y, size } = this.thumb;
    const x = this.width - 10;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(43, 34, 25, 0.12)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, 4);
    ctx.lineTo(x, this.height - 4);
    ctx.stroke();
    ctx.strokeStyle = `rgba(155, 58, 34, ${0.55 + 0.45 * this.glow})`;
    ctx.lineWidth = 6 + 4 * this.glow;
    ctx.beginPath();
    ctx.moveTo(x, y + 6);
    ctx.lineTo(x, y + size - 6);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
}
