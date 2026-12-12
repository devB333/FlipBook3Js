// Pointer, wheel and keyboard input. Casts a ray at the deformed sheets,
// converts the hit to canvas pixels through its UV coordinates, and decides
// who gets the gesture: a widget on the page, or the page itself.
//
// Priority on pointer down:
//   1. precise widgets (buttons, scrollbar thumbs), wherever they are
//   2. the grab strip along the free edge of a sheet: the sheet
//   3. any other interactive content (scroll areas, the record shelf)
//   4. plain paper: the sheet, once the pointer has moved a little
// A scroll area that is pulled sideways gives the gesture back to the sheet.
//
// The cover comes before all of that: a shut book opens when it is clicked,
// and on the first spread a click on the inside of the front cover shuts it.
//
// A widget that asks for multi-touch also gets the fingers that land after
// the first, for pinching. Keys go to the pages in view before the book.

import { Raycaster, Vector2 } from 'three';
import { PAGE_WIDTH as W, PAGE_HEIGHT as H, CANVAS_WIDTH, CANVAS_HEIGHT, GRAB_ZONE } from '../book/config.js';

const PENDING_TRAVEL = 8; // CSS pixels before bare paper becomes a page drag

/** What a widget may want to know about the DOM event behind a gesture. */
const details = (event) => ({ pointerId: event.pointerId, shiftKey: event.shiftKey });

export class InputManager {
  constructor({ domElement, camera, book, controller }) {
    this.dom = domElement;
    this.camera = camera;
    this.book = book;
    this.controller = controller;

    this.raycaster = new Raycaster();
    this.ndc = new Vector2();

    this.mode = null; // null | 'ui' | 'page' | 'pending'
    this.pointerId = null;
    this.fingers = new Map(); // further pointers of a multi-touch UI gesture
    this.surface = null; // surface holding a UI gesture
    this.hoverSurface = null;
    this.pending = null;
    this.lastX = 0;
    this.lastY = 0;

    const on = (type, fn, opts) => this.dom.addEventListener(type, fn.bind(this), opts);
    on('pointerdown', this.onPointerDown);
    on('pointermove', this.onPointerMove);
    on('pointerup', this.onPointerUp);
    on('pointercancel', this.onPointerCancel);
    on('lostpointercapture', this.onPointerCancel);
    on('pointerleave', this.onPointerLeave);
    on('wheel', this.onWheel, { passive: false });
    on('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', this.onKeyDown.bind(this));
  }

  /** What the pointer is over: sheet, surface, canvas pixel and rest point. */
  pick(event) {
    const rect = this.dom.getBoundingClientRect();
    this.ndc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = this.raycaster.intersectObjects(this.book.raycastTargets(), false)[0];
    if (!hit || !hit.uv) return null;

    const { page, surface } = hit.object.userData;
    const u = hit.uv.x;
    const v = hit.uv.y;
    return {
      page,
      surface,
      // The back texture is mirrored, so is its canvas.
      x: (surface.side === 'back' ? 1 - u : u) * CANVAS_WIDTH,
      y: (1 - v) * CANVAS_HEIGHT,
      restX: u * W,
      restY: (v - 0.5) * H,
      inGrabZone: u > 1 - GRAB_ZONE,
    };
  }

  /** True when the pointer is over the front half of the binding. */
  overCover(event) {
    this.setNdc(event);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    return this.raycaster.intersectObjects(this.book.coverTargets(), false).length > 0;
  }

  /** What a click on the cover would do here: 'open', 'close' or null. */
  coverAction(event, hit) {
    const c = this.controller;
    if (!c.isOpen) return c.bookState === 'Closed' && this.overCover(event) ? 'open' : null;
    return !hit && c.canClose() && this.overCover(event) ? 'close' : null;
  }

