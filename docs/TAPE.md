# Adding a strip of tape to the front cover

This adds a piece of masking tape, torn at both ends, stuck across the front of the book. It is built in code, with no Blender and no image file.

All the changes are in `src/book/Book.js`. There are two: a new function that makes the tape's shape, and a few lines that place it on the cover.

The code below has been tried in the running book: the tape appears on the closed cover, swings with it when the book opens, and clicking it opens the book.

## Step 1: add the shape function

Paste this at the bottom of `src/book/Book.js`, next to the other helper functions such as `edgeTexture()` and `leatherTexture()`.

```js
// A strip of masking tape: straight along its length, torn at both ends.
function tapeGeometry(length = 1.3, width = 0.36, teeth = 14) {
  const halfL = length / 2;
  const halfW = width / 2;

  // How far the torn edge wanders, at position k (0 to 1) across the tape.
  const tear = (k, seed) =>
    0.045 * Math.sin(k * 23 + seed) +
    0.03 * Math.sin(k * 57 + seed * 2) +
    (Math.random() - 0.5) * 0.03;

  const shape = new THREE.Shape();
  shape.moveTo(-halfL, -halfW);
  shape.lineTo(halfL, -halfW); // bottom edge, straight

  for (let i = 1; i < teeth; i++) { // right end, torn, going up
    const k = i / teeth;
    shape.lineTo(halfL + tear(k, 1), -halfW + k * width);
  }

  shape.lineTo(halfL, halfW);
  shape.lineTo(-halfL, halfW); // top edge, straight

  for (let i = 1; i < teeth; i++) { // left end, torn, going down
    const k = i / teeth;
    shape.lineTo(-halfL + tear(k, 4), halfW - k * width);
  }

  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}
```

## Step 2: put it on the cover

In `buildBinding()`, find the end of the `for (const side of [-1, 1]) { ... }` loop. Paste this straight after the loop's closing brace, before the comment that begins "The spine swings half as far".

```js
    // A strip of tape across the front cover.
    const tapeMaterial = new THREE.MeshLambertMaterial({ color: 0xd9c98f, side: THREE.DoubleSide });
    const tape = solid(new THREE.Mesh(tapeGeometry(), tapeMaterial));
    tape.position.set(
      -boardWidth / 2, // middle of the cover, left to right
      1.2, // toward the top
      boardZ - hingeZ - COVER_THICKNESS / 2 - 0.002, // just outside the cover's outer face
    );
    tape.rotation.z = 0.3; // a slight tilt
    this.frontHalf.add(tape);
    this.occluderMaterials.push(tapeMaterial);
```

Save, and the tape should appear on the closed book.

## How the shape is made

A `Shape` is an outline traced point by point. Three.js fills in whatever the outline encloses.

The outline goes round the tape once:

1. along the bottom edge, straight
2. up the right end, jagged
3. back along the top edge, straight
4. down the left end, jagged
5. closed, back to the start

### `halfL` and `halfW`

These are half the length and half the width. They give the coordinates of the four corners when the tape is centred on the point (0, 0):

```
(-halfL,  halfW) ─────────────── ( halfL,  halfW)
        │                               │
        │            (0, 0)             │
        │                               │
(-halfL, -halfW) ─────────────── ( halfL, -halfW)
```

The tape is centred because a mesh is positioned and rotated around its own (0, 0). Centred, `tape.position` places the middle of the tape and `tape.rotation.z` tilts it about its middle. Drawn from a corner instead, the tilt would swing the whole strip around that corner.

### `k`

`k` is how far across the torn end the current point is, as a fraction from 0 to 1.

The loop takes `teeth` steps across the end. `i` counts them, and `k = i / teeth` turns the count into a fraction, so `k = 0.5` is halfway across. It does two jobs:

- `-halfW + k * width` is where the point sits across the tape: the bottom edge at 0, the top edge at 1.
- `tear(k, seed)` is how far that point is pushed in or out.

### `tear`

One sine on its own gives evenly spaced scallops, which looks wavy rather than torn. `tear` adds two sines of different frequency and a little randomness, which looks ripped.

The `seed` is different for the two ends (1 and 4) so they do not mirror each other.

## How the placement works

- **It is added to `this.frontHalf`, not to the scene.** The front half is the group that swings on the spine. Anything inside it moves with the cover.
- **Positions are for the open pose.** With the book lying open, the front cover is on the left with its outside facing down. That is why x is negative and the small offset is subtracted from z. When the book shuts, the group flips over and the tape ends up on top.
- **The `0.002` offset** keeps the tape just clear of the leather. At exactly the same height the two would flicker.
- **`DoubleSide`** is needed because a shape is a flat sheet with one front face, and the outside of the cover faces the other way in the open pose.
- **`solid(...)`** makes it cast and receive shadows and lets it hide pages behind it. `occluderMaterials.push(...)` is the second half of that.
- **Clicking works without extra code.** Anything in the front half counts as the cover.

## Adjusting it

| To change | Edit |
|---|---|
| Length and width | The first two arguments: `tapeGeometry(1.6, 0.4)` |
| How many teeth in each tear | The third argument: `tapeGeometry(1.3, 0.36, 20)` |
| How deep the tears go | The `0.045` and `0.03` in `tear` |
| Colour | `color: 0xd9c98f` |
| Up and down on the cover | The middle number in `tape.position.set` (the cover runs from about -2.1 to 2.1) |
| Left and right on the cover | The first number (the cover runs from 0 to about -3.2; on the closed book, more negative is further right) |
| Tilt | `tape.rotation.z`, in radians. On the closed book a positive value leans it down to the right |

For a second strip, repeat the lines in step 2 with a new variable name and a different position and tilt. They can share `tapeMaterial`, in which case push it to `occluderMaterials` only once.

## Things to watch

- **The tears can vanish.** The cover is drawn in chunky pixels about 0.02 units across. If the ends look straight, make the `0.045` in `tear` bigger.
- **The tear is different on every page load**, because of `Math.random()`. Delete that term from `tear` to get the same shape every time.
- **Do not let it hang over the spine edge.** That edge is at x = 0, where the cover hinges, and tape crossing it would swing through the back cover.
- **If nothing appears**, check that `THREE.DoubleSide` is set and that the z value still subtracts the offset. A tape on the inside of the board is hidden by the paper block.

## If you want a shape code cannot easily draw

A curled end or a wax seal is easier to model in Blender. Export it as `.glb`, put it in `src/assets/models/`, and load it with `GLTFLoader` from `three/addons/loaders/GLTFLoader.js`. Add the loaded object to `this.frontHalf` in the same way.

Three differences from the version above: the model appears a moment after the book does, it needs `rotation.x = Math.PI / 2` because exported models are Y-up and this book is Z-up, and the shadow and page-hiding setup has to be applied to each mesh inside it by hand. That route has not been tried in this project.
