// A push button. Animates its hover and press states and fires onClick when
// the pointer is released on it.

import { UIElement } from './UIElement.js';
import { COLORS, FONTS, fontString, roundRect, mix } from './theme.js';

export class Button extends UIElement {
  constructor(options = {}) {
    super({ height: 64, ...options });
    this.label = options.label ?? '';
    this.detail = options.detail ?? ''; // right-aligned text, 'row' variant
    this.variant = options.variant ?? 'solid'; // 'solid' | 'outline' | 'row'
    this.size = options.size ?? 26;
    this.onClick = options.onClick ?? null;
    this.enabled = options.enabled ?? true;

    this.interactive = true;
    this.grabPriority = true;
    this.yieldsToScroll = true;
    this.cursor = 'pointer';

    this.hovered = false;
    this.pressed = false;
    this.hoverT = 0;
    this.pressT = 0;

    if (options.width == null && this.variant !== 'row') this.autoSize();
  }

  autoSize() {
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = fontString({ size: this.size, weight: 600, family: FONTS.sans });
    this.width = Math.ceil(ctx.measureText(this.label).width) + 64;
    this.autoWidth = false;
  }

  setLabel(label) {
    if (label === this.label) return;
    this.label = label;
    this.markDirty();
  }

  onHoverStart() {
    this.hovered = true;
  }

  onHoverEnd() {
    this.hovered = false;
  }

  onPointerDown() {
    if (!this.enabled) return false;
    this.pressed = true;
    return true;
  }

  onPointerMove(e) {
    const inside = e.inside && e.localX >= 0 && e.localY >= 0 && e.localX < this.width && e.localY < this.height;
    this.pressed = inside;
  }

  onPointerUp() {
    const fire = this.pressed;
    this.pressed = false;
    if (fire && this.onClick) this.onClick(this);
  }

  onPointerCancel() {
    this.pressed = false;
  }

  update(dt) {
    const k = 1 - Math.exp(-dt * 16);
    const hover = this.hovered || this.pressed ? 1 : 0;
    const press = this.pressed ? 1 : 0;
    if (Math.abs(hover - this.hoverT) > 0.004 || Math.abs(press - this.pressT) > 0.004) {
      this.hoverT += (hover - this.hoverT) * k;
      this.pressT += (press - this.pressT) * k;
      this.markDirty();
    } else {
      this.hoverT = hover;
      this.pressT = press;
    }
  }

  draw(ctx) {
    const { width: w, height: h } = this;
    const hover = this.hoverT;
    const sink = this.pressT * 2;
    ctx.textBaseline = 'middle';

    if (this.variant === 'row') {
      // A contents line: label, dotted leader, detail.
      if (hover > 0.01) {
        ctx.fillStyle = `rgba(155, 58, 34, ${0.09 * hover})`;
        roundRect(ctx, -14, 0, w + 28, h, 8);
        ctx.fill();
      }
      const ink = mix(COLORS.ink, COLORS.accent, hover);
      ctx.fillStyle = ink;
      ctx.font = fontString({ size: this.size, family: FONTS.display });
      const shift = hover * 8;
      ctx.textAlign = 'left';
      ctx.fillText(this.label, shift, h / 2 + sink);
      const labelWidth = ctx.measureText(this.label).width;
      ctx.font = fontString({ size: this.size * 0.82, italic: true });
      ctx.textAlign = 'right';
      ctx.fillText(this.detail, w, h / 2 + sink);
      const detailWidth = ctx.measureText(this.detail).width;
      ctx.strokeStyle = COLORS.inkFaint;
      ctx.lineWidth = 2;
      ctx.setLineDash([2, 9]);
      ctx.beginPath();
      ctx.moveTo(labelWidth + shift + 16, h / 2 + 8);
      ctx.lineTo(w - detailWidth - 16, h / 2 + 8);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.textAlign = 'left';
      return;
    }

    const solid = this.variant === 'solid';
    roundRect(ctx, 0, sink, w, h, h / 2);
    if (solid) {
      ctx.fillStyle = mix(COLORS.accent, COLORS.accentDark, hover);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(155, 58, 34, ${0.12 * hover})`;
      ctx.fill();
      ctx.strokeStyle = COLORS.accent;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    ctx.globalAlpha *= this.enabled ? 1 : 0.4;
    ctx.fillStyle = solid ? COLORS.paper : COLORS.accent;
    ctx.font = fontString({ size: this.size, weight: 600, family: FONTS.sans });
    ctx.textAlign = 'center';
    ctx.fillText(this.label, w / 2, h / 2 + sink + 1);
    ctx.textAlign = 'left';
  }
}
