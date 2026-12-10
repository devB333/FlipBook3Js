// A shelf of record sleeves over a turntable. Drag the shelf or use the
// buttons to pick a record; press the centred sleeve, the platter or Play to
// spin it. Everything is drawn procedurally from the record data.

import { UIElement } from './UIElement.js';
import { Button } from './Button.js';
import { COLORS, FONTS, fontString } from './theme.js';

const SHELF_HEIGHT = 336;
const SLEEVE = 268;
const SPACING = 238;
const RPM = (33.33 / 60) * Math.PI * 2; // radians per second

export class VinylGallery extends UIElement {
  constructor(options = {}) {
    super(options);
    this.records = options.records ?? [];
    this.onSelect = options.onSelect ?? null;
    this.interactive = true;

    this.selected = 0;
    this.position = 0; // shelf scroll, in records
    this.playing = false;
    this.angle = 0;
    this.spin = 0; // 0 stopped, 1 full speed
    this.arm = 0; // 0 parked, 1 on the record
    this.swap = 1; // 0 a new record has just been put on, 1 it is in place
    this.dragging = false;
    this.dragStartX = 0;
    this.dragStartPosition = 0;
    this.dragMoved = false;
    this.pressedPlatter = false;

    this.sleeves = this.records.map((record) => renderSleeve(record));

    this.deckTop = SHELF_HEIGHT + 36;
    this.platter = { x: 232, y: this.deckTop + 236, r: 218 };

    const column = 506;
    const buttonY = this.deckTop + 352;
    this.prevButton = this.add(
      new Button({ x: column, y: buttonY, width: 74, label: '‹', size: 38, variant: 'outline', onClick: () => this.step(-1) }),
    );
    this.playButton = this.add(
      new Button({ x: column + 88, y: buttonY, width: 170, label: 'Play', onClick: () => this.togglePlay() }),
    );
    this.nextButton = this.add(
      new Button({ x: column + 272, y: buttonY, width: 74, label: '›', size: 38, variant: 'outline', onClick: () => this.step(1) }),
    );
    this.infoX = column;
    this.height = options.height ?? this.deckTop + 480;
  }

  get record() {
    return this.records[this.selected];
  }

  select(index) {
    index = Math.min(this.records.length - 1, Math.max(0, index));
    if (index === this.selected) return;
    this.selected = index;
    this.swap = 0;
    if (this.onSelect) this.onSelect(this.record, index);
    this.markDirty();
  }

  step(direction) {
    this.select(this.selected + direction);
  }

  togglePlay() {
    this.playing = !this.playing;
    this.playButton.setLabel(this.playing ? 'Pause' : 'Play');
    this.markDirty();
  }

  // ---- input ----

  onPointerDown(e) {
    if (e.localY < SHELF_HEIGHT) {
      this.dragging = true;
      this.dragMoved = false;
      this.dragStartX = e.x;
      this.dragStartPosition = this.position;
      return true;
    }
    if (this.overPlatter(e)) {
      this.pressedPlatter = true;
      return true;
    }
    return false;
  }

  onPointerMove(e) {
    if (!this.dragging || !e.inside) return;
    const dx = e.x - this.dragStartX;
    if (Math.abs(dx) > 10) this.dragMoved = true;
    if (this.dragMoved) {
      const limit = this.records.length - 1;
      this.position = Math.min(limit + 0.35, Math.max(-0.35, this.dragStartPosition - dx / SPACING));
      this.markDirty();
    }
  }

  onPointerUp(e) {
    if (this.pressedPlatter) {
      this.pressedPlatter = false;
      if (e.inside && this.overPlatter(e)) this.togglePlay();
      return;
    }
    if (!this.dragging) return;
    this.dragging = false;
    if (this.dragMoved) {
      this.select(Math.round(this.position));
    } else if (e.inside) {
      const index = Math.round(this.position + (e.localX - this.width / 2) / SPACING);
      if (index === this.selected) this.togglePlay();
      else this.select(index);
    }
  }

  onPointerCancel() {
    this.dragging = false;
    this.pressedPlatter = false;
  }

  onHoverMove(e) {
    this.cursor = e.localY < SHELF_HEIGHT || this.overPlatter(e) ? 'pointer' : null;
  }

  overPlatter(e) {
    return Math.hypot(e.localX - this.platter.x, e.localY - this.platter.y) < this.platter.r;
  }

  // ---- animation ----

