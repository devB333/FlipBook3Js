// A picture: either a bitmap loaded from a URL, or a `painter` function that
// draws into the given box. Redraws its page when a bitmap arrives.

import { UIElement } from './UIElement.js';
import { COLORS, roundRect } from './theme.js';

const cache = new Map();

function load(src, done) {
  let entry = cache.get(src);
  if (!entry) {
    entry = { image: new window.Image(), ready: false, waiting: [] };
    entry.image.onload = () => {
      entry.ready = true;
      for (const fn of entry.waiting) fn();
      entry.waiting.length = 0;
    };
    entry.image.src = src;
    cache.set(src, entry);
  }
  if (!entry.ready) entry.waiting.push(done);
  return entry;
}

export class Image extends UIElement {
  constructor(options = {}) {
    super(options);
    this.painter = options.painter ?? null; // (ctx, width, height) => void
    this.fit = options.fit ?? 'cover'; // 'cover' | 'contain'
    this.radius = options.radius ?? 0;
    this.border = options.border ?? null;
    this.entry = null;
    if (options.src) this.setSource(options.src);
  }

  setSource(src) {
    this.entry = load(src, () => this.markDirty());
    this.markDirty();
  }

  draw(ctx) {
    const { width: w, height: h } = this;
    ctx.save();
    roundRect(ctx, 0, 0, w, h, this.radius);
    ctx.clip();

    if (this.painter) {
      this.painter(ctx, w, h);
    } else if (this.entry && this.entry.ready) {
      const img = this.entry.image;
      const pick = this.fit === 'cover' ? Math.max : Math.min;
      const scale = pick(w / img.naturalWidth, h / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    } else {
      ctx.fillStyle = COLORS.paperShade;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();

    if (this.border) {
      roundRect(ctx, 0, 0, w, h, this.radius);
      ctx.strokeStyle = this.border;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}
