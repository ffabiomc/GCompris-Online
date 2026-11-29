// SPDX-License-Identifier: GPL-3.0-or-later
// Pure simulation of upstream src/activities/submarine (Submarine.qml,
// BallastTank.qml, Whale.qml), without Box2D: the engine and its smoothed
// speed, the ballast tanks, the diving planes, the moving ship and whale,
// the rocks, the crown that opens the gate, and the collisions (simple
// boxes and circles as upstream's fixtures). Lengths are pixels of a W × H
// scene; velocities are in Box2D metres per second, 32 pixels each.

export const LEVELS = 10;
export const PX_PER_M = 32;
const SUB_RATIO = 127 / 297;
const SHIP_RATIO = 36 / 120;
const WHALE_RATIO = 92 / 200;

/** What a level shows (0-based, upstream tests bar.level = level + 1). */
export function levelFeatures(level: number) {
  return {
    tutorial: level < 3,
    gate: level >= 1,
    crown: level >= 2,
    rocks: level >= 2,
    ship: level >= 3,
    rock2: level >= 4,
    whale: level >= 5,
    rock1: level >= 6,
    twoTanks: level >= 6,
    randomSpace: level >= 7,
  };
}

export class Tank {
  level = 0;
  filling = false;
  flushing = false;
  static MAX = 500;
  static RATE = 100;
  private acc = 0;
  reset() {
    this.level = 0;
    this.filling = this.flushing = false;
    this.acc = 0;
  }
  /** Timers of 500 ms, running only when one of the two valves is open. */
  step(ms: number) {
    if (this.filling === this.flushing) {
      this.acc = 0;
      return;
    }
    this.acc += ms;
    while (this.acc >= 500) {
      this.acc -= 500;
      this.level = Math.max(0, Math.min(Tank.MAX, this.level + (this.filling ? Tank.RATE : -Tank.RATE)));
    }
  }
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Circle {
  cx: number;
  cy: number;
  r: number;
}

const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
function rectCircle(a: Rect, c: Circle) {
  const nx = Math.max(a.x, Math.min(c.cx, a.x + a.w));
  const ny = Math.max(a.y, Math.min(c.cy, a.y + a.h));
  return (nx - c.cx) ** 2 + (ny - c.cy) ** 2 < c.r * c.r;
}

export type Outcome = "win" | "lose" | null;

export class Submarine {
  W = 0;
  H = 0;
  features: ReturnType<typeof levelFeatures>;
  // submarine
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  finalVelocity = 0;
  wings = 0;
  angle = 0;
  hit = false;
  readonly central = new Tank();
  readonly left = new Tank();
  readonly right = new Tank();
  // others
  gateOpen = false;
  gateHeight = 0;
  crownCaptured = false;
  shipX = 0;
  shipLeft = true;
  shipHit = false;
  whaleX = 0;
  whaleLeft = true;
  whaleHit = false;
  spaceFactor = 1;
  outcome: Outcome = null;
  private smoothAcc = 0;
  private verticalAcc = 0;

  constructor(
    public level: number,
    W: number,
    H: number,
    rand = Math.random,
  ) {
    this.features = levelFeatures(level);
    this.spaceFactor = this.features.randomSpace ? 1 - rand() * 0.5 : 1;
    this.resize(W, H);
    this.reset();
  }

