// Projects: a featured piece on the left, a scrolling list of cards on the
// right. Each card opens and closes in place.

import { Container, Divider } from '../ui/Container.js';
import { Text } from '../ui/Text.js';
import { Image } from '../ui/Image.js';
import { Button } from '../ui/Button.js';
import { ScrollContainer } from '../ui/ScrollContainer.js';
import { COLORS, FONTS } from '../ui/theme.js';
import { chapter, column, kicker, heading, body, note, openLink, CONTENT_WIDTH, CONTENT_BOTTOM, MARGIN_X } from './common.js';

// Placeholders. `url` is optional.
const PROJECTS = [
  {
    name: 'Project One',
    year: '2026',
    summary: 'One line that says what it is and who it is for.',
    detail: 'A longer description: the problem, what you built, the part you are proudest of and what happened after it shipped.',
    tags: 'Three.js · WebGL',
    url: '',
  },
  {
    name: 'Project Two',
    year: '2025',
    summary: 'Another short description of a thing you made.',
    detail: 'Room for the story behind it. What was difficult, what you would do differently, what you learned.',
    tags: 'Design · Prototyping',
    url: '',
  },
  {
    name: 'Project Three',
    year: '2025',
    summary: 'A tool, a library, an experiment.',
    detail: 'Explain how it works in two or three sentences and say where somebody can try it.',
    tags: 'Node · Tooling',
    url: '',
  },
  {
    name: 'Project Four',
    year: '2024',
    summary: 'Something made with other people.',
    detail: 'Describe your part in it and name the people you worked with.',
    tags: 'Collaboration',
    url: '',
  },
  {
    name: 'Project Five',
    year: '2023',
    summary: 'An older piece you still like.',
    detail: 'Why it has stayed with you.',
    tags: 'Archive',
    url: '',
  },
];

export function buildProjectsLeft(root) {
  const col = chapter(root, 'Chapter Two', 'Projects');
  col.add(body('A selection of things made over the last few years. The list on the facing page scrolls, and every entry opens.'));
  col.add(new Image({ width: CONTENT_WIDTH, height: 380, painter: blueprint, border: COLORS.rule }));
  col.add(kicker('Featured', { size: 17 }));
  col.add(heading('This book'));
  col.add(
    body(
      'Each sheet is a mesh bent on the processor every frame. Each side is a canvas drawn with its own little ' +
        'interface toolkit and stretched over the paper as a texture.',
      { size: 26 },
    ),
  );
}

export function buildProjectsRight(root) {
  const col = column(root, { gap: 16 });
  col.add(kicker('Index'));
  col.add(heading('Selected work'));
  col.add(new Divider());

  const top = col.y + col.height + 10;
  const scroll = root.add(
    new ScrollContainer({ x: MARGIN_X, y: top, width: CONTENT_WIDTH, height: CONTENT_BOTTOM - top, gap: 22, padding: 8 }),
  );
  for (const project of PROJECTS) scroll.content.add(card(project));
}

function card(project) {
  const box = new Container({
    layout: 'column',
    gap: 10,
    padding: 26,
    radius: 14,
    border: COLORS.rule,
    background: 'rgba(255, 252, 244, 0.5)',
  });

  const head = new Container({ layout: 'row', gap: 16, align: 'end' });
  head.add(new Text({ text: project.name, size: 36, family: FONTS.display, lineHeight: 1.2 }));
  head.add(new Text({ text: project.year, size: 22, family: FONTS.sans, color: COLORS.inkFaint, lineHeight: 1.7 }));
  box.add(head);
  box.add(new Text({ text: project.summary, size: 26, color: COLORS.inkSoft, lineHeight: 1.45 }));

  const detail = new Container({ layout: 'column', gap: 10, visible: false });
  detail.add(new Text({ text: project.detail, size: 25, lineHeight: 1.5 }));
  detail.add(new Text({ text: project.tags, size: 20, family: FONTS.sans, color: COLORS.accent, letterSpacing: 1 }));
  box.add(detail);

  const actions = new Container({ layout: 'row', gap: 14 });
  const toggle = new Button({
    label: 'Read more',
    variant: 'outline',
    size: 21,
    height: 50,
    width: 170,
    onClick: () => {
      detail.visible = !detail.visible;
      toggle.setLabel(detail.visible ? 'Close' : 'Read more');
      box.relayout();
    },
  });
  actions.add(toggle);
  if (project.url) {
    actions.add(new Button({ label: 'Visit', size: 21, height: 50, width: 130, onClick: () => openLink(project.url) }));
  }
  box.add(actions);
  return box;
}

// A drawing of the book's own mesh.
function blueprint(ctx, w, h) {
  ctx.fillStyle = '#24394a';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const cx = w / 2;
  const base = h * 0.76;
  ctx.strokeStyle = '#e8dcc2';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 290, base);
  ctx.lineTo(cx + 290, base);
  ctx.stroke();

  // A page caught mid-turn, as a fan of bent rows.
  ctx.lineWidth = 1.6;
  for (let row = 0; row < 7; row++) {
    const lift = row * 9;
    ctx.strokeStyle = `rgba(232, 220, 194, ${0.35 + row * 0.09})`;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const s = i / 40;
      const angle = 0.5 + s * 1.5;
      const r = 150;
      const x = cx + row * 6 + r * (Math.sin(angle) - Math.sin(0.5)) * 1.25;
      const y = base - lift * 0.4 - r * (Math.cos(0.5) - Math.cos(angle)) * 1.25;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#e8dcc2';
  ctx.font = `600 15px ${FONTS.sans}`;
  ctx.fillText('FIG. 1 — A SHEET, MID-TURN', 26, 38);
}
