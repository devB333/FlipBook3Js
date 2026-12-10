// Page furniture shared by the content files.

import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../book/config.js';
import { Container, Divider } from '../ui/Container.js';
import { Text } from '../ui/Text.js';
import { COLORS, FONTS } from '../ui/theme.js';

export const MARGIN_X = 112;
export const MARGIN_TOP = 118;
export const MARGIN_BOTTOM = 126;
export const CONTENT_WIDTH = CANVAS_WIDTH - MARGIN_X * 2;
export const CONTENT_BOTTOM = CANVAS_HEIGHT - MARGIN_BOTTOM;

/** A column inside the page margins. */
export function column(root, options = {}) {
  return root.add(
    new Container({ layout: 'column', x: MARGIN_X, y: MARGIN_TOP, width: CONTENT_WIDTH, gap: 22, ...options }),
  );
}

export function kicker(text, options = {}) {
  return new Text({
    text: text.toUpperCase(),
    size: 19,
    weight: 600,
    family: FONTS.sans,
    color: COLORS.accent,
    letterSpacing: 4,
    lineHeight: 1.3,
    ...options,
  });
}

export function title(text, options = {}) {
  return new Text({ text, size: 86, family: FONTS.display, lineHeight: 1.08, ...options });
}

export function heading(text, options = {}) {
  return new Text({ text, size: 40, family: FONTS.display, lineHeight: 1.2, ...options });
}

export function body(text, options = {}) {
  return new Text({ text, size: 31, lineHeight: 1.5, color: COLORS.ink, ...options });
}

export function note(text, options = {}) {
  return new Text({ text, size: 25, italic: true, color: COLORS.inkSoft, lineHeight: 1.45, ...options });
}

/** Chapter opening: kicker, big title, rule. Returns the column to fill. */
export function chapter(root, kickerText, titleText) {
  const col = column(root);
  col.add(kicker(kickerText));
  col.add(title(titleText));
  col.add(new Divider({ ornament: true }));
  return col;
}

export function openLink(url) {
  window.open(url, '_blank', 'noopener');
}
