// Page-turning state machine. Turns pointer positions into a turn progress
// for the grabbed sheet, decides whether a release completes or cancels the
// turn, runs the settling motion and handles turns started from code.
//
//   RestingRight --grab--> Dragging --release--> SettlingLeft --> RestingLeft
//        ^                    |                        ^               |
//        +--- SettlingRight <-+                        +---- grab -----+
//
// A settling sheet can be caught again in mid-air.
//
// Around that sits the cover: Closed -> Opening -> Open -> Closing -> Closed.
// Sheets can only be handled while the book is Open.

import { Vector3 } from 'three';
import { PAGE_WIDTH as W, PAGE_HEIGHT as H } from './config.js';
import { PageState } from './Page.js';

const { RestingRight, RestingLeft, Dragging, SettlingRight, SettlingLeft } = PageState;

const PEEK_T = 0.045; // how far a hovered sheet lifts
const FOLLOW_RATE = 26; // 1/s, how tightly a dragged sheet tracks the pointer
const SPRING = 52;
const DAMPING = 2 * Math.sqrt(SPRING) * 0.88;
const FLIP_STAGGER = 0.12; // seconds between sheets when leafing through
const TAP_TIME = 0.3;
const TAP_TRAVEL = 0.02; // in NDC units

const COVER_SPRING = 20;
const COVER_DAMPING = 2 * Math.sqrt(COVER_SPRING) * 0.92;
const COVER_PEEK = 0.035; // how far the cover lifts under the cursor
const HINT_SECONDS = 9; // how long the first corner keeps nudging after opening

export const BookState = Object.freeze({
  Closed: 'Closed',
  Opening: 'Opening',
  Open: 'Open',
  Closing: 'Closing',
});

