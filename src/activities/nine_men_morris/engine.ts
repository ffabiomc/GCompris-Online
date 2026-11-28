// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/nine_men_morris/nine_men_morris.js:
// 9 pieces each are placed on the 24 points, then moved to an adjacent point
// (or anywhere, "flying", with 3 pieces left). A mill (3 in a line) removes
// an opponent piece not in a mill, unless all of them are in mills. A player
// left with fewer than 3 pieces, or who cannot move, loses.

export type Player = 1 | 2;
export type Cell = 0 | Player;

/** Point positions (x, y in 0…1, y going down) as upstream's drag points. */
export const POINTS: [number, number][] = [
  [0.05, 0.95], [0.5, 0.95], [0.95, 0.95],
  [0.2, 0.8], [0.5, 0.8], [0.8, 0.8],
  [0.35, 0.65], [0.5, 0.65], [0.65, 0.65],
  [0.05, 0.5], [0.2, 0.5], [0.35, 0.5], [0.65, 0.5], [0.8, 0.5], [0.95, 0.5],
  [0.35, 0.35], [0.5, 0.35], [0.65, 0.35],
  [0.2, 0.2], [0.5, 0.2], [0.8, 0.2],
  [0.05, 0.05], [0.5, 0.05], [0.95, 0.05],
];

/** The 16 mills: 8 rows of points, 8 columns. */
export const MILLS: [number, number, number][] = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11], [12, 13, 14], [15, 16, 17], [18, 19, 20], [21, 22, 23],
  [0, 9, 21], [3, 10, 18], [6, 11, 15], [1, 4, 7], [16, 19, 22], [8, 12, 17], [5, 13, 20], [2, 14, 23],
];

/** Adjacent points: consecutive points of a mill. */
export const NEIGHBOURS: number[][] = POINTS.map(() => []);
for (const [a, b, c] of MILLS) {
  NEIGHBOURS[a].push(b);
  NEIGHBOURS[b].push(a, c);
  NEIGHBOURS[c].push(b);
}

export const PIECES = 9;

/** One whole turn: a placement (from = -1) or a move, then maybe a removal. */
export interface Move {
  from: number;
  to: number;
  remove: number;
}

export class Morris {
  board: Cell[] = Array(24).fill(0);
  hand: [number, number, number] = [0, PIECES, PIECES];
  toPlay: Player;
  /** Set after a mill: the current player must remove a piece. */
  removing = false;
  winner: Player | 0 = 0;

  constructor(starter: Player = 1) {
    this.toPlay = starter;
  }

  clone(): Morris {
    const m = new Morris(this.toPlay);
    m.board = this.board.slice();
    m.hand = [0, this.hand[1], this.hand[2]];
    m.removing = this.removing;
    m.winner = this.winner;
    return m;
  }

  get over(): boolean {
    return this.winner !== 0;
  }

  onBoard(p: Player): number {
    let n = 0;
    for (const c of this.board) if (c === p) n++;
    return n;
  }

  placing(p: Player = this.toPlay): boolean {
    return this.hand[p] > 0;
  }

  canFly(p: Player = this.toPlay): boolean {
    return this.hand[p] === 0 && this.onBoard(p) === 3;
  }

  inMill(i: number, p: Cell = this.board[i]): boolean {
    if (!p) return false;
    return MILLS.some((m) => m.includes(i) && m.every((j) => j === i || this.board[j] === p));
  }

  /** Points where `from` (a piece of the current player) can go. */
  targets(from: number): number[] {
    if (this.over || this.removing || this.placing() || this.board[from] !== this.toPlay) return [];
    if (this.canFly()) return this.empties();
    return NEIGHBOURS[from].filter((j) => this.board[j] === 0);
  }

  empties(): number[] {
    const r: number[] = [];
    this.board.forEach((c, i) => c === 0 && r.push(i));
    return r;
  }

  /** Opponent pieces that may be removed after a mill. */
  removable(p: Player = this.toPlay): number[] {
    const o = other(p);
    const theirs: number[] = [];
    this.board.forEach((c, i) => c === o && theirs.push(i));
    const free = theirs.filter((i) => !this.inMill(i));
    return free.length ? free : theirs;
  }

  /** Movable pieces of the current player (moving phase). */
  movable(p: Player = this.toPlay): number[] {
    const r: number[] = [];
    this.board.forEach((c, i) => {
      if (c !== p) return;
      if ((this.hand[p] === 0 && this.onBoard(p) === 3) || NEIGHBOURS[i].some((j) => this.board[j] === 0)) r.push(i);
    });
    return r;
  }

  /** Places a piece; returns whether it formed a mill. */
  place(i: number): boolean {
    if (this.over || this.removing || !this.placing() || this.board[i] !== 0) throw new Error("invalid placement");
    this.board[i] = this.toPlay;
    this.hand[this.toPlay]--;
    return this.after(i);
  }

