// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/gravity/gravity.js: planets fall past the
// left or right edge, pulling the spaceship sideways with a force in
// size / distance²; the child steers to avoid them until the space station
// comes down. One simulation step is the 16 ms processTimer tick upstream.

export const LEVELS = [
  { planetFrequency: 12000, planetCount: 5 },
  { planetFrequency: 10000, planetCount: 10 },
  { planetFrequency: 8000, planetCount: 15 },
  { planetFrequency: 7000, planetCount: 20 },
  { planetFrequency: 6000, planetCount: 25 },
  { planetFrequency: 5000, planetCount: 30 },
];

export const TICK = 16;

export interface Planet {
  left: boolean;
  size: number;
  image: number;
  /** top, in pixels */
  y: number;
  /** time since it appeared, ms */
  age: number;
}

export type GravityEvent = "crash" | "win" | null;

export class Gravity {
  readonly frequency: number;
  readonly count: number;
  readonly controlSpeed: number;
  readonly shipW: number;
  readonly shipH: number;
  shipX: number;
  readonly shipY: number;
  move = 0;
  control = 0;
  force = 0;
  planet: Planet | null = null;
  planets = 0;
  time = 0;
  /** station top while it comes down, null before */
  stationY: number | null = null;
  stationTime = 0;
  over = false;

  constructor(
    readonly level: number,
    readonly width: number,
    readonly height: number,
    readonly ratio = 1,
    readonly stationH = 0,
    private readonly rnd: () => number = Math.random,
  ) {
    const l = LEVELS[level];
    this.frequency = l.planetFrequency;
    this.count = l.planetCount;
    this.controlSpeed = 0.2 * (level * 0.25 + 1);
    this.shipW = 120 * ratio;
    this.shipH = 60 * ratio;
    this.shipX = width / 2;
    this.shipY = height / 2;
    this.createPlanet();
  }

  /** -1 left, 0 none, 1 right (arrow keys or on-screen buttons). */
  steer(dir: number) {
    this.control = dir * this.controlSpeed;
  }

  private createPlanet() {
    this.planet = null;
    if (this.planets < this.count) {
      const left = Math.floor(this.rnd() * 2) === 0;
      const size = Math.max(this.rnd() * (this.width - this.shipW), this.width * 0.2);
      const image = Math.floor(this.rnd() * 2);
      this.planet = { left, size, image, y: -2 * size, age: 0 };
      this.planets++;
    } else {
      this.stationY = -this.stationH;
      this.stationTime = 0;
    }
  }

  planetX(p: Planet) {
    return p.left ? -p.size / 2 : this.width - p.size / 2;
  }

  /** One 16 ms step. */
  step(): GravityEvent {
    if (this.over) return null;
    this.time += TICK;
    const p = this.planet;
    if (p) {
      p.age += TICK;
      const from = -2 * p.size;
      const to = this.height + 2 * p.size;
      p.y = from + (to - from) * Math.min(1, p.age / this.frequency);
    }
    if (this.time >= this.frequency) {
      this.time -= this.frequency;
      if (this.stationY === null) this.createPlanet();
    }
    if (this.stationY !== null) {
      this.stationTime += TICK;
      const to = this.shipY - this.stationH / 2;
      this.stationY = -this.stationH + (to + this.stationH) * Math.min(1, this.stationTime / (this.frequency / 4));
      if (this.stationTime >= this.frequency / 4) {
        this.over = true;
        return "win";
      }
    }

    if (p && this.planet === p) {
      const cx = this.planetX(p) + p.size / 2;
      const cy = p.y + p.size / 2;
      const d2 = (cx - this.shipX) ** 2 + (cy - this.shipY) ** 2;
      const g = p.left ? -p.size / 2 : p.size / 2;
      this.force = ((g * (this.level * 0.33 + 1)) / d2) * 50 * this.ratio;
    } else this.force = 0;
    this.move += (this.control + this.force) * 0.5 * this.ratio;
    this.shipX += this.move;
    if (this.planet && this.overlaps(this.planet)) {
      this.over = true;
      this.force = 0;
      return "crash";
    }
    const margin = this.shipW / 2;
    if (this.shipX < margin) {
      this.shipX = margin;
      this.move = 0;
    } else if (this.shipX > this.width - margin) {
      this.shipX = this.width - margin;
      this.move = 0;
    }
    return null;
  }

  /** computeOverlap, with the upstream safety margins. */
  overlaps(p: Planet) {
    const sx = this.shipX - this.shipW / 2;
    const sy = this.shipY - this.shipH / 2;
    const px = this.planetX(p);
    const xo = Math.min(sx + this.shipW, px + p.size * 0.9) - Math.max(sx, px + p.size * 0.1);
    const yo = Math.min(sy + this.shipH, p.y + p.size * 0.9) - Math.max(sy, p.y + p.size * 0.1);
    return xo > this.shipW * 0.2 && yo > this.shipH * 0.2;
  }
}
