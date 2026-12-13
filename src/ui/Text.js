// A block of text. Wraps to its width and sizes its own height.

import { UIElement } from './UIElement.js';
import { COLORS, FONTS, fontString } from './theme.js';

let measurer = null;
function measureContext() {
  if (!measurer) measurer = document.createElement('canvas').getContext('2d');
  return measurer;
}

export class Text extends UIElement {
  constructor(options = {}) {
    super(options);
    this.text = options.text ?? '';
    this.size = options.size ?? 30;
    this.weight = options.weight ?? 400;
    this.italic = options.italic ?? false;
    this.family = options.family ?? FONTS.body;
    this.color = options.color ?? COLORS.ink;
    this.align = options.align ?? 'left';
    this.lineHeight = options.lineHeight ?? 1.45;
    this.letterSpacing = options.letterSpacing ?? 0;
    this.underline = options.underline ?? false;
    this.lines = [];
    this.relayout();
  }

  get font() {
    return fontString(this);
  }

  setText(text) {
    text = String(text);
    if (text === this.text) return;
    this.text = text;
    this.relayout();
    if (this.parent) this.parent.relayout();
    this.markDirty();
  }

  setColor(color) {
    if (color === this.color) return;
    this.color = color;
    this.markDirty();
  }

  relayout() {
    const ctx = measureContext();
    ctx.font = this.font;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${this.letterSpacing}px`;

    const lines = [];
    // Wrap to a width given by the author or by a column layout.
    const wrap = this.width > 0 && (!this.autoWidth || this.widthAssigned === true);
    for (const paragraph of this.text.split('\n')) {
      if (!wrap) {
        lines.push(paragraph);
        continue;
      }
      let line = '';
      for (const word of paragraph.split(' ')) {
        const candidate = line ? line + ' ' + word : word;
        if (line && ctx.measureText(candidate).width > this.width) {
          lines.push(line);
          line = word;
        } else {
          line = candidate;
        }
      }
      lines.push(line);
    }
    this.lines = lines;
    if (!wrap) {
      let widest = 0;
      for (const line of lines) widest = Math.max(widest, ctx.measureText(line).width);
      this.width = Math.ceil(widest);
    }
    this.height = Math.ceil(lines.length * this.size * this.lineHeight);
  }

  draw(ctx) {
    ctx.font = this.font;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${this.letterSpacing}px`;
    ctx.fillStyle = this.color;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = this.align;
    const x = this.align === 'center' ? this.width / 2 : this.align === 'right' ? this.width : 0;
    const step = this.size * this.lineHeight;
    const first = (step - this.size) / 2 + this.size * 0.82;
    for (let i = 0; i < this.lines.length; i++) {
      const y = first + i * step;
      ctx.fillText(this.lines[i], x, first + i * step);
      if(this.underline)
      {
        const width = ctx.measureText(this.lines[i]).width;
        const startX = this.align === 'center' ? x - width / 2
                     : this.align === 'right' ? x - width
                     : x;
                     
        ctx.beginPath();
        ctx.moveTo(x, y + 4);
        ctx.lineTo(x + width, y + 4);
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    ctx.textAlign = 'left';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  }
}
