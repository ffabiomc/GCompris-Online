// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/clockgame/clockgame.js and the hands of
// Clockgame.qml: set the clock to the asked time.

export interface ClockLevel {
  numberOfSubLevels: number;
  useFixedHours?: boolean;
  fixedHours?: number;
  useFixedMinutes?: boolean;
  fixedMinutes?: number;
  displayMinutesHand: boolean;
  useFixedSeconds?: boolean;
  fixedSeconds?: number;
  displaySecondsHand: boolean;
  zonesVisible?: boolean;
  hoursMarksVisible?: boolean;
  hoursVisible?: boolean;
  minutesVisible?: boolean;
  noHint?: boolean;
}

export interface Time {
  h: number;
  m: number;
  s: number;
}

/** The questions already asked in the level (pastQuestions*). */
export class Questions {
  private past = { h: [] as number[], m: [] as number[], s: [] as number[] };

  constructor(private rnd: () => number = Math.random) {}

  private different(kind: "h" | "m" | "s", n: number): number {
    // Upstream loops forever once every value was asked; start again then.
    if (this.past[kind].length >= n) this.past[kind] = [];
    let v: number;
    do v = Math.floor(this.rnd() * n);
    while (this.past[kind].includes(v));
    this.past[kind].push(v);
    return v;
  }

  private other(target: number, n: number): number {
    let v: number;
    do v = Math.floor(this.rnd() * n);
    while (v === target);
    return v;
  }

  /** initQuestion: the target (h in 0–11, or 12–23 with a 24 hours clock) and the start time. */
  next(level: ClockLevel, twelveHours: boolean): { target: Time; current: Time } {
    const th = level.useFixedHours && level.fixedHours !== undefined ? level.fixedHours : this.different("h", 12) + (twelveHours ? 0 : 12);
    const target: Time = { h: th, m: 0, s: 0 };
    const current: Time = { h: this.other(th % 12, 12), m: 0, s: 0 };
    if (level.displayMinutesHand) {
      target.m = level.useFixedMinutes && level.fixedMinutes !== undefined ? level.fixedMinutes : this.different("m", 60);
      current.m = this.other(target.m, 60);
    }
    if (level.displaySecondsHand) {
      target.s = level.useFixedSeconds && level.fixedSeconds !== undefined ? level.fixedSeconds : this.different("s", 60);
      current.s = this.other(target.s, 60);
    }
    return { target, current };
  }
}

export const isRight = (current: Time, target: Time) => current.h === target.h % 12 && current.m === target.m && current.s === target.s;

/** Angles of the hands, in degrees from 12 o'clock, clockwise. */
export function handAngles(t: Time): Time {
  return { h: (360 * (t.h / 12 + t.m / 60 / 12)) % 360, m: (360 * (t.m / 60 + t.s / 3600)) % 360, s: (360 * t.s) / 60 };
}

/** Distance between two angles. */
const gap = (a: number, b: number) => Math.min(Math.abs(a - b), Math.abs(a - b - 360), Math.abs(a - b + 360));

/** onPressed: the hand closest to the angle (only the visible ones). */
export function closestHand(angle: number, t: Time, minutes: boolean, seconds: boolean): "h" | "m" | "s" {
  const a = handAngles(t);
  const dh = gap(angle, a.h);
  const dm = minutes ? gap(angle, a.m) : Infinity;
  const ds = seconds ? gap(angle, a.s) : Infinity;
  const min = Math.min(dh, dm, ds);
  return dh === min ? "h" : dm === min ? "m" : "s";
}

/** onMouseXChanged: the time after dragging a hand to the angle, with the carries. */
export function dragHand(t: Time, hand: "h" | "m" | "s", angle: number): Time {
  const n = { ...t };
  if (hand === "h") n.h = (Math.round(12 * (angle / 360 - t.m / 60 / 12)) + 12) % 12;
  else if (hand === "m") n.m = (Math.round(60 * (angle / 360 - t.s / 3600)) + 60) % 60;
  else n.s = (Math.round((60 * angle) / 360) + 60) % 60;
  if (t.s > 45 && n.s < 15) n.m = (n.m + 1) % 60;
  if (t.s < 15 && n.s > 45) n.m = (n.m + 59) % 60;
  if (t.m > 45 && n.m < 15) n.h = (n.h + 1) % 12;
  if (t.m < 15 && n.m > 45) n.h = (n.h + 11) % 12;
  return n;
}

export const pad2 = (n: number) => String(n).padStart(2, "0");
