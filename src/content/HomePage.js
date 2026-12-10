// Title page with the table of contents.

import { Container, Divider } from '../ui/Container.js';
import { Text } from '../ui/Text.js';
import { Image } from '../ui/Image.js';
import { Button } from '../ui/Button.js';
import { COLORS, FONTS } from '../ui/theme.js';
import { SITE } from './site.js';
import { column, kicker, note, body, CONTENT_WIDTH } from './common.js';

export function buildHome(root, nav) {
  const col = column(root, { y: 150, gap: 30, align: 'center' });

  col.add(kicker(SITE.volume, { align: 'center', width: CONTENT_WIDTH }));
  col.add(new Image({ width: 240, height: 240, painter: emblem }));
  col.add(new Text({ text: SITE.name, size: 104, family: FONTS.display, align: 'center', width: CONTENT_WIDTH, lineHeight: 1.1 }));
  col.add(note(SITE.tagline, { size: 30, align: 'center', width: CONTENT_WIDTH }));
  col.add(new Divider({ ornament: true, width: CONTENT_WIDTH }));
  col.add(
    body(
      'This is a book you can actually handle. Take a page by its outer edge, bend it, turn it, let it go. ' +
        'Everything printed on the paper is live.',
      { size: 27, align: 'center', width: CONTENT_WIDTH - 90 },
    ),
  );

  const contents = col.add(new Container({ layout: 'column', width: CONTENT_WIDTH - 150, gap: 6 }));
  contents.add(kicker('Contents', { size: 17 }));
  for (const [label, detail, spread] of [
    ['About', 'page 2', 1],
    ['Projects', 'page 4', 2],
    ['Records', 'page 6', 3],
    ['Contact', 'page 8', 4],
  ]) {
    contents.add(new Button({ variant: 'row', label, detail, size: 36, height: 68, onClick: () => nav.goToSpread(spread) }));
  }
}

// A small sunburst device for the title page.
function emblem(ctx, w, h) {
  const cx = w / 2;
  const cy = h / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(w / 210, h / 210);
  ctx.translate(-cx, -cy);
  ctx.strokeStyle = COLORS.accent;
  ctx.fillStyle = COLORS.accent;
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const inner = 56;
    const outer = i % 2 ? 84 : 98;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.fill();
  // An open book in the middle.
  ctx.strokeStyle = COLORS.paper;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 10);
  ctx.quadraticCurveTo(cx - 12, cy - 18, cx - 22, cy - 10);
  ctx.lineTo(cx - 22, cy + 12);
  ctx.quadraticCurveTo(cx - 12, cy + 4, cx, cy + 12);
  ctx.quadraticCurveTo(cx + 12, cy + 4, cx + 22, cy + 12);
  ctx.lineTo(cx + 22, cy - 10);
  ctx.quadraticCurveTo(cx + 12, cy - 18, cx, cy - 10);
  ctx.lineTo(cx, cy + 12);
  ctx.stroke();
  ctx.restore();
}