  update(dt) {
    let moving = false;

    if (!this.dragging) {
      const gap = this.selected - this.position;
      if (Math.abs(gap) > 0.001) {
        this.position += gap * (1 - Math.exp(-dt * 9));
        moving = true;
      } else {
        this.position = this.selected;
      }
    }

    const wantSpin = this.playing ? 1 : 0;
    if (Math.abs(wantSpin - this.spin) > 0.002) {
      this.spin += (wantSpin - this.spin) * (1 - Math.exp(-dt * 2.2));
      moving = true;
    } else {
      this.spin = wantSpin;
    }
    if (this.spin > 0) {
      this.angle = (this.angle + RPM * this.spin * dt) % (Math.PI * 2);
      moving = true;
    }

    if (Math.abs(wantSpin - this.arm) > 0.002) {
      this.arm += (wantSpin - this.arm) * (1 - Math.exp(-dt * 4));
      moving = true;
    } else {
      this.arm = wantSpin;
    }

    if (this.swap < 1) {
      this.swap = Math.min(1, this.swap + dt * 2.6);
      moving = true;
    }

    if (moving) this.markDirty();
  }

  // ---- drawing ----

  draw(ctx) {
    this.drawShelf(ctx);
    this.drawDeck(ctx);
    this.drawInfo(ctx);
  }

  drawShelf(ctx) {
    const cx = this.width / 2;
    const baseline = SHELF_HEIGHT - 22;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, this.width, SHELF_HEIGHT);
    ctx.clip();

    // Furthest first, so the centred sleeve ends up on top.
    const order = this.records.map((_, i) => i).sort((a, b) => Math.abs(b - this.position) - Math.abs(a - this.position));
    for (const i of order) {
      const d = i - this.position;
      const far = Math.abs(d);
      if (far > 3.2) continue;
      const scale = 1 - Math.min(far, 2.5) * 0.17;
      const size = SLEEVE * scale;
      const x = cx + d * SPACING * (1 - Math.min(far, 3) * 0.07);
      const y = baseline - size;

      ctx.save();
      ctx.shadowColor = 'rgba(30, 18, 8, 0.45)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
      ctx.drawImage(this.sleeves[i], x - size / 2, y, size, size);
      ctx.restore();

      const dim = Math.min(far, 2) * 0.24;
      if (dim > 0.01) {
        ctx.fillStyle = `rgba(243, 234, 214, ${dim})`;
        ctx.fillRect(x - size / 2, y, size, size);
      }
    }
    ctx.restore();

