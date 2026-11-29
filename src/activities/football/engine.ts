// SPDX-License-Identifier: GPL-3.0-or-later
// Pure logic of upstream src/activities/football/football.js: the kick, the
// ball motion with friction and bounces, Tux the goalkeeper (bigger at each
// level, moving up and down) and the goal. Units are pixels of the field's
// inner border, and one step is one 16 ms tick, as upstream.

export const LEVELS = 8;
export const FRICTION = 0.995;
export const TICK = 16;
export const TUX_RATIO = 109.60852 / 172.24196;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** startMotion: the drag offset (from the ball centre) gives the opposite velocity. */
export function kick(dx: number, dy: number): [number, number] {
  const v = Math.min(10, Math.hypot(dx, dy) * 0.5);
  return [(v * dx * 0.01 * -1) / 5, (v * dy * 0.01 * -1) / 5];
}

/** Tux's height at a level (0-based), from the ball size and the field height. */
export const tuxHeight = (ball: number, H: number, level: number) => ball + ((H - ball * 3) / LEVELS) * (level + 1);

const inOutQuad = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/** Tux's y after t ms: from the middle up to the top, then top ↔ bottom, 1 s per leg. */
export function tuxY(t: number, H: number, tuxH: number): number {
  const bottom = H - tuxH;
  const mid = bottom / 2;
  if (t < 1000) return mid + (0 - mid) * inOutQuad(t / 1000);
  const u = (t - 1000) % 2000;
  return u < 1000 ? bottom * inOutQuad(u / 1000) : bottom * (1 - inOutQuad((u - 1000) / 1000));
}

export class Ball {
  vx = 0;
  vy = 0;
  tuxCollision = false;
  constructor(
    public x: number,
    public y: number,
    public size: number,
  ) {}

  get moving() {
    return this.vx !== 0 || this.vy !== 0;
  }

  kick(dx: number, dy: number) {
    [this.vx, this.vy] = kick(dx, dy);
    this.tuxCollision = false;
  }

  /** ballMotion: one tick. Returns "goal", "bounce" (off Tux), "stop" or null. */
  step(W: number, H: number, tux: Box): "goal" | "bounce" | "stop" | null {
    const s = this.size;
    let event: "goal" | "bounce" | "stop" | null = null;
    this.x += this.vx;
    this.y += this.vy;
    if (this.y > H - s) {
      this.vy *= -1;
      this.y = H - s;
      this.tuxCollision = false;
    } else if (this.x > W) {
      this.vx = this.vy = 0;
      this.x = W;
      return "goal";
    } else if (this.x < 0) {
      this.vx *= -1;
      this.x = 0;
      this.tuxCollision = false;
    } else if (this.y < 0) {
      this.vy *= -1;
      this.y = 0;
      this.tuxCollision = false;
    } else if (
      // Tux's body
      this.y + s > tux.y + tux.h * 0.25 &&
      this.y <= tux.y + tux.h * 0.75 &&
      this.x + s > tux.x + tux.w * 0.2 &&
      this.x <= tux.x + tux.w &&
      !this.tuxCollision
    ) {
      this.vx *= -1;
      this.vy *= -1;
      this.tuxCollision = true;
      event = "bounce";
    } else if (
      // Tux's arms (upstream's test, kept as it is)
      this.y + s > tux.y &&
      this.y <= tux.y + tux.h &&
      this.x + s > tux.x + tux.w * 0.5 &&
      this.x <= tux.x + tux.w * 0.25 &&
      !this.tuxCollision
    ) {
      this.vx *= -1;
      this.vy *= -1;
      this.tuxCollision = true;
      event = "bounce";
    }
    this.vx *= FRICTION;
    this.vy *= FRICTION;
    if (Math.abs(this.vx) < 0.2 && Math.abs(this.vy) < 0.2) {
      this.vx = this.vy = 0;
      return event ?? "stop";
    }
    return event;
  }
}
