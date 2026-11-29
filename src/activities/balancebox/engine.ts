// SPDX-License-Identifier: GPL-3.0-or-later
// Pure logic of upstream src/activities/balancebox (balancebox.js and its
// QML items), with a small physics of its own instead of Box2D: the map
// cells (walls, start, door, holes, numbered contacts), the ball rolling
// with the box's tilt, damping and bounces on the walls, falling into a
// hole, pressing the contacts in order to open the door. Lengths are
// pixels of a board of `length` pixels.

export const EMPTY = 0x0000;
export const NORTH = 0x0001;
export const EAST = 0x0002;
export const SOUTH = 0x0004;
export const WEST = 0x0008;
export const START = 0x0010;
export const GOAL = 0x0020;
export const HOLE = 0x0040;
export const CONTACT = 0x0080;

export interface LevelDef {
  level: number;
  map: string[][];
  targets: number[];
}

const G = 9.81;
const BOX2D_PPM = 32;
const BOARD_M = 0.9;
const BOARD_BASE = 760;
const BOARD_PIX = 500;
export const STEP_MS = 20;
const DAMPING = 0.15;
const RESTITUTION = 0.3;
/** Box2D does not bounce below 1 m/s (b2_velocityThreshold) */
const BOUNCE_MIN = 1;
export const MAX_KEY_TILT = 5;
export const KEY_TILT_STEP = 0.5;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Contact extends Rect {
  order: number;
  label: number;
  pressed: boolean;
}

export const parseCell = (s: string | number) => (typeof s === "number" ? s : parseInt(s, 16));

export class Board {
  rows: number;
  cols: number;
  cell: number;
  wall: number;
  ballSize: number;
  walls: Rect[] = [];
  holes: Rect[] = [];
  contacts: Contact[] = [];
  goal: Rect | null = null;
  ball = { x: 0, y: 0, vx: 0, vy: 0 };
  goalUnlocked = true;
  lastContact = 0;
  finished: "won" | "lost" | null = null;
  /** px per metre, as balancebox.js computes it */
  ppm: number;
  private acc = 0;

  constructor(
    public level: LevelDef,
    public length: number,
  ) {
    const map = level.map.map((r) => r.map(parseCell));
    this.rows = map.length;
    this.cols = map[0].length;
    this.cell = length / Math.min(this.rows, this.cols);
    this.wall = this.cell * 0.2;
    this.ballSize = this.cell - 2 * this.wall;
    this.ppm = ((length / BOARD_BASE) * BOARD_PIX) / BOARD_M;
    const { cell, wall } = this;
    // the box's own sides
    this.walls.push(
      { x: length - wall / 2, y: -wall / 2, w: wall, h: length + wall },
      { x: -wall / 2, y: length - wall / 2, w: length + wall, h: wall },
      { x: -wall / 2, y: -wall / 2, w: length + wall, h: wall },
      { x: -wall / 2, y: -wall / 2, w: wall, h: length + wall },
    );
    for (let row = 0; row < this.rows; row++)
      for (let col = 0; col < this.cols; col++) {
        const c = map[row][col];
        const x = col * cell;
        const y = row * cell;
        const order = (c & 0xff00) >> 8;
        if (c & NORTH) this.walls.push({ x: x - wall / 2, y: y - wall / 2, w: cell + wall, h: wall });
        if (c & SOUTH) this.walls.push({ x: x - wall / 2, y: y + cell - wall / 2, w: cell + wall, h: wall });
        if (c & EAST) this.walls.push({ x: x + cell - wall / 2, y: y - wall / 2, w: wall, h: cell + wall });
        if (c & WEST) this.walls.push({ x: x - wall / 2, y: y - wall / 2, w: wall, h: cell + wall });
        if (c & START) this.ball = { x: x + wall, y: y + wall, vx: 0, vy: 0 };
        if (c & GOAL) this.goal = { x: x + wall / 2, y: y + wall / 2, w: cell - wall, h: cell - wall };
        if (c & HOLE) this.holes.push({ x: x + wall, y: y + wall, w: this.ballSize, h: this.ballSize });
        if (order > 0) {
          this.goalUnlocked = false;
          this.contacts.push({ x: x + wall / 2, y: y + wall / 2, w: cell - wall, h: cell - wall, order, label: level.targets[order - 1], pressed: false });
        }
      }
  }

