# Adding content and pages

Everything printed in the book is defined in `src/content/`. Nothing on the paper is HTML: each side of each sheet is a canvas, and you fill it by adding UI elements to that side's `root`.

Run `npm run dev` while you edit. The page reloads when you save.

For how the book itself is built and drawn, see [HOW-IT-WORKS.md](HOW-IT-WORKS.md).

## How pages map to sheets

A page is one side of a physical sheet, so pages always come in pairs.

Sheet `k` shows:

- its **front** as the right-hand page of spread `k`
- its **back** as the left-hand page of spread `k + 1`

Spread 0 is what you see when the book first opens: the endpaper on the left and the front of sheet 0 on the right. The spread number is also the number of sheets that have been turned.

The mapping lives in `src/content/index.js`:

```js
buildHome(s0.front.root, nav);        // spread 0, right
buildAboutLeft(s0.back.root);         // spread 1, left
buildAboutRight(s1.front.root);       // spread 1, right
buildProjectsLeft(s1.back.root);      // spread 2, left
buildProjectsRight(s2.front.root);    // spread 2, right
buildVinyl(s2.back.root, s3.front.root); // spread 3, both pages
buildContact(s3.back.root);           // spread 4, left
buildColophon(s4.front.root, nav);    // spread 4, right
buildEnd(s4.back.root);               // spread 5, left
```

## Editing what is already there

| To change | Edit |
|---|---|
| Name, tagline, email, links | `src/content/site.js` |
| Title and subtitle stamped on the front cover | `COVER` in `src/content/index.js` (defaults to your name and volume from `site.js`) |
| Timeline and tools on the About page | `TIMELINE` and `TOOLS` in `AboutPage.js` |
| Project cards | `PROJECTS` in `ProjectsPage.js` |
| Records and track lists | `RECORDS` in `VinylPage.js` |
| Contents list on the title page | the list in `buildHome` in `HomePage.js` |

All the values that ship with the project are placeholders.

A project gets a "Visit" button when its `url` is not empty.

A record looks like this. `style` picks the sleeve drawing and `colors` are background, main and extra:

```js
{
  title: 'Low Tide Radio',
  artist: 'Placeholder Quartet',
  year: 1974,
  genre: 'Jazz',
  art: { style: 'sun', colors: ['#1f3a4d', '#f0c267', '#d9643a'] },
  notes: 'Shown on the liner notes page.',
  tracks: ['Harbour Lights', 'Slack Water'],
}
```

Sleeve styles: `rings`, `sun`, `stripes`, `grid`, `wave`, `blocks`.

## Building a page

A builder is a function that receives a `root` and adds elements to it. The root is 1080 by 1440 canvas pixels, with the origin at the top left.

The helpers in `common.js` give you a column inside the page margins. A column stacks whatever you add to it and wraps text to its width.

```js
// src/content/WritingPage.js
import { Image } from '../ui/Image.js';
import { Button } from '../ui/Button.js';
import { chapter, column, heading, body, openLink, CONTENT_WIDTH } from './common.js';
import cover from '../assets/images/essay.jpg';

export function buildWritingLeft(root) {
  const col = chapter(root, 'Chapter Five', 'Writing'); // kicker, big title, rule
  col.add(new Image({ src: cover, width: CONTENT_WIDTH, height: 380 }));
  col.add(body('A paragraph of text. It wraps on its own.'));
  col.add(new Button({ label: 'Read it', onClick: () => openLink('https://example.com') }));
}

export function buildWritingRight(root) {
  const col = column(root);
  col.add(heading('More writing'));
  col.add(body('Second page of the spread.'));
}
```

Image files go in `src/assets/images/`. Import them as above so Vite includes them in the build.

### Layout helpers (`common.js`)

| Helper | Gives you |
|---|---|
| `column(root, options)` | A stacking column inside the margins |
| `chapter(root, kicker, title)` | A column that already has a kicker, a large title and a rule |
| `kicker(text)` | Small spaced capitals in the accent colour |
| `title(text)` | Chapter-size title |
| `heading(text)` | Section heading |
| `body(text)` | Body paragraph |
| `note(text)` | Small italic aside |
| `openLink(url)` | Opens a URL in a new tab |

Useful constants: `MARGIN_X` (112), `MARGIN_TOP` (118), `CONTENT_WIDTH` (856), `CONTENT_BOTTOM` (1314).