  onPointerDown(event) {
    if (this.mode === 'ui' && event.pointerId !== this.pointerId) return this.fingerDown(event);
    if (this.mode || (event.pointerType === 'mouse' && event.button !== 0)) return;
    const hit = this.controller.isOpen ? this.pick(event) : null;

    const action = this.coverAction(event, hit);
    if (action) {
      this.mode = 'cover';
      this.pointerId = event.pointerId;
      this.dom.setPointerCapture(event.pointerId);
      event.preventDefault();
      return;
    }
    if (!hit) return;

    const element = hit.surface.pick(hit.x, hit.y);
    const grabbable = this.controller.canGrab(hit.page);
    const edge = hit.inGrabZone && grabbable;

    if (element && (element.grabPriority || !edge) && hit.surface.pointerDown(hit.x, hit.y, details(event))) {
      this.mode = 'ui';
      this.surface = hit.surface;
      this.lastX = hit.x;
      this.lastY = hit.y;
      this.pending = grabbable ? { hit, ndcX: this.ndc.x, ndcY: this.ndc.y } : null;
    } else if (edge) {
      if (!this.controller.beginDrag(hit.page, hit.restX, hit.restY, this.ndc.x, this.ndc.y)) return;
      this.mode = 'page';
      this.clearHover();
    } else if (grabbable) {
      this.mode = 'pending';
      this.pending = { hit, clientX: event.clientX, clientY: event.clientY, ndcX: this.ndc.x, ndcY: this.ndc.y };
    } else {
      return;
    }

    this.pointerId = event.pointerId;
    this.dom.setPointerCapture(event.pointerId);
    this.updateCursor(hit);
    event.preventDefault();
  }

  onPointerMove(event) {
    if (this.mode && event.pointerId !== this.pointerId) {
      if (this.fingers.has(event.pointerId)) this.fingerMove(event);
      return;
    }
    if (this.mode === 'cover') return;

    if (this.mode === 'page') {
      this.setNdc(event);
      this.controller.dragTo(this.ndc.x, this.ndc.y);
      return;
    }

    if (this.mode === 'pending') {
      const p = this.pending;
      if (Math.hypot(event.clientX - p.clientX, event.clientY - p.clientY) < PENDING_TRAVEL) return;
      if (this.controller.beginDrag(p.hit.page, p.hit.restX, p.hit.restY, p.ndcX, p.ndcY)) {
        this.mode = 'page';
        this.clearHover();
        this.setNdc(event);
        this.controller.dragTo(this.ndc.x, this.ndc.y);
        this.dom.style.cursor = 'grabbing';
      } else {
        this.release();
      }
      return;
    }

    const hit = this.controller.isOpen ? this.pick(event) : null;

    if (this.mode === 'ui') {
      // Keep feeding the widget while the pointer stays on its page. Off the
      // page it keeps its last position and is told the pointer left.
      if (hit && hit.surface === this.surface) {
        this.lastX = hit.x;
        this.lastY = hit.y;
        if (this.surface.pointerMove(hit.x, hit.y, true, details(event)) === 'yield') this.handOver();
      } else {
        this.surface.pointerMove(this.lastX, this.lastY, false, details(event));
      }
      return;
    }

    // Hovering.
    const action = this.coverAction(event, hit);
    this.controller.setCoverPeek(action !== null);
    if (action) {
      this.clearHover();
      this.controller.setPeek(null);
      this.dom.style.cursor = 'pointer';
      return;
    }
    if (this.hoverSurface && (!hit || hit.surface !== this.hoverSurface)) this.clearHover();
    if (hit) {
      this.hoverSurface = hit.surface;
      hit.surface.hover(hit.x, hit.y);
    }
    if (event.pointerType === 'mouse') {
      const peek = hit && hit.inGrabZone ? hit.page : null;
      this.controller.setPeek(peek, hit ? (hit.restY < 0 ? 0.9 : -0.9) : 0);
    }
    this.updateCursor(hit);
  }

  onPointerUp(event) {
    if (this.fingers.has(event.pointerId)) return this.fingerUp(event);
    if (!this.mode || event.pointerId !== this.pointerId) return;
    if (this.mode === 'cover') {
      // Released on the cover: open the book, or shut it.
      const action = this.coverAction(event, this.controller.isOpen ? this.pick(event) : null);
      if (action === 'open') this.controller.openBook();
      else if (action === 'close') this.controller.closeBook();
      this.controller.setCoverPeek(false);
      this.release();
      return;
    }
    if (this.mode === 'page') {
      this.controller.endDrag();
    } else if (this.mode === 'ui') {
      if (this.fingers.size > 0) {
        // The first finger left; the gesture carries on with another.
        this.surface.fingerUp(this.lastX, this.lastY, details(event));
        const [id, last] = this.fingers.entries().next().value;
        this.fingers.delete(id);
        this.pointerId = id;
        this.lastX = last.x;
        this.lastY = last.y;
        return;
      }
      const hit = this.pick(event);
      if (hit && hit.surface === this.surface) this.surface.pointerUp(hit.x, hit.y, true, details(event));
      else this.surface.pointerUp(this.lastX, this.lastY, false, details(event));
    }
    this.release();
    this.updateCursor(this.controller.isOpen ? this.pick(event) : null);
  }

