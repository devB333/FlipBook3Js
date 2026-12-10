// Colours, type and small drawing helpers shared by every page.

export const COLORS = {
  paper: '#f3ead6',
  paperShade: '#e8dcc2',
  ink: '#2b2219',
  inkSoft: '#665848',
  inkFaint: '#a09079',
  accent: '#9b3a22',
  accentDark: '#742914',
  gold: '#a8843f',
  rule: 'rgba(43, 34, 25, 0.28)',
};

export const FONTS = {
  display: '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif',
  body: 'Georgia, "Iowan Old Style", "Times New Roman", serif',
  sans: '"Helvetica Neue", "Segoe UI", Roboto, Arial, sans-serif',
};

export function fontString({ size, weight = 400, italic = false, family = FONTS.body }) {
  return `${italic ? 'italic ' : ''}${weight} ${size}px ${family}`;
}

/** Trace a rounded rectangle path. */
export function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

let grain = null;

/** Fine paper grain as a repeating fill. Built once. */
export function paperPattern(ctx) {
  if (!grain) {
    grain = document.createElement('canvas');
    grain.width = 256;
    grain.height = 256;
    const g = grain.getContext('2d');
    for (let i = 0; i < 5200; i++) {
      const dark = Math.random() > 0.45;
      g.fillStyle = dark
        ? `rgba(95, 70, 40, ${Math.random() * 0.07})`
        : `rgba(255, 252, 240, ${Math.random() * 0.12})`;
      const s = Math.random() * 2.2 + 0.4;
      g.fillRect(Math.random() * 256, Math.random() * 256, s, s * (0.5 + Math.random()));
    }
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = `rgba(110, 85, 50, ${Math.random() * 0.06})`;
      g.lineWidth = 0.6;
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (Math.random() - 0.5) * 26, y + (Math.random() - 0.5) * 8);
      g.stroke();
    }
  }
  return ctx.createPattern(grain, 'repeat');
}

/** Blend two #rrggbb colours. */
export function mix(a, b, k) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift) => {
    const x = (pa >> shift) & 255;
    const y = (pb >> shift) & 255;
    return Math.round(x + (y - x) * k);
  };
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
}
