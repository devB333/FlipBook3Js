// A plate with nothing on it but the heart: the anatomy set in the letters
// of the poem, beating. It can be turned, moved and zoomed; see PoemHeart.js.

import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../book/config.js';
import { PoemHeart } from '../ui/PoemHeart.js';

const POEM = `Under the ribs they carve it out and hold it high up, still beating with steam.
  Its chambers panic, the atrium fluttering against their soot palms. By the tons they tamp it
  into carts, hoist it to the breaker, and then feed the mass to the crushers. Next, dry sorting
  and sifting. The mill boys tuck their bodies tight to the conveyor and nimble through the mess,
  picking with their little fingers at bits of brittle flesh and slate. From the ventricles, they
  find chestnuts, barley culm and buckwheat. Every boy is paid a dollar for the day. Then what’s
  left is carted along to the loading bay, where rail cars fill with fossil fires from the sun.`;

// `dark` makes the whole page a black plate with white letters, as in the
// original poem heart. Without it the heart prints in ink on the paper.
export function buildHeart(root) {
  root.add(new PoemHeart({ width: CANVAS_WIDTH, height: CANVAS_HEIGHT, poem: POEM, dark: true }));
}
