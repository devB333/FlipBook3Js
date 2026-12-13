// Base class of everything drawn on a page. Elements form a tree; positions
// are relative to the parent, in canvas pixels. An element keeps its own state
// and tells its surface when it needs a redraw.

export class UIElement {
  constructor(options = {}) {
    this.x = options.x ?? 0;
    this.y = options.y ?? 0;
    this.width = options.width ?? 0;
    this.height = options.height ?? 0;
    // A column layout gives a width to children that did not ask for one.
    this.autoWidth = options.width == null;
    this.widthAssigned = false;
    this.visible = options.visible ?? true;
    this.alpha = options.alpha ?? 1;

    this.interactive = options.interactive ?? false;
    this.cursor = options.cursor ?? null;
    // Precise widgets win over the page-grab strip at the edge of the sheet.
    this.grabPriority = false;
    // Give the gesture to an enclosing scroll area when dragged vertically.
    this.yieldsToScroll = false;
    // Also receive further fingers that land while it holds a gesture. Each
    // pointer event then carries the `pointerId` it belongs to.
    this.multiTouch = false;
    this.clip = options.clip ?? false;

    this.parent = null;
    this.children = [];
    this.surface = null; // set on the root element only

    this.marginTop = options.marginTop ?? 0;
    this.marginBottom = options.marginBottom ?? 0;
    this.marginRight = options.marginRight ?? 0;
    this.marginLeft = options.marginLeft ?? 0;
  }

  // ---- tree ----

  add(child) {
    if (child.parent) child.parent.remove(child);
    child.parent = this;
    this.children.push(child);
    this.childrenChanged();
    this.markDirty();
    return child;
  }

  remove(child) {
    const i = this.children.indexOf(child);
    if (i < 0) return;
    this.children.splice(i, 1);
    child.parent = null;
    this.childrenChanged();
    this.markDirty();
  }

  clear() {
    for (const child of this.children) child.parent = null;
    this.children.length = 0;
    this.childrenChanged();
    this.markDirty();
  }

  childrenChanged() {}

  /** Recompute size and child positions. Overridden where it means something. */
  relayout() {}

  getSurface() {
    let e = this;
    while (e.parent) e = e.parent;
    return e.surface;
  }

  /** Ask for the page canvas to be redrawn. */
  markDirty() {
    const surface = this.getSurface();
    if (surface) surface.markDirty();
  }

  /** Page canvas coordinates to this element's local coordinates. */
  toLocal(px, py) {
    let x = px;
    let y = py;
    for (let e = this; e; e = e.parent) {
      x -= e.x;
      y -= e.y;
    }
    return { x, y };
  }

  // ---- frame ----

  update(dt) {}

  updateTree(dt) {
    this.update(dt);
    for (const child of this.children) child.updateTree(dt);
  }

  draw(ctx) {}

  drawChildren(ctx) {
    for (const child of this.children) child.drawTree(ctx);
  }

  /** Drawn after the children, still in local coordinates. */
  drawOverlay(ctx) {}

  drawTree(ctx) {
    if (!this.visible || this.alpha <= 0) return;
    ctx.save();
    ctx.translate(this.x, this.y);
    if (this.alpha < 1) ctx.globalAlpha *= this.alpha;
    if (this.clip) {
      ctx.beginPath();
      ctx.rect(0, 0, this.width, this.height);
      ctx.clip();
    }
    this.draw(ctx);
    this.drawChildren(ctx);
    this.drawOverlay(ctx);
    ctx.restore();
  }

  // ---- input ----

  /** Deepest interactive element under (px, py), given in parent coordinates. */
  hitTest(px, py) {
    if (!this.visible) return null;
    const lx = px - this.x;
    const ly = py - this.y;
    const inside = lx >= 0 && ly >= 0 && lx < this.width && ly < this.height;
    if (this.clip && !inside) return null;
    for (let i = this.children.length - 1; i >= 0; i--) {
      const hit = this.children[i].hitTest(lx, ly);
      if (hit) return hit;
    }
    return inside && this.interactive ? this : null;
  }

  // Handlers return true to take the event; otherwise it goes to the parent.
  // The element that takes a pointer-down receives the rest of the gesture.
  // onPointerMove may return 'yield' to give the gesture up to the page.
  onPointerDown(e) { return false; }
  onPointerMove(e) {}
  onPointerUp(e) {}
  onPointerCancel() {}
  onHoverStart() {}
  onHoverMove(e) {}
  onHoverEnd() {}
  onWheel(e) { return false; }
  /** A key pressed while the page is in view. `e` is the DOM event. */
  onKeyDown(e) { return false; }

  /** Offer a key to this element and everything in it. True when taken. */
  keyTree(e) {
    if (!this.visible) return false;
    for (const child of this.children) if (child.keyTree(e)) return true;
    return this.onKeyDown(e);
  }
}
