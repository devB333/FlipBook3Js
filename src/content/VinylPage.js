// Records: the gallery on the left, liner notes for the chosen record on the
// right. Choosing a record on one page rewrites the other.

import { Container, Divider } from '../ui/Container.js';
import { Text } from '../ui/Text.js';
import { ScrollContainer } from '../ui/ScrollContainer.js';
import { VinylGallery } from '../ui/VinylGallery.js';
import { COLORS, FONTS } from '../ui/theme.js';
import { chapter, column, kicker, note, CONTENT_WIDTH, CONTENT_BOTTOM, MARGIN_X } from './common.js';

// Invented records, to be replaced with a real collection.
// art.style: 'rings' | 'sun' | 'stripes' | 'grid' | 'wave' | 'blocks'
const RECORDS = [
  {
    title: 'Low Tide Radio',
    artist: 'Placeholder Quartet',
    year: 1974,
    genre: 'Jazz',
    art: { style: 'sun', colors: ['#1f3a4d', '#f0c267', '#d9643a'] },
    notes: 'Say why this one matters to you. Where you found it, who played it for you first.',
    tracks: ['Harbour Lights', 'Slack Water', 'Signal Flags', 'A Letter Home', 'Low Tide Radio', 'Night Ferry'],
  },
  {
    title: 'Paper Moons',
    artist: 'The Example Band',
    year: 1968,
    genre: 'Folk',
    art: { style: 'rings', colors: ['#efe3c4', '#b5482a', '#2f2a25'] },
    notes: 'A few words about the record: the pressing, the sleeve, the song you always skip to.',
    tracks: ['Paper Moons', 'Kitchen Window', 'Two Left Shoes', 'The Long Way Round', 'Lantern Song'],
  },
  {
    title: 'Static & Honey',
    artist: 'Sample Artist',
    year: 1982,
    genre: 'Synth pop',
    art: { style: 'stripes', colors: ['#2a2140', '#ff7a59', '#ffd166'] },
    notes: 'Replace this with your own note.',
    tracks: ['Dial Tone', 'Static & Honey', 'Neon Orchard', 'Glass Elevator', 'Afterimage', 'Tape Hiss', 'Goodnight Operator'],
  },
  {
    title: 'Night Bus North',
    artist: 'Lorem & The Ipsums',
    year: 1991,
    genre: 'Indie',
    art: { style: 'grid', colors: ['#14302b', '#9fd3c7', '#f4f1de'] },
    notes: 'Replace this with your own note.',
    tracks: ['Last Stop', 'Night Bus North', 'Wet Pavement', 'Borrowed Coat', 'Sodium Light'],
  },
  {
    title: 'Slow Weather',
    artist: 'Someone You Like',
    year: 2003,
    genre: 'Ambient',
    art: { style: 'wave', colors: ['#e9e4d8', '#3d5a80', '#ee6c4d'] },
    notes: 'Replace this with your own note.',
    tracks: ['Front', 'Pressure', 'Slow Weather', 'Clearing'],
  },
  {
    title: 'Corner Shop Soul',
    artist: 'Another Favourite',
    year: 1977,
    genre: 'Soul',
    art: { style: 'blocks', colors: ['#f2b441', '#6b2d1a', '#1d4e5f'] },
    notes: 'Replace this with your own note.',
    tracks: ['Open Late', 'Corner Shop Soul', 'Small Change', 'Ring the Bell', 'Sunday Papers', 'Closing Time'],
  },
];

export function buildVinyl(leftRoot, rightRoot) {
  // ---- right page: liner notes ----
  const col = column(rightRoot, { gap: 14 });
  col.add(kicker('Liner notes'));
  const titleText = col.add(new Text({ text: '', size: 58, family: FONTS.display, lineHeight: 1.15 }));
  const metaText = col.add(note('', { size: 27 }));
  col.add(new Divider());
  const notesText = col.add(new Text({ text: '', size: 28, lineHeight: 1.5 }));
  col.add(new Divider({ height: 26, color: 'rgba(0, 0, 0, 0)' }));
  col.add(kicker('Track list', { size: 17 }));

  const scroll = rightRoot.add(
    new ScrollContainer({ x: MARGIN_X, y: 0, width: CONTENT_WIDTH, height: 100, gap: 0, padding: 4 }),
  );

  const show = (record) => {
    titleText.setText(record.title);
    metaText.setText(`${record.artist} · ${record.year} · ${record.genre}`);
    notesText.setText(record.notes);

    scroll.y = col.y + col.height + 8;
    scroll.height = CONTENT_BOTTOM - scroll.y;
    scroll.scrollbar.height = scroll.height;

    scroll.content.clear();
    record.tracks.forEach((track, i) => {
      const row = new Container({ layout: 'row', gap: 22, padding: 12 });
      row.add(new Text({ text: String(i + 1).padStart(2, '0'), size: 22, family: FONTS.sans, color: COLORS.accent, width: 44, lineHeight: 1.8 }));
      row.add(new Text({ text: track, size: 34, family: FONTS.display, lineHeight: 1.3 }));
      scroll.content.add(row);
      scroll.content.add(new Divider({ color: 'rgba(43, 34, 25, 0.13)', height: 6 }));
    });
    scroll.setScroll(0);
    rightRoot.markDirty();
  };

  // ---- left page: the gallery ----
  const left = chapter(leftRoot, 'Chapter Three', 'Records');
  left.add(note('Drag the shelf to browse. Press a sleeve, or the platter, to play.', { size: 24 }));
  left.add(new VinylGallery({ width: CONTENT_WIDTH, records: RECORDS, onSelect: show }));

  show(RECORDS[0]);
}