    // Shelf board.
    ctx.fillStyle = COLORS.ink;
    ctx.fillRect(0, baseline, this.width, 5);
    ctx.fillStyle = 'rgba(43, 34, 25, 0.16)';
    ctx.fillRect(0, baseline + 5, this.width, 9);
  }

  drawDeck(ctx) {
    const { x, y, r } = this.platter;
    const record = this.record;

    // Platter mat.
    ctx.fillStyle = '#3b3027';
    ctx.beginPath();
    ctx.arc(x, y, r + 10, 0, Math.PI * 2);
    ctx.fill();

    // The record drops into place when a new one is chosen.
    const settle = 1 - Math.pow(1 - this.swap, 3);
    ctx.save();
    ctx.translate(x, y - (1 - settle) * 46);
    ctx.globalAlpha *= 0.25 + 0.75 * settle;

    const disc = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r);
    disc.addColorStop(0, '#191512');
    disc.addColorStop(1, '#0b0908');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
    ctx.lineWidth = 1;
    for (let g = r * 0.42; g < r - 6; g += 5) {
      ctx.beginPath();
      ctx.arc(0, 0, g, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Light catching the grooves. It stays put while the record turns.
    if (ctx.createConicGradient) {
      const sheen = ctx.createConicGradient(-0.6, 0, 0);
      for (const [at, a] of [[0, 0.16], [0.07, 0], [0.43, 0], [0.5, 0.13], [0.57, 0], [0.93, 0], [1, 0.16]]) {
        sheen.addColorStop(at, `rgba(255, 244, 225, ${a})`);
      }
      ctx.fillStyle = sheen;
      ctx.beginPath();
      ctx.arc(0, 0, r - 3, 0, Math.PI * 2);
      ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2, true);
      ctx.fill();
    }

    // Label, turning with the record.
    ctx.rotate(this.angle);
    const lr = r * 0.36;
    ctx.fillStyle = record.art.label ?? record.art.colors[1];
    ctx.beginPath();
    ctx.arc(0, 0, lr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, lr - 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = record.art.colors[0];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = fontString({ size: 15, weight: 700, family: FONTS.sans });
    ctx.fillText(record.title.toUpperCase().slice(0, 18), 0, -lr * 0.5);
    ctx.font = fontString({ size: 13, family: FONTS.sans });
    ctx.fillText('SIDE A · 33⅓', 0, lr * 0.52);
    ctx.fillStyle = COLORS.paper;
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.textAlign = 'left';

    // Tonearm.
    const pivot = { x: x + r + 34, y: y - r + 18 };
    const swing = 0.2 + this.arm * 0.37;
    ctx.save();
    ctx.translate(pivot.x, pivot.y);
    ctx.rotate(swing);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#8f8576';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(0, 232);
    ctx.stroke();
    ctx.fillStyle = COLORS.ink;
    ctx.fillRect(-13, 222, 26, 44);
    ctx.fillStyle = '#5c5146';
    ctx.fillRect(-15, -50, 30, 26);
    ctx.restore();
    ctx.fillStyle = '#5c5146';
    ctx.beginPath();
    ctx.arc(pivot.x, pivot.y, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b7ab99';
    ctx.beginPath();
    ctx.arc(pivot.x, pivot.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineCap = 'butt';
  }

  drawInfo(ctx) {
    const record = this.record;
    const x = this.infoX;
    let y = this.deckTop + 96;
    const width = this.width - x;
    ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = COLORS.accent;
    ctx.font = fontString({ size: 17, weight: 600, family: FONTS.sans });
    if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
    ctx.fillText(this.playing ? 'NOW SPINNING' : 'ON THE PLATTER', x, y);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

    y += 54;
    ctx.fillStyle = COLORS.ink;
    ctx.font = fontString({ size: 44, family: FONTS.display });
    for (const line of wrapLines(ctx, record.title, width)) {
      ctx.fillText(line, x, y);
      y += 52;
    }

    ctx.fillStyle = COLORS.inkSoft;
    ctx.font = fontString({ size: 26, italic: true });
    ctx.fillText(record.artist, x, y + 2);
    ctx.font = fontString({ size: 22 });
    ctx.fillText(`${record.year} · ${record.genre}`, x, y + 40);

    // Position dots.
    const dotsY = this.deckTop + 448;
    for (let i = 0; i < this.records.length; i++) {
      ctx.fillStyle = i === this.selected ? COLORS.accent : 'rgba(43, 34, 25, 0.22)';
      ctx.beginPath();
      ctx.arc(x + 9 + i * 24, dotsY, i === this.selected ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function wrapLines(ctx, text, width) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const candidate = line ? line + ' ' + word : word;
    if (line && ctx.measureText(candidate).width > width) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  lines.push(line);
  return lines;
}

/** Paint a record sleeve once, onto its own small canvas. */
function renderSleeve(record) {
  const size = 320;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const [bg, fg, extra] = record.art.colors;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  switch (record.art.style) {
    case 'rings':
      for (let i = 7; i > 0; i--) {
        ctx.fillStyle = i % 2 ? fg : extra;
        ctx.beginPath();
        ctx.arc(size * 0.5, size * 0.58, i * 21, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'sun':
      ctx.fillStyle = extra;
      ctx.fillRect(0, size * 0.62, size, size * 0.38);
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(size * 0.5, size * 0.62, 92, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = bg;
      ctx.lineWidth = 7;
      for (let i = 1; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(0, size * 0.62 + i * 20);
        ctx.lineTo(size, size * 0.62 + i * 20);
        ctx.stroke();
      }
      break;
    case 'stripes':
      ctx.save();
      ctx.translate(size / 2, size / 2);
      ctx.rotate(-0.6);
      for (let i = -6; i < 6; i++) {
        ctx.fillStyle = i % 2 ? fg : extra;
        ctx.fillRect(i * 44, -size, 22, size * 2);
      }
      ctx.restore();
      break;
    case 'grid':
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 5; col++) {
          ctx.fillStyle = (row * 3 + col * 5) % 4 === 0 ? extra : fg;
          ctx.beginPath();
          ctx.arc(52 + col * 54, 96 + row * 46, (row + col) % 3 === 0 ? 19 : 12, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    case 'wave':
      ctx.lineWidth = 9;
      for (let i = 0; i < 9; i++) {
        ctx.strokeStyle = i % 3 === 0 ? extra : fg;
        ctx.beginPath();
        for (let x = 0; x <= size; x += 8) {
          const y = 96 + i * 24 + Math.sin(x / 34 + i * 0.7) * 16;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      break;
    default: // 'blocks'
      ctx.fillStyle = fg;
      ctx.fillRect(34, 104, 150, 182);
      ctx.fillStyle = extra;
      ctx.fillRect(136, 64, 150, 150);
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(160, 176, 44, 0, Math.PI * 2);
      ctx.fill();
  }

  // Title strip.
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, 62);
  ctx.fillStyle = fg;
  ctx.textBaseline = 'alphabetic';
  ctx.font = fontString({ size: 22, weight: 700, family: FONTS.sans });
  ctx.fillText(record.title.toUpperCase(), 18, 34, size - 36);
  ctx.font = fontString({ size: 15, family: FONTS.sans });
  ctx.fillText(record.artist, 18, 54, size - 36);

  // Worn edges.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 118, 0, Math.PI * 2);
  ctx.stroke();
  return canvas;
}
