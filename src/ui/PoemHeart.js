// An anatomical heart set in the letters of a poem, beating on the page.
// The picture comes from the WebGPU pipeline in src/heart/; this element
// paces it, paints its frames and turns pointer, wheel and key input into
// rotation, panning and zoom.
//
//   drag                rotate          one finger          rotate
//   Shift-drag          move            two fingers         move
//   wheel               zoom            pinch               zoom
//   double-click        reset the view  double-tap          reset the view
//   Shift + arrows      rotate          + / -               zoom
//   0                   reset the view  Space               pause the beat

import { UIElement } from './UIElement.js';
import { COLORS, FONTS, fontString, paperPattern } from './theme.js';
import { HeartRenderer } from '../heart/HeartRenderer.js';
import { heartbeatAt, heartbeatPoseTime } from '../heart/heartbeat.js';

const BEATS_PER_MINUTE = 48;
// The whole picture is redrawn ten times a second, rotation included. The
// beat itself runs on elapsed time, so slow frames do not slow the pulse.
const RENDER_FPS = 10;
const MAX_STEP = 0.25; // seconds; a page out of view must not skip the beat ahead

const DEFAULT_ZOOM = 0.9;
const MIN_ZOOM = 0.55;
const MAX_ZOOM = 1.5;
const MAX_PITCH = 1.4;
const ROTATE = 0.006; // radians per canvas pixel dragged
const TAP_TRAVEL = 12; // canvas pixels a press may wander and still be a tap
const DOUBLE_TAP = 0.4; // seconds

// The dark page: not quite black, with the paper's grain laid over it so it
// still reads as a sheet. Raise PLATE_GRAIN for a rougher page, 0 for none.
const PLATE = '#11100e';
const PLATE_GRAIN = 1;
const INK = '#0c0906'; // on paper: darker than the book's body ink, so the lit letters read as black

export class PoemHeart extends UIElement {
  /**
   * @param poem  the text the heart is set in; it repeats to fill the shape
   * @param cell  height of one letter in canvas pixels
   * @param dark  true for light letters on a black plate instead of ink on paper
   */
  constructor(options = {}) {
    super(options);
    this.interactive = true;
    this.multiTouch = true;
    this.cursor = 'grab';
    this.dark = options.dark ?? false;

    this.view = { yaw: 0, pitch: 0, zoom: DEFAULT_ZOOM, panX: 0, panY: 0 };
    this.paused = false;
    this.elapsed = 0; // seconds of heartbeat
    this.lastUpdate = 0;
    this.lastFrame = 0;
    this.busy = false; // a frame is on its way through the GPU
    this.stale = true; // the view changed since the last frame
    this.status = 'loading'; // 'loading' | 'ready' | 'failed'
    this.hasFrame = false;

    this.pointers = new Map();
    this.gesture = null;
    this.travel = 0;
    this.lastTap = null;

    this.renderer = new HeartRenderer({
      width: this.width,
      height: this.height,
      cell: options.cell ?? 16,
      poem: options.poem ?? '',
      ink: rgb(options.ink ?? (this.dark ? '#ffffff' : INK)),
      dark: this.dark,
    });
    // Load now and draw a first frame, so the page is never found empty.
    this.renderer.init().then(
      () => {
        this.status = 'ready';
        this.renderFrame();
      },
      (error) => this.fail(error),
    );
  }

  setPoem(poem) {
    this.renderer.setPoem(poem);
    this.stale = true;
  }

  resetView() {
    Object.assign(this.view, { yaw: 0, pitch: 0, zoom: DEFAULT_ZOOM, panX: 0, panY: 0 });
    this.stale = true;
  }

  fail(error) {
    console.error(error);
    this.status = 'failed';
    this.markDirty();
  }

  // ---- frame ----

  // Only called while the page is in view, so the heart rests when it is not.
  update() {
    const now = performance.now();
    const step = this.lastUpdate ? Math.min((now - this.lastUpdate) / 1000, MAX_STEP) : 0;
    this.lastUpdate = now;
    if (!this.paused) this.elapsed += step;

    if (this.status !== 'ready' || this.busy) return;
    if (this.paused && !this.stale) return;
    if (now - this.lastFrame < 1000 / RENDER_FPS) return;
    this.lastFrame = now;
    this.renderFrame();
  }

  /** Send one frame through the GPU; the page redraws when it lands. */
  renderFrame() {
    this.busy = true;
    this.stale = false;
    const cycle = 60 / BEATS_PER_MINUTE;
    const beat = heartbeatAt(heartbeatPoseTime(this.elapsed, cycle) % cycle);
    this.renderer.render(this.view, beat).then(
      () => {
        this.busy = false;
        this.hasFrame = true;
        this.markDirty();
      },
      (error) => this.fail(error),
    );
  }