const probe = new Vector3();

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export class BookController {
  constructor(book, camera) {
    this.book = book;
    this.camera = camera;
    this.drag = null;
    this.queue = [];
    this.time = 0;
    this.hinting = true; // nudge the first corner until someone turns a page
    this.hintTime = 0;

    // The cover. `open` runs from 0, shut, to 1, lying flat.
    this.bookState = BookState.Closed;
    this.open = 0;
    this.openVelocity = 0;
    this.coverPeek = 0;
    this.coverPeekTarget = 0;
    this.coverHinting = true; // nudge the cover until it is first opened
    this.pendingClose = false;
    this.book.setOpen(0);
  }

  get isOpen() {
    return this.bookState === BookState.Open;
  }

  get pages() {
    return this.book.pages;
  }

  /** Number of sheets that are on, or heading for, the left side. */
  get spread() {
    let n = 0;
    for (const p of this.pages) if (this.headsLeft(p)) n++;
    return n;
  }

  headsLeft(page) {
    if (page.state === Dragging) return this.drag ? this.drag.fromLeft : page.t > 0.5;
    return page.state === RestingLeft || page.state === SettlingLeft;
  }

  topRight() {
    return this.pages.find((p) => p.state === RestingRight) ?? null;
  }

  topLeft() {
    for (let i = this.pages.length - 1; i >= 0; i--) {
      if (this.pages[i].state === RestingLeft) return this.pages[i];
    }
    return null;
  }

  canGrab(page) {
    if (this.drag || !this.isOpen) return false;
    if (page.state === SettlingRight || page.state === SettlingLeft) return true;
    return page === this.topRight() || page === this.topLeft();
  }

  stopHint() {
    if (this.hinting && this.pages[0]) this.pages[0].peekTarget = 0;
    this.hinting = false;
    this.coverHinting = false;
  }

  // ---- the cover ----

  openBook() {
    if (this.bookState === BookState.Closed || this.bookState === BookState.Closing) {
      this.bookState = BookState.Opening;
      this.coverHinting = false;
      this.coverPeekTarget = 0;
      this.pendingClose = false;
    }
  }

  /** Leaf back to the first page if need be, then shut the cover. */
  closeBook() {
    if (this.bookState !== BookState.Open && this.bookState !== BookState.Opening) return;
    this.stopHint();
    this.goToSpread(0);
    this.pendingClose = true;
  }

  /** True when a click on the inside of the front cover would shut the book. */
  canClose() {
    return this.isOpen && !this.drag && this.pagesAtRest();
  }

  pagesAtRest() {
    return this.queue.length === 0 && this.pages.every((p) => p.state === RestingRight && p.t === 0);
  }

  /** Lift the cover a little under the cursor. */
  setCoverPeek(on) {
    this.coverPeekTarget = on ? 1 : 0;
  }

  updateCover(dt) {
    const state = this.bookState;

    if (state === BookState.Opening || state === BookState.Closing) {
      const target = state === BookState.Opening ? 1 : 0;
      let remaining = dt;
      while (remaining > 0) {
        const h = Math.min(remaining, 1 / 120);
        remaining -= h;
        this.openVelocity += (COVER_SPRING * (target - this.open) - COVER_DAMPING * this.openVelocity) * h;
        this.open += this.openVelocity * h;
      }
      const arrived = Math.abs(target - this.open) < 0.002 && Math.abs(this.openVelocity) < 0.03;
      const landed = target === 1 ? this.open >= 1 : this.open <= 0;
      if (arrived || landed) {
        this.open = target;
        this.openVelocity = 0;
        this.coverPeek = 0;
        this.bookState = target === 1 ? BookState.Open : BookState.Closed;
        this.hintTime = 0;
      }
    } else {
      // At rest: the cover lifts slightly when pointed at.
      if (this.pendingClose) {
        for (const p of this.pages) p.peekTarget = 0;
        if (this.pagesAtRest()) {
          this.pendingClose = false;
          this.coverPeekTarget = 0;
          this.bookState = BookState.Closing;
        }
      }
      let want = this.coverPeekTarget;
      if (state === BookState.Closed && this.coverHinting) {
        want = Math.max(want, Math.max(0, Math.sin(this.time * 2.2 - 1.4)) * 0.8);
      }
      if (state === BookState.Open && !this.canClose()) want = 0;
      this.coverPeek += (want - this.coverPeek) * (1 - Math.exp(-dt * 9));
      if (want === 0 && this.coverPeek < 0.002) this.coverPeek = 0;
      const lift = COVER_PEEK * this.coverPeek;
      this.open = state === BookState.Closed ? lift : 1 - lift;
    }

    this.book.setOpen(this.open);
  }

  // ---- direct manipulation ----

  /** Take hold of `page` at rest coordinates (gx, gy). */
  beginDrag(page, gx, gy, ndcX, ndcY) {
    if (!this.canGrab(page)) return false;
    this.stopHint();
    this.pendingClose = false;
    this.queue.length = 0;
    const fromLeft = page.state === RestingLeft || page.state === SettlingLeft;
    if (page.flat) page.mirror = fromLeft;
    page.state = Dragging;
    page.peekTarget = 0;
    this.drag = {
      page,
      // A hold close to the spine has no leverage, treat it as further out.
      gx: Math.max(gx, 0.4 * W),
      gy,
      ndcX,
      ndcY,
      startX: ndcX,
      startY: ndcY,
      travel: 0,
      time: 0,
      fromLeft,
    };
    return true;
  }

  dragTo(ndcX, ndcY) {
    const d = this.drag;
    if (!d) return;
    d.travel = Math.max(d.travel, Math.hypot(ndcX - d.startX, ndcY - d.startY));
    d.ndcX = ndcX;
    d.ndcY = ndcY;
  }

  /** Let go. The sheet completes or cancels its turn. */
  endDrag(cancelled = false) {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    const page = d.page;

    let toLeft;
    if (cancelled) {
      toLeft = d.fromLeft;
    } else if (d.time < TAP_TIME && d.travel < TAP_TRAVEL) {
      toLeft = !d.fromLeft; // a tap on the edge turns the page
    } else {
      toLeft = page.t + page.velocity * 0.2 > 0.5;
    }
    page.state = toLeft ? SettlingLeft : SettlingRight;
  }

  /** Lift the edge of a resting sheet under the cursor, or none. */
  setPeek(page, conicity = 0) {
    if (this.hinting && !page) return; // leave the opening nudge alone
    for (const p of this.pages) p.peekTarget = 0;
    if (page && (page.state === RestingRight || page.state === RestingLeft) && this.canGrab(page)) {
      page.peekTarget = 1;
      page.peekConicity = conicity;
    }
  }

  // ---- turns started from code ----

  /** Forward one spread. On a shut book, opens it. */
  turnNext() {
    if (!this.isOpen) return this.openBook();
    this.stopHint();
    this.goToSpread(this.spread + 1);
  }

  /** Back one spread. From the first spread, shuts the book. */
  turnPrev() {
    if (!this.isOpen) return;
    this.stopHint();
    if (this.spread === 0) this.closeBook();
    else this.goToSpread(this.spread - 1);
  }

  /** Leaf through until `n` sheets lie on the left. */
  goToSpread(n) {
    if (!this.isOpen) return;
    this.pendingClose = false;
    const pages = this.pages;
    n = clamp(Math.round(n), 0, pages.length);
    this.queue.length = 0;
    let delay = 0;
    for (let i = 0; i < n; i++) {
      const p = pages[i];
      if (p.state !== Dragging && !this.headsLeft(p)) {
        this.queue.push({ page: p, toLeft: true, delay });
        delay += FLIP_STAGGER;
      }
    }
    for (let i = pages.length - 1; i >= n; i--) {
      const p = pages[i];
      if (p.state !== Dragging && this.headsLeft(p)) {
        this.queue.push({ page: p, toLeft: false, delay });
        delay += FLIP_STAGGER;
      }
    }
  }

  flip(page, toLeft) {
    if (page.state === Dragging) return;
    if (page.flat) {
      page.mirror = page.state === RestingLeft;
      page.conicity = 0.5;
      page.velocity = toLeft ? 0.6 : -0.6;
    }
    page.peekTarget = 0;
    page.state = toLeft ? SettlingLeft : SettlingRight;
  }

  // ---- per frame ----

  update(dt) {
    this.time += dt;
    this.updateCover(dt);

    for (let i = this.queue.length - 1; i >= 0; i--) {
      const job = this.queue[i];
      job.delay -= dt;
      if (job.delay <= 0) {
        this.queue.splice(i, 1);
        this.flip(job.page, job.toLeft);
      }
    }

    if (this.hinting && this.isOpen && !this.pendingClose) {
      this.hintTime += dt;
      const first = this.pages[0];
      if (this.hintTime > HINT_SECONDS) {
        this.stopHint();
      } else if (first && first.state === RestingRight) {
        first.peekTarget = Math.max(0, Math.sin(this.hintTime * 2.4 - 1.2)) * 0.9;
        first.peekConicity = 0.9;
      }
    }

    for (const page of this.pages) {
      switch (page.state) {
        case Dragging:
          this.updateDragging(page, dt);
          break;
        case SettlingLeft:
        case SettlingRight:
          this.updateSettling(page, dt);
          break;
        default:
          this.updateResting(page, dt);
      }
    }

    this.keepOrder();
  }

  updateDragging(page, dt) {
    const d = this.drag;
    if (!d || d.page !== page) {
      page.state = page.t > 0.5 ? SettlingLeft : SettlingRight;
      return;
    }
    d.time += dt;

    const target = this.solveProgress(page, d);
    const follow = 1 - Math.exp(-dt * FOLLOW_RATE);
    const next = page.t + (target - page.t) * follow;
    if (dt > 0) page.velocity += ((next - page.t) / dt - page.velocity) * 0.35;
    page.t = next;

    // Vertical pointer travel, measured against where a plain cylindrical
    // bend would put the held point, tilts the bend into a cone. Holding a
    // corner biases it so that corner leads.
    page.pointAt(page.t, 0, d.gx, d.gy, probe).project(this.camera);
    const unitsPerNdc = this.camera.position.distanceTo(this.book.group.position) *
      Math.tan((this.camera.fov * Math.PI) / 360);
    const lift = (d.ndcY - probe.y) * unitsPerNdc;
    const bias = -(d.gy / (H / 2)) * 0.55;
    const wanted = clamp(bias + lift * 0.45, -1, 1);
    page.conicity += (wanted - page.conicity) * (1 - Math.exp(-dt * 12));
  }

  /** Turn progress that puts the held point under the pointer, by bisection. */
  solveProgress(page, d) {
    const screenX = (t) => page.pointAt(t, page.conicity, d.gx, d.gy, probe).project(this.camera).x;
    if (screenX(0) <= d.ndcX) return 0;
    if (screenX(1) >= d.ndcX) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 22; i++) {
      const mid = 0.5 * (lo + hi);
      if (screenX(mid) > d.ndcX) lo = mid;
      else hi = mid;
    }
    return 0.5 * (lo + hi);
  }

  updateSettling(page, dt) {
    const target = page.state === SettlingLeft ? 1 : 0;
    let remaining = dt;
    while (remaining > 0) {
      const h = Math.min(remaining, 1 / 120);
      remaining -= h;
      page.velocity += (SPRING * (target - page.t) - DAMPING * page.velocity) * h;
      page.t += page.velocity * h;
    }
    page.conicity *= Math.exp(-dt * 5);

    const arrived = Math.abs(target - page.t) < 0.002 && Math.abs(page.velocity) < 0.05;
    const overshot = target === 1 ? page.t >= 1 : page.t <= 0;
    if (arrived || overshot) {
      this.rest(page, target === 1);
    } else {
      page.t = clamp(page.t, 0, 1);
    }
  }

  rest(page, left) {
    page.state = left ? RestingLeft : RestingRight;
    page.t = left ? 1 : 0;
    page.velocity = 0;
    page.conicity = 0;
    page.peek = 0;
    page.peekTarget = 0;
  }

  updateResting(page, dt) {
    if (page.peek === 0 && page.peekTarget === 0) return;
    const left = page.state === RestingLeft;
    page.peek += (page.peekTarget - page.peek) * (1 - Math.exp(-dt * 10));
    if (page.peekTarget === 0 && page.peek < 0.002) {
      page.peek = 0;
      page.conicity = 0;
      page.t = left ? 1 : 0;
      return;
    }
    page.mirror = left;
    page.conicity += (page.peekConicity - page.conicity) * (1 - Math.exp(-dt * 10));
    page.t = left ? 1 - PEEK_T * page.peek : PEEK_T * page.peek;
  }

  /**
   * Sheets cannot pass through each other: a sheet is never further turned
   * than the one before it in the book.
   */
  keepOrder() {
    const pages = this.pages;
    for (let i = 0; i + 1 < pages.length; i++) {
      const upper = pages[i];
      const lower = pages[i + 1];
      if (lower.t <= upper.t) continue;
      if (lower.state === RestingLeft) {
        // A resting sheet wins, the one above it cannot have come back yet.
        upper.t = lower.t;
        continue;
      }
      lower.t = upper.t;
      lower.velocity = Math.min(lower.velocity, upper.velocity);
      // Carried back to the right by the sheet above it.
      if (lower.state === SettlingLeft && (upper.state === RestingRight || upper.state === SettlingRight)) {
        lower.state = SettlingRight;
      }
      if (lower.t <= 0 && lower.state === SettlingRight) this.rest(lower, false);
    }
  }
}
