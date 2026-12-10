// Shared dimensions for the physical book and its content surfaces.
//
// Book-local coordinate system (also the world frame, the book is not moved):
//   +X  to the right, the spine lies along the Y axis at x = 0
//   +Y  toward the top of the page
//   +Z  out of the open book, toward the reader
// A sheet resting on the right covers x in [0, PAGE_WIDTH]; turned, it covers
// x in [-PAGE_WIDTH, 0].

export const PAGE_WIDTH = 3;
export const PAGE_HEIGHT = 4;

export const SEGMENTS_X = 48;
export const SEGMENTS_Y = 32;

// Content canvas, same 3:4 ratio as the sheet.
export const CANVAS_WIDTH = 1080;
export const CANVAS_HEIGHT = 1440;

// Vertical distance between stacked sheets.
export const SHEET_GAP = 0.004;

// Fraction of the page width, measured from the free edge, that grabs the
// sheet instead of the content drawn on it.
export const GRAB_ZONE = 0.1;