Every text helper takes a second argument that overrides its defaults, for example `body('...', { size: 26, align: 'center' })`.

### Elements (`src/ui/`)

| Element | Main options |
|---|---|
| `Text` | `text`, `size`, `weight`, `italic`, `family`, `color`, `align`, `lineHeight`, `letterSpacing` |
| `Image` | `src` or `painter`, `width`, `height`, `fit` (`cover` or `contain`), `radius`, `border` |
| `Button` | `label`, `onClick`, `variant` (`solid`, `outline`, `row`), `size`, `width`, `height`, `detail` |
| `Container` | `layout` (`column` or `row`), `gap`, `padding`, `align`, `background`, `border`, `radius` |
| `Divider` | `ornament`, `color`, `height` |
| `ScrollContainer` | `x`, `y`, `width`, `height`, `gap`, `padding` |
| `VinylGallery` | `records`, `onSelect`, `width` |
| `PoemHeart` | `poem`, `width`, `height`, `cell`, `dark` |

Notes on each:

- **Text** wraps when it has a width, either one you give it or one a column gives it. In a row it stays on one line.
- **Image** needs a `width` and a `height`. A `painter` is a function `(ctx, width, height)` that draws with the Canvas API instead of loading a file.
- **Button** sizes itself to its label unless you pass a `width`. The `row` variant is the contents-list style: label on the left, `detail` on the right, dotted line between.
- **Container** with `layout: 'row'` places children side by side. Give those children explicit widths if they should wrap.
- **ScrollContainer** needs an explicit position and size. Add children to its `.content`, not to the container itself. It only scrolls when the content is taller than its height.
- **PoemHeart** is the beating anatomical heart set in the letters of a poem. It needs a `width` and a `height`; `buildHeart` in `HeartPage.js` gives it the whole page. `cell` is the height of one letter in canvas pixels (16). `dark: true` makes it white letters on a black plate, as the heart page uses; without it the heart prints in ink on the paper. See the next section.
- All elements also take `x`, `y` and `visible`. Position only matters outside a layout; a column or row sets it for you.

Colours and fonts are in `src/ui/theme.js` (`COLORS`, `FONTS`).

### The heart page

`buildHeart(root)` in `HeartPage.js` fills a page with one `PoemHeart`. The poem is the `POEM` constant in that file; it repeats to fill the shape and reflows as the heart beats and turns.

The page is black with white letters. Two lines make it so: `dark: true` in `buildHeart`, and `s1.setUnlit('front')` in `index.js`, which stops the room's light from falling on that side so the black stays black. Remove both to print the heart in ink on ordinary paper, and move the `setUnlit` line along with the page if you move it.

The picture is drawn by a WebGPU pipeline in `src/heart/`, ten times a second, and only while its page is in view. In a browser without WebGPU the page prints a short note instead.

| To | Do this |
|---|---|
| Rotate | Drag, or Shift + arrow keys |
| Move | Shift-drag, or drag with two fingers |
| Zoom | Scroll, pinch, or `+` and `-` |
| Reset the view | Double-click or double-tap, or `0` |
| Pause the beat | Space |

The outer tenth of the page still turns the sheet, and the plain arrow keys still turn pages.

The tempo and frame rate are at the top of `src/ui/PoemHeart.js`, the shape of a beat is in `src/heart/heartbeat.js`, and the starting size is `DEFAULT_ZOOM`.

The model is BodyParts3D, © The Database Center for Life Science, CC BY 4.0. The licence asks for that credit wherever the heart is shown; the details are in `src/assets/models/ATTRIBUTION.md`.

### Changing things after the page is built

Elements keep their own state and redraw the page when it changes.

```js
text.setText('New words');
button.setLabel('Close');

panel.visible = !panel.visible; // show or hide
parent.relayout();              // then restack the container it is in
```

For anything else you change by hand, call `element.markDirty()` to redraw the page. The expanding cards in `ProjectsPage.js` are a worked example.

A button can turn pages or work the cover. Builders that need it take `nav` as a second argument:

```js
new Button({ label: 'Back to the start', onClick: () => nav.goToSpread(0) });
new Button({ label: 'Close the book', onClick: () => nav.closeBook() });
```

`nav.closeBook()` leafs back to the first page and then shuts the cover. `nav.openBook()` opens it.

## Opening and closing

