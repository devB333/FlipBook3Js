// Mathematical paper deformation. Pure functions, no Three.js and no DOM, so
// the same code drives the mesh vertices and the drag solver.
//
// A sheet is bent onto a cone that touches the flat page along the spine and
// has its apex on the spine line, outside the page. Wrapping a plane onto a
// cone keeps every distance on the paper, so nothing stretches, and the spine
// edge never moves. With the apex infinitely far away the cone is a cylinder:
//
//   theta = x / r,  x' = r sin(theta),  z' = r (1 - cos(theta))
//
// With the apex close, the rows near it wrap further than the others, which
// is the corner curl. The bent sheet is then rotated about the spine.
//
// One number, t, runs the whole turn: 0 is flat on the right, 1 is flat on
// the left. `mirror` selects the family used for a sheet lifted from the left,
// which is the same motion reflected, so the free edge always leads.

import { PAGE_WIDTH as W, PAGE_HEIGHT as H } from './config.js';

// Largest tilt between the spine and the free edge, reached mid-turn.
export const MAX_BEND = 1.35;
// Distance from the page to the cone apex at full conicity.
const CONE_REACH = 1.5;

const FLAT = 0;
const CYLINDER = 1;
const CONE = 2;

export function createPose() {
  return {
    kind: FLAT,
    cosRho: 1,
    sinRho: 0,
    mirror: false,
    zOffset: 0,
    radius: 0, // cylinder
    apexY: 0, // cone
    sign: 1,
    sinT: 1,
    cosT: 0,
  };
}

function smoothstep(a, b, x) {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
}

// Tilt of the paper at the free edge of the row nearest the apex, for a cone
// of half-angle asin(s) whose nearest row subtends `beta` at the apex.
function edgeTilt(s, beta) {
  const c = s * s + (1 - s * s) * Math.cos(beta / s);
  return Math.acos(Math.min(1, Math.max(-1, c)));
}

/**
 * Fill `pose` for a turn progress t in [0, 1] and a conicity in [-1, 1].
 * Positive conicity puts the apex below the page, so the bottom leads.
 */
export function solvePose(pose, t, conicity, mirror, zOffset) {
  const u = mirror ? 1 - t : t;
  const bend = MAX_BEND * Math.sin(Math.PI * u);
  // The spine lags the free edge by half the bend, the mean tilt is pi * u.
  const rho = Math.PI * u - bend * 0.5;

  pose.cosRho = Math.cos(rho);
  pose.sinRho = Math.sin(rho);
  pose.mirror = mirror;
  pose.zOffset = zOffset;

  if (bend < 1e-5) {
    pose.kind = FLAT;
    return pose;
  }

  // The cone fades out as the sheet comes down, where it has to lie flat.
  const c = conicity * (1 - smoothstep(0.45, 0.95, u));
  if (Math.abs(c) < 0.002) {
    pose.kind = CYLINDER;
    pose.radius = W / bend;
    return pose;
  }

  const reach = CONE_REACH / Math.abs(c);
  const beta = Math.atan2(W, reach);
  // edgeTilt falls as s rises, find the s that gives the wanted bend.
  let lo = Math.max(beta / Math.PI, 1e-4);
  let hi = 1;
  if (edgeTilt(lo, beta) > bend) {
    for (let i = 0; i < 32; i++) {
      const mid = 0.5 * (lo + hi);
      if (edgeTilt(mid, beta) > bend) lo = mid;
      else hi = mid;
    }
  }
  const s = 0.5 * (lo + hi);

  pose.kind = CONE;
  pose.sign = c > 0 ? 1 : -1;
  pose.apexY = -pose.sign * (H / 2 + reach);
  pose.sinT = s;
  pose.cosT = Math.sqrt(Math.max(0, 1 - s * s));
  return pose;
}

/**
 * Map a rest position (x from the spine, y along it) to its deformed
 * position. Writes out.x, out.y, out.z and returns out.
 */
export function deformPoint(pose, x, y, out) {
  let lx = x;
  let ly = y;
  let lz = 0;

  if (pose.kind === CYLINDER) {
    const r = pose.radius;
    const theta = x / r;
    lx = r * Math.sin(theta);
    lz = r * (1 - Math.cos(theta));
  } else if (pose.kind === CONE) {
    const d = (y - pose.apexY) * pose.sign;
    const dist = Math.hypot(x, d);
    const phi = Math.atan2(x, d) / pose.sinT;
    const cosPhi = Math.cos(phi);
    const s = pose.sinT;
    lx = dist * s * Math.sin(phi);
    ly = pose.apexY + pose.sign * dist * (1 - s * s + s * s * cosPhi);
    lz = dist * s * pose.cosT * (1 - cosPhi);
  }

  let wx = lx * pose.cosRho - lz * pose.sinRho;
  let wz = lx * pose.sinRho + lz * pose.cosRho;
  // Paper cannot pass through the stack it lands on.
  if (wz < 0) wz = 0;
  if (pose.mirror) wx = -wx;

  out.x = wx;
  out.y = ly;
  out.z = wz + pose.zOffset;
  return out;
}

const scratch = { x: 0, y: 0, z: 0 };

/** Deform every vertex of `rest` (xyz triples) into `positions`. */
export function applyDeformation(pose, rest, positions) {
  for (let i = 0; i < rest.length; i += 3) {
    deformPoint(pose, rest[i], rest[i + 1], scratch);
    positions[i] = scratch.x;
    positions[i + 1] = scratch.y;
    positions[i + 2] = scratch.z;
  }
}
