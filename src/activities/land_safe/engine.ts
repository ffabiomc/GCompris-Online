// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/land_safe/land_safe.js and LandSafe.qml.
// Upstream runs the rocket in a Box2D world; its forces are constant between
// key presses (autoClearForces is off), so this integrates them directly at
// the same 60 Hz time step. Everything is in metres: x and cy are the rocket
// centre (cy above the ground surface), alt its lowest point, vy the
// downward velocity (Box2D's y axis points down, like the screen).

export interface LandLevel {
  planet: unknown;
  gravity: number;
  maxAccel: number;
  accelSteps: number;
  alt: number;
  mode: "simple" | "rotation";
  /** -1: unlimited */
  fuel: number;
  intro?: unknown;
}

export const DT = 1 / 60;
export const MAX_LANDING_VELOCITY = 10;
export const LEFT_RIGHT_ACCEL = 0.1;

export type Outcome = "landed" | "crash" | null;

export interface Geometry {
  /** rocket size, metres */
  rocketW: number;
  rocketH: number;
  /** landing pad: left edge and width, metres; its surface is 20 % of its height up */
  padX: number;
  padW: number;
  padH: number;
}

export class Lander {
  x: number;
  /** height of the rocket centre above the ground surface */
  cy: number;
  vx = 0;
  vy = 0;
  /** last downward velocity before contact (items.lastVelocity) */
  lastVelocity = 0;
  accel = 0;
  leftAccel = 0;
  rightAccel = 0;
  rotation = 0;
  fuel: number;
  readonly dAccel: number;
  over: Outcome = null;

  constructor(
    readonly level: LandLevel,
    readonly geo: Geometry,
    x: number,
  ) {
    this.x = x;
    this.cy = level.alt + geo.rocketH / 2;
    this.fuel = level.fuel === -1 ? 1 : level.fuel;
    this.dAccel = level.maxAccel / level.accelSteps;
  }

  /** Up (+1) or down (-1) key: one thrust step. */
  thrust(dir: number) {
    if (this.over) return;
    let a = dir > 0 ? this.accel + this.dAccel : this.accel - this.dAccel;
    a = Math.min(this.level.maxAccel, Math.max(0, a));
    if (a !== this.accel && this.fuel > 0) this.accel = a;
  }

  /**
   * Left/right: in simple mode a side engine while held (`down` false on
   * release); in rotation mode a 10° turn per press.
   */
  side(dir: number, down = true) {
    if (this.over) return;
    if (this.level.mode === "simple") {
      if (!down) {
        if (dir > 0) this.leftAccel = 0;
        else this.rightAccel = 0;
      } else if (this.fuel > 0) {
        this.leftAccel = dir > 0 ? LEFT_RIGHT_ACCEL : 0;
        this.rightAccel = dir > 0 ? 0 : LEFT_RIGHT_ACCEL;
      }
    } else if (down) this.rotation += dir * 10;
  }

  /** applyForces: the acceleration given by the engines, m/s² (y up). */
  engineAccel(): { x: number; y: number } {
    const total = (this.accel / 0.5) * 5;
    if (this.level.mode === "simple") return { x: (this.leftAccel - this.rightAccel) * 10 * 5, y: total };
    const r = (this.rotation * Math.PI) / 180;
    return { x: total * Math.sin(r), y: total * Math.cos(r) };
  }

  /** The accelerometer: vertical acceleration including gravity. */
  get verticalAccel() {
    return this.accel * Math.cos((this.rotation * Math.PI) / 180) * 10 - this.level.gravity;
  }

  /** Landing pad colour suffix: "-g" safe, "-y" close, "-r" too fast. */
  get padColor() {
    if (this.over === "crash" || this.vy > MAX_LANDING_VELOCITY) return "-r";
    return this.vy > MAX_LANDING_VELOCITY - 2 ? "-y" : "-g";
  }

  /** Fuel left, percent. */
  get fuelPercent() {
    return this.level.fuel === -1 ? 100 : Math.round((this.fuel / this.level.fuel) * 100);
  }

  /** Height of the lowest point of the rocket above the ground surface. */
  get alt() {
    return this.cy - this.extents().hy;
  }

  /** Half extents of the (possibly rotated) rocket box. */
  extents() {
    const r = (this.rotation * Math.PI) / 180;
    const { rocketW: w, rocketH: h } = this.geo;
    return { hx: (w * Math.abs(Math.cos(r)) + h * Math.abs(Math.sin(r))) / 2, hy: (w * Math.abs(Math.sin(r)) + h * Math.abs(Math.cos(r))) / 2 };
  }

  step(): Outcome {
    if (this.over) return null;
    if (this.level.fuel !== -1) {
      this.fuel = Math.max(0, this.fuel - DT * (this.accel + this.leftAccel + this.rightAccel));
      if (this.fuel === 0) this.accel = this.leftAccel = this.rightAccel = 0;
    }
    const a = this.engineAccel();
    this.vx += a.x * DT;
    this.vy += (this.level.gravity - a.y) * DT;
    if (Math.abs(this.vy) > 0.01) this.lastVelocity = this.vy;
    this.x += this.vx * DT;
    this.cy -= this.vy * DT;
    const { hx } = this.extents();

    const pad = this.geo;
    const onPad = this.x + hx > pad.padX && this.x - hx < pad.padX + pad.padW;
    if (onPad && this.alt <= pad.padH * 0.2) {
      const upright = this.level.mode === "simple" || this.rotation % 360 === 0;
      this.over = Math.abs(this.lastVelocity) <= MAX_LANDING_VELOCITY && upright ? "landed" : "crash";
    } else if (this.alt <= 0) this.over = "crash";
    if (this.over) {
      this.accel = this.leftAccel = this.rightAccel = 0;
      if (this.over === "landed") this.vx = this.vy = 0;
      this.cy = Math.max(this.cy, this.extents().hy);
    }
    return this.over;
  }
}
