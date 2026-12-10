// About: a portrait and introduction on the left, a scrolling list of
// particulars on the right.

import { Container, Divider } from '../ui/Container.js';
import { Text } from '../ui/Text.js';
import { Image } from '../ui/Image.js';
import { ScrollContainer } from '../ui/ScrollContainer.js';
import { COLORS, FONTS } from '../ui/theme.js';
import { chapter, column, kicker, heading, body, note, CONTENT_WIDTH, CONTENT_BOTTOM, MARGIN_X } from './common.js';

const TIMELINE = [
  ['Now', 'What you are doing at the moment', 'A sentence or two about your current role, the kind of problems you work on and what you enjoy about them.'],
  ['2023', 'A previous position', 'What you built there, who you built it with, and the one thing you would mention first if somebody asked.'],
  ['2021', 'Where you studied or started', 'How you got into this line of work in the first place.'],
  ['2019', 'An early project', 'Something small that taught you a lot, and that you still think about when you start something new.'],
  ['2017', 'A turning point', 'The moment the hobby became the plan. Who encouraged you, and what you made because of it.'],
  ['Earlier', 'The beginning', 'The first thing you remember making that other people used.'],
];

const TOOLS = ['JavaScript', 'Three.js', 'WebGL', 'Canvas', 'Node', 'Figma', 'Blender', 'Python'];

export function buildAboutLeft(root) {
  const col = chapter(root, 'Chapter One', 'About');
  col.add(new Image({ width: CONTENT_WIDTH, height: 400, painter: portrait, border: COLORS.rule }));
  col.add(note('Replace this drawing with a photograph.', { size: 21, align: 'center' }));
  col.add(
    body(
      'Hello. This paragraph is a placeholder for a short introduction: who you are, where you are based ' +
        'and what you spend your days making.',
    ),
  );
  col.add(
    body('A second paragraph has room for what you care about in your work, and what you are looking for next.'),
  );
}

export function buildAboutRight(root) {
  const col = column(root, { gap: 16 });
  col.add(kicker('In brief'));
  col.add(heading('The story so far'));
  col.add(new Divider());

  const top = col.y + col.height + 10;
  const scroll = root.add(
    new ScrollContainer({ x: MARGIN_X, y: top, width: CONTENT_WIDTH, height: CONTENT_BOTTOM - top, gap: 34, padding: 8 }),
  );

  for (const [when, what, detail] of TIMELINE) {
    const row = new Container({ layout: 'row', gap: 26 });
    row.add(new Text({ text: when, size: 25, weight: 600, family: FONTS.sans, color: COLORS.accent, width: 120, lineHeight: 1.7 }));
    const text = new Container({ layout: 'column', width: 620, gap: 6 });
    text.add(new Text({ text: what, size: 34, family: FONTS.display, lineHeight: 1.3 }));
    text.add(new Text({ text: detail, size: 27, color: COLORS.inkSoft, lineHeight: 1.5 }));
    row.add(text);
    scroll.content.add(row);
  }

  scroll.content.add(new Divider({ ornament: true }));
  scroll.content.add(kicker('Tools of the trade', { size: 17 }));
  const tags = new Container({ layout: 'column', gap: 14 });
  for (let i = 0; i < TOOLS.length; i += 4) {
    const line = new Container({ layout: 'row', gap: 14 });
    for (const tool of TOOLS.slice(i, i + 4)) line.add(tag(tool));
    tags.add(line);
  }
  scroll.content.add(tags);
  scroll.content.add(note('Scroll with the wheel, drag the text, or use the bar on the right.', { size: 21 }));
}

function tag(text) {
  const label = new Text({ text, size: 22, family: FONTS.sans, color: COLORS.accentDark, lineHeight: 1.2 });
  const box = new Container({
    width: label.width + 40,
    height: 50,
    radius: 25,
    border: COLORS.accent,
    background: 'rgba(155, 58, 34, 0.06)',
  });
  label.x = 20;
  label.y = (50 - label.height) / 2;
  box.add(label);
  return box;
}

// Stand-in portrait: a figure against a window.
function portrait(ctx, w, h) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#c9a56a');
  sky.addColorStop(1, '#8d4a2b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(255, 236, 200, 0.5)';
  ctx.beginPath();
  ctx.arc(w * 0.72, h * 0.3, 70, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(70, 30, 18, 0.55)';
  for (let i = 0; i < 9; i++) {
    const bw = 60 + ((i * 37) % 50);
    const bh = 90 + ((i * 53) % 120);
    ctx.fillRect(i * (w / 8) - 20, h - bh, bw, bh);
  }

  ctx.fillStyle = '#2b1a12';
  ctx.beginPath();
  ctx.arc(w * 0.36, h * 0.44, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w * 0.36 - 150, h);
  ctx.quadraticCurveTo(w * 0.36 - 130, h * 0.62, w * 0.36, h * 0.6);
  ctx.quadraticCurveTo(w * 0.36 + 130, h * 0.62, w * 0.36 + 150, h);
  ctx.closePath();
  ctx.fill();
}