The book starts shut. The reader opens it by clicking the cover, or with Enter, Space or the right arrow.

It shuts again when the reader:

- clicks the inside of the front cover (the left-hand side) while on the first spread
- presses the left arrow on the first spread, or Escape anywhere
- presses a button that calls `nav.closeBook()`, like the one on the last page

## Changing how the book looks on the outside

The cover, leather, spine and page edges are not image files. They are drawn by code in `src/book/Book.js`, and the `src/assets/` folders start out empty.

| What you see | Where it is drawn |
|---|---|
| Front cover art: gold border, corner studs, sunburst, title, subtitle | `coverTexture()` |
| Leather colour and grain on the boards | `leatherTexture()` |
| Spine colour | `spineLeather` in `buildBinding()` |
| Striped page edges | `edgeTexture()` |
| Inside covers: the patterned endpapers and the plate | `endpaperTexture()` |
| Thickness of the cover and the paper, and how far the cover overhangs | `COVER_THICKNESS`, `BLOCK_THICKNESS`, `COVER_OVERHANG` at the top of the file |

The words on the cover are the one part kept elsewhere. They come from `COVER` in `src/content/index.js`, which defaults to your name and volume from `site.js`:

```js
export const COVER = { title: 'My Title', subtitle: 'Volume Two' };
```

Common changes:

- **Leather colour.** The numbers `104`, `42`, `28` are the red, green and blue of the leather. They appear in both `leatherTexture()` and `coverTexture()`; change both so the front cover matches the rest.
- **Gold colour.** The numbers `214`, `170`, `78` in `coverTexture()`.
- **Cover design.** The border, studs and sunburst are plain canvas drawing calls near the top of `coverTexture()`. Edit or delete them there. Whatever is drawn in white on that layer comes out gold.
- **Spine colour.** The hex value given to `spineLeather`, `0x47190f`.

### Using your own image for the cover

Put the image in `src/assets/textures/`. Import it at the top of `Book.js`, then in `buildBinding()` replace the line that creates `coverArt`:

```js
import coverImage from '../assets/textures/cover.png';

// was: const coverArt = new THREE.MeshLambertMaterial({ map: coverTexture(cover) });
const map = new THREE.TextureLoader().load(coverImage);
map.colorSpace = THREE.SRGBColorSpace;
map.magFilter = THREE.NearestFilter;
map.minFilter = THREE.NearestFilter;
map.generateMipmaps = false;
const coverArt = new THREE.MeshLambertMaterial({ map });
```

The image should be upright and about 3 wide by 4 tall (the built-in one is 152 by 208 pixels). The cover is drawn in the low-resolution layer, so fine detail comes out pixelated; bold shapes and large lettering work best.

## Adding a sheet

Adding pages means adding a sheet, which gives you two new sides. This example adds the Writing spread before the last page.

In `src/content/index.js`:

```js
import { buildWritingLeft, buildWritingRight } from './WritingPage.js';

export const SHEET_COUNT = 6;                  // was 5

const [s0, s1, s2, s3, s4, s5] = book.pages;   // add s5

// ...existing lines up to the colophon stay the same...
buildColophon(s4.front.root, nav);
buildWritingLeft(s4.back.root);                // was buildEnd
buildWritingRight(s5.front.root);
buildEnd(s5.back.root);

s5.back.pageNumber = null;                     // was s4.back
```

Then add a line to the contents list in `HomePage.js`. The third value is the spread to open:

```js
['Writing', 'page 10', 5],
```

To remove a sheet, do the reverse: lower `SHEET_COUNT`, drop the variable, and delete or reassign its two builder calls.

## Things to watch

- **Inserting a sheet in the middle moves every later spread along by one.** The spread numbers and "page N" labels in `HomePage.js` are written by hand, so update them. The number printed at the foot of each page updates on its own.
- **Nothing warns you when a page overflows.** Content that runs past `CONTENT_BOTTOM` is drawn over the page number. Use a `ScrollContainer` for long lists.
- **The outer tenth of each page grabs the sheet.** Buttons and scrollbars still work there. A scroll area or the record shelf placed in that strip turns the page instead.
- **Set `pageNumber` to `null`** on any side that should not show a number, as the title page and last page do.
- **Each sheet uses two 1080 by 1440 textures.** A dozen sheets is fine. A hundred would need a different approach.