  draw(ctx) {
    const { width: w, height: h } = this;
    if (this.dark) {
      ctx.fillStyle = PLATE;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = paperPattern(ctx);
      for (let i = 0; i < PLATE_GRAIN; i++) ctx.fillRect(0, 0, w, h);
    }
    if (this.status === 'failed') {
      ctx.font = fontString({ size: 27, italic: true, family: FONTS.body });
      ctx.fillStyle = this.dark ? '#bbbbbb' : COLORS.inkSoft;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('This page needs WebGPU to draw its heart.', w / 2, h / 2 - 20);
      ctx.fillText('Try a current Chrome, Edge or Safari.', w / 2, h / 2 + 20);
      ctx.textAlign = 'left';
    } else if (this.hasFrame) {
      ctx.drawImage(this.renderer.frame, 0, 0, w, h);
    }
  }

  // ---- input ----

  zoomTo(zoom) {
    this.view.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
    this.stale = true;
  }

  rotateBy(yaw, pitch) {
    this.view.yaw += yaw;
    this.view.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.view.pitch + pitch));
    this.stale = true;
  }

  // The centre of the heart stays on the page, so it cannot be lost.
  panBy(dx, dy) {
    this.view.panX = Math.max(-1, Math.min(1, this.view.panX + (2 * dx) / this.width));
    this.view.panY = Math.max(-1, Math.min(1, this.view.panY - (2 * dy) / this.height));
    this.stale = true;
  }

  /** The fingers that are down, as one point and, for two, their spread. */
  snapshot() {
    const points = [...this.pointers.values()];
    if (points.length === 1) return { count: 1, x: points[0].x, y: points[0].y };
    if (points.length === 2) {
      return {
        count: 2,
        x: (points[0].x + points[1].x) / 2,
        y: (points[0].y + points[1].y) / 2,
        distance: Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y),
      };
    }
    return null;
  }

  onPointerDown(e) {
    if (this.pointers.size === 0) this.travel = 0;
    else this.travel = Infinity; // a second finger: not a tap
    this.pointers.set(e.pointerId, { x: e.x, y: e.y });
    this.gesture = this.snapshot();
    this.cursor = 'grabbing';
    return true;
  }

  onPointerMove(e) {
    if (!e.inside || !this.pointers.has(e.pointerId)) return;
    this.pointers.set(e.pointerId, { x: e.x, y: e.y });
    const before = this.gesture;
    const next = this.snapshot();
    if (before && next && before.count === next.count) {
      const dx = next.x - before.x;
      const dy = next.y - before.y;
      this.travel += Math.hypot(dx, dy);
      if (next.count === 2) {
        this.panBy(dx, dy);
        if (before.distance > 0) this.zoomTo((this.view.zoom * next.distance) / before.distance);
      } else if (e.shiftKey) {
        this.panBy(dx, dy);
      } else {
        this.rotateBy(dx * ROTATE, dy * ROTATE);
      }
    }
    this.gesture = next;
  }

  onPointerUp(e) {
    this.pointers.delete(e.pointerId);
    this.gesture = this.snapshot();
    if (this.pointers.size > 0) return;
    this.cursor = 'grab';

    // Two taps in the same place put the heart back where it started.
    if (this.travel > TAP_TRAVEL || !e.inside) {
      this.lastTap = null;
      return;
    }
    const now = performance.now() / 1000;
    const last = this.lastTap;
    if (last && now - last.time < DOUBLE_TAP && Math.hypot(e.x - last.x, e.y - last.y) < TAP_TRAVEL * 3) {
      this.resetView();
      this.lastTap = null;
    } else {
      this.lastTap = { time: now, x: e.x, y: e.y };
    }
  }

  onPointerCancel() {
    this.pointers.clear();
    this.gesture = null;
    this.lastTap = null;
    this.cursor = 'grab';
  }

  onWheel(e) {
    this.zoomTo(this.view.zoom * Math.exp(-e.deltaY * 0.001));
    return true;
  }

  // Plain arrows, Home and the like belong to the book; these do not clash.
  onKeyDown(e) {
    if (this.status !== 'ready') return false;
    if (e.shiftKey && e.key === 'ArrowLeft') this.rotateBy(-0.1, 0);
    else if (e.shiftKey && e.key === 'ArrowRight') this.rotateBy(0.1, 0);
    else if (e.shiftKey && e.key === 'ArrowUp') this.rotateBy(0, -0.1);
    else if (e.shiftKey && e.key === 'ArrowDown') this.rotateBy(0, 0.1);
    else if (e.key === '+' || e.key === '=') this.zoomTo(this.view.zoom + 0.05);
    else if (e.key === '-' || e.key === '_') this.zoomTo(this.view.zoom - 0.05);
    else if (e.key === '0') this.resetView();
    else if (e.key === ' ') this.paused = !this.paused;
    else return false;
    return true;
  }
}

/** '#rrggbb' to [r, g, b], each 0 to 1. */
function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
}