  onPointerCancel(event) {
    if (this.fingers.has(event.pointerId)) return this.fingerUp(event);
    if (!this.mode || event.pointerId !== this.pointerId) return;
    if (this.mode === 'page') this.controller.endDrag(true);
    else if (this.mode === 'ui') this.surface.pointerCancel();
    this.release();
  }

  onPointerLeave() {
    if (this.mode) return;
    this.clearHover();
    this.controller.setPeek(null);
    this.controller.setCoverPeek(false);
  }

  onWheel(event) {
    const hit = this.controller.isOpen ? this.pick(event) : null;
    if (!hit) return;
    const delta = event.deltaMode === 1 ? event.deltaY * 32 : event.deltaY;
    if (hit.surface.wheel(hit.x, hit.y, delta)) event.preventDefault();
  }

  onKeyDown(event) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const c = this.controller;
    if (c.isOpen && this.contentKey(event)) {
      event.preventDefault();
      return;
    }
    if (event.key === 'ArrowRight' || event.key === 'PageDown') c.turnNext();
    else if (event.key === 'ArrowLeft' || event.key === 'PageUp') c.turnPrev();
    else if ((event.key === 'Enter' || event.key === ' ') && !c.isOpen) c.openBook();
    else if (event.key === 'Escape') c.closeBook();
    else if (event.key === 'Home') c.goToSpread(0);
    else if (event.key === 'End') c.goToSpread(this.book.pages.length);
    else return;
    event.preventDefault();
  }

  /** Offer a key to the content of the pages in view. True when one took it. */
  contentKey(event) {
    for (const page of this.book.pages) {
      if (!page.group.visible) continue;
      for (const surface of [page.front, page.back]) {
        if (surface.visible && surface.keyDown(event)) return true;
      }
    }
    return false;
  }

  // ---- further fingers on a multi-touch widget ----

  fingerDown(event) {
    const hit = this.pick(event);
    if (!hit || hit.surface !== this.surface) return;
    if (!this.surface.fingerDown(hit.x, hit.y, details(event))) return;
    this.fingers.set(event.pointerId, { x: hit.x, y: hit.y });
    this.dom.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  fingerMove(event) {
    const hit = this.pick(event);
    if (!hit || hit.surface !== this.surface) return;
    this.fingers.set(event.pointerId, { x: hit.x, y: hit.y });
    this.surface.pointerMove(hit.x, hit.y, true, details(event));
  }

  fingerUp(event) {
    const last = this.fingers.get(event.pointerId);
    this.fingers.delete(event.pointerId);
    if (this.surface) this.surface.fingerUp(last.x, last.y, details(event));
  }

  /** A widget gave its gesture up: turn the page with it, if it can turn. */
  handOver() {
    const p = this.pending;
    const ndcX = this.ndc.x;
    const ndcY = this.ndc.y;
    if (p && this.controller.beginDrag(p.hit.page, p.hit.restX, p.hit.restY, p.ndcX, p.ndcY)) {
      this.mode = 'page';
      this.surface = null;
      this.controller.dragTo(ndcX, ndcY);
      this.dom.style.cursor = 'grabbing';
    } else {
      this.release();
    }
  }

  setNdc(event) {
    const rect = this.dom.getBoundingClientRect();
    this.ndc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
  }

  release() {
    const ids = [this.pointerId, ...this.fingers.keys()];
    this.fingers.clear();
    for (const id of ids) {
      if (id != null && this.dom.hasPointerCapture(id)) this.dom.releasePointerCapture(id);
    }
    this.mode = null;
    this.pointerId = null;
    this.surface = null;
    this.pending = null;
  }

  clearHover() {
    if (this.hoverSurface) this.hoverSurface.hoverEnd();
    this.hoverSurface = null;
  }

  updateCursor(hit) {
    let cursor = 'default';
    if (this.mode === 'page') cursor = 'grabbing';
    else if (hit) {
      const element = hit.surface.pick(hit.x, hit.y);
      const edge = hit.inGrabZone && (this.mode === 'page' || this.controller.canGrab(hit.page));
      if (element && element.cursor && (element.grabPriority || !edge)) cursor = element.cursor;
      else if (edge) cursor = 'grab';
    }
    this.dom.style.cursor = cursor;
  }
}
