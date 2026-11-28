// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/gnumch-equality/gnumch-equality.js and the
// movement rules of Creature.qml, Monster.qml and the five monsters (no DOM).
// Shared by gnumch-equality, gnumch-inequality, gnumch-factors,
// gnumch-multiples and gnumch-primes.

export type GnumchType = "equality" | "inequality" | "factors" | "multiples" | "primes";
export type Operator = " + " | " - " | " * " | " / ";

export interface GnumchDataset {
  goal: number;
  operator: Operator;
  spawnMonsters: boolean;
}

export interface Cell {
  number1: number;
  number2: number; // -1 when there is no second term
  show: boolean;
}

type Rand = () => number;

export const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23];
const FACTOR_GOALS = [4, 6, 8, 10, 12, 15, 18, 20];
/** Levels of the activities without datasets (factors, multiples, primes). */
export const BUILTIN_LEVELS = 8;
export const SIZE = 6;
export const CELLS = SIZE * SIZE;

/** Everything that defines a level. */
export interface Level {
  type: GnumchType;
  goal: number;
  operator: Operator | "";
  withMonsters: boolean;
  /** Level index: the kinds of monsters allowed depend on it. */
  index: number;
}

export function makeLevel(type: GnumchType, index: number, dataset?: GnumchDataset): Level {
  if (dataset) return { type, goal: dataset.goal, operator: dataset.operator, withMonsters: dataset.spawnMonsters, index };
  const goal = type === "multiples" ? index + 2 : type === "factors" ? FACTOR_GOALS[index] : PRIMES[index + 1] + 1;
  return { type, goal, operator: "", withMonsters: index !== 0, index };
}

// ---------------------------------------------------------------- numbers

function genNumber(goal: number, rand: Rand): number {
  if (rand() < 0.5) return goal;
  const sign = rand() < 0.5 ? -1 : 1;
  return goal + sign * Math.floor(rand() * (goal - 1) + 1);
}

function genMultiple(goal: number, rand: Rand): number {
  const n = goal * Math.floor(rand() * 6 + 1);
  return rand() < 0.5 ? n : n - 1;
}

function pick<T>(list: T[], rand: Rand): T {
  return list[Math.floor(rand() * list.length)];
}

function genFactor(goal: number, rand: Rand): number {
  const good: number[] = [];
  const bad: number[] = [];
  for (let d = 1; d <= goal; d++) (goal % d === 0 ? good : bad).push(d);
  return rand() < 0.5 || !bad.length ? pick(good, rand) : pick(bad, rand);
}

function genPrime(goal: number, rand: Rand): number {
  const badNumbers = [1, 4, 6, 8, 9, 10, 12, 14, 15, 16, 18, 20, 21, 22];
  if (rand() < 0.5) return pick(PRIMES.filter((p) => p <= goal), rand);
  return pick(badNumbers.filter((b) => b <= goal), rand);
}

function split(op: Operator, term: number, goal: number, rand: Rand): [number, number] {
  switch (op) {
    case " + ": {
      const odd = term % 2;
      let a = Math.floor(term / 2);
      let b = a + odd;
      const shift = Math.floor(rand() * a);
      a += shift;
      b -= shift;
      return rand() < 0.5 ? [a, b] : [b, a];
    }
    case " - ": {
      const shift = Math.floor(rand() * (term + 1));
      return [term + shift, shift];
    }
    case " * ": {
      // Like upstream: factors of the goal no larger than the term.
      const factors: number[] = [];
      for (let d = 1; d <= term; d++) if (goal % d === 0) factors.push(d);
      const a = pick(factors, rand);
      const b = Math.floor(term / a);
      return rand() < 0.5 ? [a, b] : [b, a];
    }
    case " / ": {
      const a = term * Math.floor(rand() * 6 + 1);
      return [a, a / term];
    }
  }
}

export function genCell(level: Level, rand: Rand = Math.random): Cell {
  const g = level.goal;
  switch (level.type) {
    case "equality":
    case "inequality": {
      const [number1, number2] = split(level.operator as Operator, genNumber(g, rand), g, rand);
      return { number1, number2, show: true };
    }
    case "primes":
      return { number1: genPrime(g, rand), number2: -1, show: true };
    case "factors":
      return { number1: genFactor(g, rand), number2: -1, show: true };
    case "multiples":
      return { number1: genMultiple(g, rand), number2: -1, show: true };
  }
}

export function evaluate(op: Operator, a: number, b: number): number {
  switch (op) {
    case " + ":
      return a + b;
    case " - ":
      return a - b;
    case " * ":
      return a * b;
    case " / ":
      return a / b;
  }
}