  // ------------------------------------------------------------ geometry
  get subW() {
    return this.W / 9;
  }
  get subH() {
    return this.subW * SUB_RATIO;
  }
  get waterLevel() {
    return this.H / 15;
  }
  get maxDepthY() {
    return this.H * 0.65;
  }
  get gateW() {
    return this.W / 18;
  }
  gateClosedHeight() {
    return (this.H * 5) / 12;
  }
  gateOpenHeight() {
    return (this.H * 5) / 36;
  }
  get crown(): Rect {
    const w = this.subW * 0.85;
    return { x: this.W * 0.5, y: this.H * 0.5, w, h: w * 0.5 };
  }
  get rock2(): Rect {
    const c = this.crown;
    const w = this.W / 6;
    const h = w * 0.48;
    return { x: c.x + c.w, y: c.y + c.h - h, w, h };
  }
  get rock1(): Rect {
    const c = this.crown;
    const w = this.W / 6;
    const h = w * 0.46;
    const space = w * this.spaceFactor;
    return { x: c.x - space - w, y: c.y + c.h - h, w, h };
  }
  get rocks(): Rect {
    const c = this.crown;
    return { x: c.x - this.W / 2, y: c.y, w: this.W, h: this.H * 0.25 };
  }
  get ship(): Rect {
    const w = this.W / 9;
    const h = w * SHIP_RATIO;
    return { x: this.shipX, y: this.waterLevel - h, w, h };
  }
  get whale(): Rect {
    const w = this.subW * 1.2;
    const h = w * WHALE_RATIO;
    const r2 = this.rock2;
    return { x: this.whaleX, y: r2.y - r2.h * 1.15, w, h };
  }
  get shipRightLimit() {
    return this.W - this.ship.w - (this.features.gate ? this.gateW : 0);
  }
  get whaleRightLimit() {
    return this.W - this.whale.w - (this.features.gate ? this.gateW : 0);
  }
  get initialY() {
    return this.waterLevel - this.subH * 0.5;
  }

  resize(W: number, H: number) {
    this.W = W;
    this.H = H;
    this.gateHeight = this.gateOpen ? this.gateOpenHeight() : this.gateClosedHeight();
    // updateOnWidthReset
    this.shipX = this.shipRightLimit;
    this.whaleX = this.whaleRightLimit;
  }

  reset() {
    this.x = 0;
    this.y = this.initialY;
    this.vx = this.vy = 0;
    this.finalVelocity = 0;
    this.wings = 0;
    this.angle = 0;
    this.hit = false;
    for (const t of [this.central, this.left, this.right]) t.reset();
    this.crownCaptured = false;
    // resetUpperGate: without a crown the gate is open from the start
    this.gateOpen = this.features.gate && !this.features.crown;
    this.gateHeight = this.gateOpen ? this.gateOpenHeight() : this.gateClosedHeight();
    this.shipX = this.shipRightLimit;
    this.shipLeft = true;
    this.shipHit = false;
    this.whaleX = this.whaleRightLimit;
    this.whaleLeft = true;
    this.whaleHit = false;
    this.outcome = null;
    this.smoothAcc = this.verticalAcc = 0;
  }

  // ------------------------------------------------------------ controls
  speedUp() {
    if (this.finalVelocity + 1 <= 5) this.finalVelocity++;
  }
  slowDown() {
    if (this.finalVelocity - 1 >= 0) this.finalVelocity--;
  }
  wingsUp() {
    this.wings = Math.min(2, this.wings + 1);
  }
  wingsDown() {
    this.wings = Math.max(-2, this.wings - 1);
  }
  get tanks() {
    return this.features.twoTanks ? [this.left, this.right] : [this.central];
  }
  get waterRatio() {
    const t = this.tanks;
    return t.reduce((s, k) => s + k.level, 0) / (Tank.MAX * t.length);
  }

  /** The submarine's two fixtures: the hull's lower half, and the periscope. */
  subBoxes(): Rect[] {
    const { x, y, subW: w, subH: h } = this;
    return [
      { x, y: y + h * 0.5, w, h: h * 0.5 },
      { x: x + w * 0.5, y, w: w * 0.25, h },
    ];
  }

  // ---------------------------------------------------------- simulation
  /** changeVerticalVelocity, every 50 ms. */
  private updateVertical() {
    let target: number;
    if (this.y > 0 && this.vx > 0 && this.wings !== 0) {
      const m = { 1: 0.6, 2: 0.8, [-1]: 0.2, [-2]: 0.1 }[this.wings]!;
      target = m * this.maxDepthY;
    } else {
      target = this.waterRatio * this.maxDepthY * 0.45;
      if (this.features.twoTanks) this.angle = ((this.right.level - this.left.level) / Tank.MAX) * 15;
    }
    const depth = this.y <= this.initialY && target === 0 ? 0 : target - this.y;
    this.vy = 10 * (depth / this.W);
  }

