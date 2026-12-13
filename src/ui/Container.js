// Groups elements. Optionally lays its children out in a column or a row and
// sizes itself around them; optionally paints a panel behind them.

import { UIElement } from './UIElement.js';
import { roundRect } from './theme.js';

export class Container extends UIElement {
  constructor(options = {}) {
    super(options);
    this.layout = options.layout ?? null; // null | 'column' | 'row'
    this.gap = options.gap ?? 0;
    this.padding = options.padding ?? 0;
    this.align = options.align ?? 'start'; // cross axis: 'start' | 'center' | 'end'
    this.background = options.background ?? null;
    this.border = options.border ?? null;
    this.borderWidth = options.borderWidth ?? 1.5;
    this.radius = options.radius ?? 0;
    this.autoHeight = options.height == null;
    // A row without a given width is as wide as its children, a column
    // layout must not stretch it.
    this.sizesItself = this.layout === 'row' && this.autoWidth;
  }

  childrenChanged() {
    this.relayout();
  }

  relayout() {
    if (!this.layout) return;
    const before = this.width + ':' + this.height;
    const pad = this.padding;

    
    

    if (this.layout === 'column') {
      const inner = this.width - pad * 2;
      let y = pad;
      for (const child of this.children) {
        if (!child.visible) continue;
        if (child.autoWidth && !child.sizesItself) {
          child.width = inner;
          child.widthAssigned = true;
          child.relayout();
        }
        if(!(child.marginLeft === 0) || !(child.marginRight === 0))
        {
          child.x = pad + crossOffset(this.align, inner, child.width)
          + child.marginLeft - child.marginRight;
          
        }
        else
          child.x = pad + crossOffset(this.align, inner, child.width);
        y += child.marginTop;
        child.y = y;
        y += child.height + this.gap + child.marginBottom;
      }
      if (this.autoHeight) this.height = Math.max(0, y - this.gap) + pad;
    } else {
      let x = pad;
      let tallest = 0;
      for (const child of this.children) if (child.visible) tallest = Math.max(tallest, child.height);
      for (const child of this.children) {
        if (!child.visible) continue;
        x += child.marginLeft;
        child.x = x;
        child.y = pad + crossOffset(this.align, tallest, child.height);
        x += child.width + this.gap + child.marginRight;
      }
      if (this.autoWidth) this.width = Math.max(0, x - this.gap) + pad;
      if (this.autoHeight) this.height = tallest + pad * 2;
    }

    if (before !== this.width + ':' + this.height && this.parent) this.parent.relayout();
    this.markDirty();
  }

  draw(ctx) {
    if (!this.background && !this.border) return;
    roundRect(ctx, 0, 0, this.width, this.height, this.radius);
    if (this.background) {
      ctx.fillStyle = this.background;
      ctx.fill();
    }
    if (this.border) {
      ctx.strokeStyle = this.border;
      ctx.lineWidth = this.borderWidth;
      ctx.stroke();
    }
  }
}

function crossOffset(align, available, size) {
  if (align === 'center') return (available - size) / 2;
  if (align === 'end') return available - size;
  return 0;
}

/** A horizontal rule, optionally with a small diamond in the middle. */
export class Divider extends UIElement {
  constructor(options = {}) {
    super({ height: 16, ...options });
    this.color = options.color ?? 'rgba(43, 34, 25, 0.28)';
    this.ornament = options.ornament ?? false;
  }

  draw(ctx) {
    const y = this.height / 2;
    ctx.strokeStyle = this.color;
    ctx.fillStyle = this.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (this.ornament) {
      const c = this.width / 2;
      ctx.moveTo(0, y);
      ctx.lineTo(c - 16, y);
      ctx.moveTo(c + 16, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(c, y - 6);
      ctx.lineTo(c + 6, y);
      ctx.lineTo(c, y + 6);
      ctx.lineTo(c - 6, y);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }
  }
}