export function isCorrect(level: Level, cell: Cell): boolean {
  switch (level.type) {
    case "equality":
      return evaluate(level.operator as Operator, cell.number1, cell.number2) === level.goal;
    case "inequality":
      return evaluate(level.operator as Operator, cell.number1, cell.number2) !== level.goal;
    case "multiples":
      return (cell.number1 / level.goal) % 1 === 0;
    case "factors":
      return (level.goal / cell.number1) % 1 === 0;
    case "primes":
      return PRIMES.includes(cell.number1);
  }
}

export function levelDone(level: Level, cells: Cell[]): boolean {
  return !cells.some((c) => c.show && isCorrect(level, c));
}

// ---------------------------------------------------------------- moving

export const RIGHT = 0;
export const LEFT = 1;
export const DOWN = 2;
export const UP = 3;
export type Direction = 0 | 1 | 2 | 3;

/** hasReachLimit upstream. */
export function atEdge(index: number, d: Direction): boolean {
  switch (d) {
    case RIGHT:
      return (index + 1) % SIZE === 0;
    case LEFT:
      return index % SIZE === 0;
    case DOWN:
      return index >= CELLS - SIZE;
    case UP:
      return index < SIZE;
  }
}

/** movementOn upstream. */
export function step(index: number, d: Direction): number {
  const vertical = Math.floor(d / 2);
  const sign = d % 2 === 0 ? 1 : -1;
  return index + sign * (1 + (SIZE - 1) * vertical);
}

export type MonsterKind = "reggie" | "diaper" | "eater" | "fraidy" | "smarty";

/** genMonster upstream: more kinds of monsters on later levels. */
export function genMonsterKind(levelIndex: number, rand: Rand = Math.random): MonsterKind {
  const kinds: MonsterKind[] = ["reggie", "diaper", "eater", "fraidy", "smarty", "reggie"];
  return kinds[Math.floor(rand() * (levelIndex % 7))] ?? "reggie";
}

/** genPosition upstream: a cell on the side the monster comes from. */
export function spawnIndex(d: Direction, rand: Rand = Math.random): number {
  const r = Math.round(rand() * 5);
  switch (d) {
    case RIGHT:
      return r * SIZE; // enters on the left, walks right
    case UP:
      return CELLS - SIZE + r;
    case LEFT:
      return r * SIZE + SIZE - 1;
    case DOWN:
      return r;
  }
}

/** genTime upstream: 3 to 12 seconds between monsters. */
export function spawnDelay(rand: Rand = Math.random): number {
  return Math.floor(rand() * 10 + 3) * 1000;
}

export interface Monster {
  kind: MonsterKind;
  index: number;
  direction: Direction;
  firstDirection: Direction;
  /** Walked off the board: about to disappear. */
  leaving: boolean;
}

export function spawnMonster(levelIndex: number, rand: Rand = Math.random): Monster {
  let direction = Math.floor(rand() * 4) as Direction;
  const index = spawnIndex(direction, rand);
  const kind = genMonsterKind(levelIndex, rand);
  const firstDirection = direction;
  if (kind === "fraidy") {
    // Fraidy.qml onOpacityChanged: turns once when appearing.
    direction = (((direction + (rand() < 0.5 ? 1 : -1)) % 4) + 4) % 4 as Direction;
  }
  return { kind, index, direction, firstDirection, leaving: false };
}

/**
 * Chooses the direction of a monster before its next move, after it arrived
 * on a cell (onMovingOnChanged of each monster upstream).
 */
export function turn(m: Monster, muncherIndex: number, rand: Rand = Math.random): void {
  switch (m.kind) {
    case "diaper":
      if (rand() > 0.5) m.direction = Math.floor(rand() * 4) as Direction;
      break;
    case "fraidy":
      if (rand() > 0.5) m.direction = (m.firstDirection % 2 === 0 ? m.firstDirection + 1 : m.firstDirection - 1) as Direction;
      break;
    case "smarty": {
      const h = (muncherIndex % SIZE) - (m.index % SIZE);
      const v = Math.floor(muncherIndex / SIZE) - Math.floor(m.index / SIZE);
      if (h === 0 && v === 0) break;
      if (Math.abs(h) >= Math.abs(v)) m.direction = h > 0 ? RIGHT : LEFT;
      else m.direction = v > 0 ? DOWN : UP;
      break;
    }
  }
}

/** Moves one cell, or leaves the board at an edge (timerMove in Monster.qml). */
export function moveMonster(m: Monster): void {
  if (atEdge(m.index, m.direction)) m.leaving = true;
  else m.index = step(m.index, m.direction);
}

// --------------------------------------------------------------- warnings

export function divisors(n: number, from = 2, to = n - 1): number[] {
  const out: number[] = [];
  for (let d = from; d <= to; d++) if (n % d === 0) out.push(d);
  return out;
}
