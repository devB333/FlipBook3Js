# How the book works

The book is a pile of separate 3D objects, stacked by height and attached along the spine. Three.js provides the objects and draws them. Our own code decides where each one sits, how it moves, and what is printed on it.

This page explains the stack, how a frame is drawn, and how the book reacts when the mouse hovers over it. For adding content and pages, see [CONTENT.md](CONTENT.md).

## Coordinates

Everything is measured from the spine.

| Axis | Direction |
|---|---|
| X | Left and right. The spine is at x = 0, pages on the right are positive |
| Y | Along the spine, toward the top of the page |
| Z | Up off the floor, toward the reader |

A page is 3 units wide and 4 tall. These sizes are in `src/book/config.js`.

## The stack

`buildBinding()` in `src/book/Book.js` creates the fixed parts, and the `Book` constructor adds the sheets. From the floor up:

| Layer | What it is |
|---|---|
| Back cover | A leather box lying on the floor |
| Right paper block | A cream box that fakes the bulk of the pages |
| Right endpaper | A flat plane just above the block |
| The sheets | One thin bendable plane each, 0.004 units apart, sheet 0 on top |
| Front half | The front cover, its own paper block and its endpaper, grouped together |

The back cover and the right paper block never move.

Each sheet's height is recalculated every frame in `layout()` in `Book.js`. A sheet lying on the right sits at one height, on the left at another, and a sheet in mid-turn blends between the two. This is what keeps the pile in the right order on both sides.

`layout()` also hides any flat sheet that has another flat sheet on top of it. Only the top sheet on each side, and any sheet in motion, is drawn.

## Two ways of attaching to the spine

The cover and the sheets are both anchored to the spine, but by different means.

**The front half is a hinge.** The front cover, its paper block and its endpaper are children of one three.js group whose origin sits on the spine. Rotating the group swings everything in it around that line, like a door. Shut, the group is rotated 180 degrees and lies on top of the sheets with the title facing up. Open, it is at 0 degrees and lies flat on the left. `setOpen()` in `Book.js` sets the angle.

**A sheet is bent, not rotated.** Paper curls, so a sheet cannot move as one rigid piece. Each sheet is a grid of points (48 by 32 squares). Every frame that it moves, the math in `src/book/PageDeformation.js` computes a new position for every point. Points on the spine edge are at distance zero from the spine, and the math always leaves those where they are, so the sheet stays attached while the rest of it curls and turns.

The bend wraps the flat sheet onto a cone that touches the page along the spine. Wrapping onto a cone keeps every distance on the paper the same, so the content does not stretch. One number, `t`, drives the whole turn: 0 is flat on the right, 1 is flat on the left.

## What is printed on a sheet

Each sheet has two sides, and each side has its own 2D canvas (`src/book/PageSurface.js`). Text, pictures, buttons and scrolling lists are drawn on that canvas with the small toolkit in `src/ui/`. The canvas is then used as a texture on the sheet, so it bends with the paper.

Bending and drawing are independent. Turning a page does not redraw its canvas, and an animation on the canvas does not touch the sheet's shape.

## How a frame is drawn

About 60 times a second, `frame()` in `src/core/Application.js` runs four steps:

1. **Update state.** `BookController.update()` advances every animation: the cover angle, page turns, hover lifts.
2. **Update the book.** `Book.update()` rebuilds the shape of each visible sheet that moved, and redraws the canvas of each side whose content changed.
3. **Animate the room.** `Scene.update()` flickers the candle and turns the crystal.
4. **Draw.** `RetroPipeline.render()` renders the picture in three passes.

The three passes in `src/core/RetroPipeline.js`:

| Pass | What it draws | Resolution |
|---|---|---|
| World | Floor, props, covers, paper blocks, spine | About 270 lines, scaled up with square pixels |
| Paper | Sheets and endpapers | Full resolution, so text stays readable |
| Final | Both layers combined, reduced to 15-bit colour with a 4 by 4 ordered dither | Full resolution |

In the paper pass the covers and paper blocks are drawn too, but invisibly: they write depth and no colour. That is what lets the closing cover hide the pages behind it even though the two are drawn in different passes.

## How hovering lifts the cover

1. **The mouse moves.** `onPointerMove()` in `src/core/InputManager.js` receives the cursor position.
2. **A ray is cast.** `overCover()` asks three.js for a line from the camera through that pixel, and checks whether it passes through any object in the front half. This is called raycasting.
3. **The controller is told.** If the book is shut and the ray hit the cover, `setCoverPeek(true)` sets a target meaning "the cover should be lifted". The cursor becomes a pointer.
4. **The lift eases in.** Every frame, `updateCover()` in `src/book/BookController.js` moves a number called `coverPeek` a fraction of the way toward its target, so it glides instead of jumping.
5. **The number becomes an angle.** `coverPeek` is scaled by `COVER_PEEK` to give how open the book is, from 0 (shut) to 1 (flat). `setOpen()` turns that into a rotation of the front half, about 6 degrees at full lift.

When the mouse leaves, the target returns to 0 and the cover eases back down the same way.

Before the book is first opened, the cover also pulses on its own as a hint. That is the same `coverPeek` number driven by a sine wave.

On the first spread of the open book, hovering the inside of the front cover lifts it slightly by the same steps, to show that a click there shuts the book.

## How hovering lifts a page corner

This works the same way, with the ray tested against the sheets.

1. `pick()` in `InputManager.js` casts the ray at the visible sheets.
2. The hit reports where on the page it landed. If that is within the outer tenth of the page, the pointer is over the grab strip.
3. `setPeek()` in `BookController.js` sets a lift target for that sheet.
4. Every frame, `updateResting()` eases the sheet's `t` up to `PEEK_T`, biased toward whichever corner the pointer is nearest.
5. Because `t` changed, the sheet's shape is rebuilt on the next `Book.update()`.

The same ray is how clicks reach buttons on a page. The hit gives a position on the bent surface, which is converted back to a pixel on the flat canvas, and the UI toolkit finds what is drawn there.

## Numbers you can tune

| To change | Edit | In |
|---|---|---|
| How far the cover lifts on hover | `COVER_PEEK` | `src/book/BookController.js` |
| How far a page corner lifts on hover | `PEEK_T` | `src/book/BookController.js` |
| How fast the cover swings | `COVER_SPRING` | `src/book/BookController.js` |
| How fast a released page settles | `SPRING` | `src/book/BookController.js` |
| How much a page bows mid-turn | `MAX_BEND` | `src/book/PageDeformation.js` |
| Width of the grab strip | `GRAB_ZONE` | `src/book/config.js` |
| Gap between stacked sheets | `SHEET_GAP` | `src/book/config.js` |
| Chunkiness, colour depth, dither strength | `LINES`, `COLOR_LEVELS`, `DITHER` | `src/core/RetroPipeline.js` |