  /** Moves a piece; returns whether it formed a mill. */
  move(from: number, to: number): boolean {
    if (!this.targets(from).includes(to)) throw new Error("invalid move");
    this.board[from] = 0;
    this.board[to] = this.toPlay;
    return this.after(to);
  }

  remove(i: number): void {
    if (!this.removing || !this.removable().includes(i)) throw new Error("invalid removal");
    this.board[i] = 0;
    this.removing = false;
    this.endTurn();
  }

  private after(i: number): boolean {
    if (this.inMill(i) && this.removable().length) {
      this.removing = true;
      return true;
    }
    this.endTurn();
    return false;
  }

  private endTurn() {
    const o = other(this.toPlay);
    this.toPlay = o;
    if (this.onBoard(o) + this.hand[o] < 3) this.winner = other(o);
    else if (!this.placing(o) && this.movable(o).length === 0) this.winner = other(o);
  }

  /** Every whole turn for the current player. */
  moves(): Move[] {
    if (this.over) return [];
    const steps: [number, number][] = [];
    if (this.placing()) for (const to of this.empties()) steps.push([-1, to]);
    else for (const from of this.movable()) for (const to of this.targets(from)) steps.push([from, to]);
    const r: Move[] = [];
    for (const [from, to] of steps) {
      const g = this.clone();
      const mill = from < 0 ? g.place(to) : g.move(from, to);
      if (mill) for (const x of g.removable()) r.push({ from, to, remove: x });
      else r.push({ from, to, remove: -1 });
    }
    return r;
  }

  apply(m: Move): void {
    const mill = m.from < 0 ? this.place(m.to) : this.move(m.from, m.to);
    if (mill) this.remove(m.remove);
  }
}

export function other(p: Player): Player {
  return p === 1 ? 2 : 1;
}

export const LEVELS = 6;

/** Heuristic value of a position for p, the player to move: their own
 * almost-complete mills are about to close, the opponent's are not yet. */
function evaluate(g: Morris, p: Player): number {
  if (g.winner) return g.winner === p ? 10000 : -10000;
  const o = other(p);
  const material = (g.onBoard(p) + g.hand[p] - g.onBoard(o) - g.hand[o]) * 100;
  let open = 0;
  for (const m of MILLS) {
    const cs = m.map((i) => g.board[i]);
    const mine = cs.filter((c) => c === p).length;
    const theirs = cs.filter((c) => c === o).length;
    if (mine === 2 && theirs === 0) open += g.toPlay === p ? 60 : 10;
    if (theirs === 2 && mine === 0) open -= g.toPlay === p ? 10 : 60;
    if (mine === 3) open += 5;
    if (theirs === 3) open -= 5;
  }
  const mobility = g.placing(p) || g.placing(o) ? 0 : g.movable(p).length - g.movable(o).length;
  return material + open + mobility * 3;
}

function search(g: Morris, depth: number, alpha: number, beta: number): number {
  if (depth === 0 || g.over) return evaluate(g, g.toPlay);
  const ms = g.moves();
  for (const m of ms) {
    const n = g.clone();
    n.apply(m);
    const v = -search(n, depth - 1, -beta, -alpha);
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return alpha;
}

function pick<T>(xs: T[], rnd: () => number): T {
  return xs[Math.floor(rnd() * xs.length)];
}

/**
 * Tux's turn. Upstream's heuristics get stronger with the level; here:
 * level 0 plays at random, 1 completes its mills, 2 also blocks the child's
 * mills, 3–5 look 1–3 turns ahead.
 */
export function tuxMove(g: Morris, level: number, rnd: () => number = Math.random): Move {
  const ms = g.moves();
  if (level <= 2) {
    const millMoves = ms.filter((m) => m.remove >= 0);
    if (level >= 1 && millMoves.length) return pick(millMoves, rnd);
    if (level >= 2) {
      const o = other(g.toPlay);
      // Points where the child would close a mill next turn.
      const threats = new Set<number>();
      for (const m of MILLS) {
        const cs = m.map((i) => g.board[i]);
        if (cs.filter((c) => c === o).length === 2 && cs.includes(0)) threats.add(m[cs.indexOf(0)]);
      }
      const blocks = ms.filter((m) => threats.has(m.to));
      if (blocks.length) return pick(blocks, rnd);
    }
    return pick(ms, rnd);
  }
  const depth = level - 2;
  let best = -Infinity;
  let bestMoves: Move[] = [];
  for (const m of ms) {
    const n = g.clone();
    n.apply(m);
    const v = -search(n, depth - 1, -Infinity, -best + 1);
    if (v > best) {
      best = v;
      bestMoves = [m];
    } else if (v === best) bestMoves.push(m);
  }
  return pick(bestMoves, rnd);
}
