// Contact, the colophon and the last page.

import { Container, Divider } from '../ui/Container.js';
import { Text } from '../ui/Text.js';
import { Button } from '../ui/Button.js';
import { COLORS, FONTS } from '../ui/theme.js';
import { SITE } from './site.js';
import { chapter, column, kicker, heading, body, note, openLink, CONTENT_WIDTH } from './common.js';

export function buildContact(root) {
  const col = chapter(root, 'Chapter Four', 'Contact');
  col.add(body('The best way to reach me is by email. I read everything and answer most of it.'));

  col.add(new Text({ text: SITE.email, size: 44, family: FONTS.display, color: COLORS.accentDark, lineHeight: 1.5 }));

  const actions = col.add(new Container({ layout: 'row', gap: 16 }));
  actions.add(new Button({ label: 'Write to me', onClick: () => (window.location.href = `mailto:${SITE.email}`) }));
  let revert = 0;
  const copy = actions.add(
    new Button({
      label: 'Copy address',
      variant: 'outline',
      width: 250,
      onClick: async () => {
        try {
          await navigator.clipboard.writeText(SITE.email);
          copy.setLabel('Copied');
        } catch {
          copy.setLabel('Copy failed');
        }
        clearTimeout(revert);
        revert = setTimeout(() => copy.setLabel('Copy address'), 1800);
      },
    }),
  );

  col.add(new Divider());
  col.add(kicker('Elsewhere', { size: 17 }));
  for (const link of SITE.links) {
    col.add(
      new Button({
        variant: 'row',
        label: link.label,
        detail: link.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''),
        size: 34,
        height: 66,
        onClick: () => openLink(link.url),
      }),
    );
  }
}

export function buildColophon(root, nav) {
  const col = column(root, { gap: 20 });
  col.add(kicker('Colophon'));
  col.add(heading('How this book was made', { size: 54 }));
  col.add(new Divider({ ornament: true }));
  col.add(
    body(
      'The pages are rendered with Three.js. Each sheet is a subdivided plane wrapped onto a cone that touches the ' +
        'spine, which is what lets a corner lead without the paper stretching.',
      { size: 27 },
    ),
  );
  col.add(
    body(
      'Nothing on the paper is HTML. Text, pictures, buttons, scrolling lists and the record player are drawn on a ' +
        'canvas for each side of each sheet, and the pointer is traced through the bent surface back to the flat page.',
      { size: 27 },
    ),
  );
  col.add(note('Set in Georgia and Palatino. Printed on no paper at all.'));
  const actions = col.add(new Container({ layout: 'row', gap: 16 }));
  actions.add(new Button({ label: 'Back to the beginning', onClick: () => nav.goToSpread(0) }));
}

export function buildEnd(root, nav) {
  const col = column(root, { y: 520, gap: 26, align: 'center' });
  col.add(new Divider({ ornament: true, width: 260 }));
  col.add(new Text({ text: 'Fin.', size: 96, italic: true, family: FONTS.display, align: 'center', width: CONTENT_WIDTH }));
  col.add(new Divider({ ornament: true, width: 260 }));
  col.add(note('Thank you for reading.', { align: 'center', width: CONTENT_WIDTH, size: 27 }));
  col.add(new Button({ label: 'Close the book', variant: 'outline', onClick: () => nav.closeBook() }));
}
