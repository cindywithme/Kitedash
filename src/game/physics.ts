import { LevelObject } from './types';

export const WORLD_HEIGHT = 720;
export const CLOUD_FLOOR_Y = 665;
export const ABYSS_Y = 745;
export const SKY_CEILING_Y = -90;
export const TETHER_RANGE = 355;
export const PLAYER_HIT_RADIUS = 13;

export function distSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Closest point on segment AB to point P, returns distance squared.
 */
export function pointToSegmentDistSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 0.0001) return distSq(px, py, ax, ay);
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
  return distSq(px, py, ax + abx * t, ay + aby * t);
}

/**
 * Returns the best forward-biased brass anchor within reach.
 */
export function findBestAnchor(
  px: number,
  py: number,
  objects: LevelObject[],
  range = TETHER_RANGE
): LevelObject | null {
  let best: LevelObject | null = null;
  let bestScore = Infinity;

  for (let i = 0; i < objects.length; i++) {
    const obj = objects[i];
    if (obj.type !== 'ANCHOR') continue;
    const dx = obj.x - px;
    const dy = obj.y - py;
    // Allow slight backward grab for saves, strongly prefer anchors ahead & slightly above
    if (dx < -90 || dx > range + 50) continue;
    const d = Math.hypot(dx, dy);
    if (d > range) continue;

    let score = d;
    if (dx > 25) score *= 0.8;
    if (dx < -15) score *= 1.55;
    if (dy < 0) score *= 0.92;

    if (score < bestScore) {
      bestScore = score;
      best = obj;
    }
  }
  return best;
}

/**
 * Checks whether a spinning windmill blade intersects the kite hurtbox.
 */
export function hitsWindmillBlade(
  px: number,
  py: number,
  playerR: number,
  mill: LevelObject
): boolean {
  const count = mill.bladeCount ?? 4;
  const len = mill.bladeLength ?? 112;
  const angle = mill.angle ?? 0;
  const hubSafe = 24; // Hub center is safe to brush past
  const bladeHalfThickness = 11;
  const hitR = playerR + bladeHalfThickness;
  const hitRSq = hitR * hitR;

  for (let b = 0; b < count; b++) {
    const a = angle + (b * Math.PI * 2) / count;
    const ax = mill.x + Math.cos(a) * hubSafe;
    const ay = mill.y + Math.sin(a) * hubSafe;
    const bx = mill.x + Math.cos(a) * len;
    const by = mill.y + Math.sin(a) * len;
    if (pointToSegmentDistSq(px, py, ax, ay, bx, by) <= hitRSq) {
      return true;
    }
  }
  return false;
}

/**
 * Checks circle-vs-rect collision for stone viaduct pillars and timber crates.
 */
export function hitsRect(
  px: number,
  py: number,
  r: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  const cx = clamp(px, rx, rx + rw);
  const cy = clamp(py, ry, ry + rh);
  return distSq(px, py, cx, cy) <= r * r;
}