  /** moveBall every 20 ms, then the physics; returns what happened. */
  step(ms: number, tiltX: number, tiltY: number): Array<"contact" | "unlocked" | "won" | "lost"> {
    const events: Array<"contact" | "unlocked" | "won" | "lost"> = [];
    if (this.finished) return events;
    this.acc += ms;
    while (this.acc >= STEP_MS && !this.finished) {
      this.acc -= STEP_MS;
      const dt = STEP_MS / 1000;
      // velocities in px/s: Box2D's m/s × 32, and vFactor = ppm / 32
      const sin = (d: number) => Math.sin((d / 180) * Math.PI);
      this.ball.vx += G * dt * sin(tiltY) * this.ppm;
      this.ball.vy += G * dt * sin(tiltX) * this.ppm;
      const damp = 1 / (1 + dt * DAMPING);
      this.ball.vx *= damp;
      this.ball.vy *= damp;
      this.integrate(dt);
      events.push(...this.checkContacts());
    }
    return events;
  }

  private integrate(dt: number) {
    const r = this.ballSize / 2;
    const n = Math.max(1, Math.ceil((Math.hypot(this.ball.vx, this.ball.vy) * dt) / (this.wall / 3)));
    for (let i = 0; i < n; i++) {
      this.ball.x += (this.ball.vx * dt) / n;
      this.ball.y += (this.ball.vy * dt) / n;
      for (const w of this.walls) {
        const cx = this.ball.x + r;
        const cy = this.ball.y + r;
        const px = Math.max(w.x, Math.min(cx, w.x + w.w));
        const py = Math.max(w.y, Math.min(cy, w.y + w.h));
        let dx = cx - px;
        let dy = cy - py;
        const d = Math.hypot(dx, dy);
        if (d >= r) continue;
        if (d === 0) {
          // centre inside the wall: push out along the shortest side
          const left = cx - w.x;
          const right = w.x + w.w - cx;
          const top = cy - w.y;
          const bottom = w.y + w.h - cy;
          const m = Math.min(left, right, top, bottom);
          dx = m === left ? -1 : m === right ? 1 : 0;
          dy = m === top ? -1 : m === bottom ? 1 : 0;
        } else {
          dx /= d;
          dy /= d;
        }
        const push = r - d;
        this.ball.x += dx * push;
        this.ball.y += dy * push;
        const vn = this.ball.vx * dx + this.ball.vy * dy;
        if (vn < 0) {
          const bounce = -vn > BOUNCE_MIN * BOX2D_PPM ? RESTITUTION : 0;
          this.ball.vx -= (1 + bounce) * vn * dx;
          this.ball.vy -= (1 + bounce) * vn * dy;
        }
      }
    }
  }

  /** checkBallContacts: the ball's corner within half a ball of an item's. */
  private near(item: Rect) {
    const h = this.ballSize / 2;
    return this.ball.x > item.x - h && this.ball.x < item.x + h && this.ball.y > item.y - h && this.ball.y < item.y + h;
  }

  private checkContacts(): Array<"contact" | "unlocked" | "won" | "lost"> {
    const out: Array<"contact" | "unlocked" | "won" | "lost"> = [];
    for (const h of this.holes)
      if (this.near(h)) {
        this.finish("lost", h.x, h.y);
        return ["lost"];
      }
    for (const c of this.contacts)
      if (this.near(c) && !c.pressed && c.order === this.lastContact + 1) {
        c.pressed = true;
        this.lastContact = c.order;
        if (this.lastContact === this.contacts.length) {
          this.goalUnlocked = true;
          out.push("unlocked");
        } else out.push("contact");
      }
    if (this.goal && this.goalUnlocked && this.near(this.goal)) {
      const off = (this.cell - this.wall - this.ballSize) / 2;
      this.finish("won", this.goal.x + off, this.goal.y + off);
      out.push("won");
    }
    return out;
  }

  private finish(result: "won" | "lost", x: number, y: number) {
    this.finished = result;
    this.ball = { x, y, vx: 0, vy: 0 };
  }
}

/** keyboardHandler: tilting toward a held arrow, or back to level. */
export function keyTilt(t: { x: number; y: number }, key: string | null): { x: number; y: number } {
  let { x, y } = t;
  const s = KEY_TILT_STEP;
  if (key === "ArrowLeft") y = Math.max(-MAX_KEY_TILT, y - s);
  else if (key === "ArrowRight") y = Math.min(MAX_KEY_TILT, y + s);
  else if (key === "ArrowUp") x = Math.max(-MAX_KEY_TILT, x - s);
  else if (key === "ArrowDown") x = Math.min(MAX_KEY_TILT, x + s);
  else {
    y = y < 0 ? Math.min(y + s, 0) : Math.max(y - s, 0);
    x = x < 0 ? Math.min(x + s, 0) : Math.max(x - s, 0);
  }
  return { x, y };
}