  /** One step of `ms` milliseconds (the view calls it at 60 Hz). */
  step(ms: number): Outcome {
    if (this.outcome) return this.outcome;
    for (const t of [this.central, this.left, this.right]) t.step(ms);
    // smoothHorizontalVelocity: ±0.1 every 100 ms toward the engine speed
    this.smoothAcc += ms;
    while (this.smoothAcc >= 100) {
      this.smoothAcc -= 100;
      if (this.vx < this.finalVelocity) this.vx = Math.min(this.finalVelocity, this.vx + 0.1);
      else if (this.vx > this.finalVelocity) this.vx = this.vx - 0.1 <= this.finalVelocity ? this.finalVelocity : this.vx - 0.1;
    }
    this.verticalAcc += ms;
    while (this.verticalAcc >= 50) {
      this.verticalAcc -= 50;
      this.updateVertical();
    }
    const s = ms / 1000;
    this.x += this.vx * PX_PER_M * s;
    this.y += this.vy * PX_PER_M * s;
    // the gate's height is animated over a second
    const gateTarget = this.gateOpen ? this.gateOpenHeight() : this.gateClosedHeight();
    const gStep = ((this.gateClosedHeight() - this.gateOpenHeight()) * ms) / 1000;
    this.gateHeight += Math.max(-gStep, Math.min(gStep, gateTarget - this.gateHeight));
    // ship and whale go to and fro at 1 m/s
    if (this.features.ship && !this.shipHit) {
      this.shipX += (this.shipLeft ? -1 : 1) * PX_PER_M * s;
      if (this.shipX <= 0) this.shipLeft = false;
      else if (this.shipX >= this.shipRightLimit) this.shipLeft = true;
    }
    if (this.features.whale && !this.whaleHit) {
      this.whaleX += (this.whaleLeft ? -1 : 1) * PX_PER_M * s;
      if (this.whaleX <= 0) this.whaleLeft = false;
      else if (this.whaleX >= this.whaleRightLimit) this.whaleLeft = true;
    }
    if (this.x >= this.W) return (this.outcome = "win");
    return this.collide();
  }

  private collide(): Outcome {
    const boxes = this.subBoxes();
    const any = (r: Rect) => boxes.some((b) => overlap(b, r));
    const f = this.features;
    if (f.crown && !this.crownCaptured && any(this.crown)) {
      this.crownCaptured = true;
      this.gateOpen = true;
    }
    const lose = (): Outcome => {
      this.hit = true;
      return (this.outcome = "lose");
    };
    if (any({ x: 0, y: this.maxDepthY, w: this.W, h: 10 })) return lose();
    if (f.gate) {
      const gx = this.W - this.gateW;
      if (any({ x: gx, y: 0, w: this.gateW, h: this.gateHeight })) return lose();
      if (any({ x: gx, y: this.gateClosedHeight(), w: this.gateW, h: this.H })) return lose();
    }
    if (f.ship && any(this.ship)) {
      this.shipHit = true;
      return lose();
    }
    if (f.whale) {
      const w = this.whale;
      if (any({ x: w.x, y: w.y + w.h * 0.1, w: w.w * 0.7, h: w.h * 0.8 })) {
        this.whaleHit = true;
        return lose();
      }
    }
    if (f.rock2) {
      const r = this.rock2;
      if (any({ x: r.x + r.w / 8, y: r.y + r.h / 12, w: r.w / 1.2, h: r.h / 1.5 })) return lose();
    }
    if (f.rock1) {
      const r = this.rock1;
      const circles: Circle[] = [
        { cx: r.x + r.w / 10 + r.w / 4, cy: r.y + r.w / 4, r: r.w / 4 },
        { cx: r.x + r.w / 1.6 + r.w / 6, cy: r.y + r.h / 4 + r.w / 6, r: r.w / 6 },
      ];
      if (circles.some((c) => boxes.some((b) => rectCircle(b, c)))) return lose();
    }
    return null;
  }
}
