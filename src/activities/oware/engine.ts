// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/oware/oware.js (no DOM): abapa rules —
// sow anticlockwise skipping the starting pit, capture 2s and 3s backwards
// on the opponent's side, unless that would take all their seeds; a player
// must feed an opponent who has none; 25 seeds win.

export type Side = 1 | 2;
export interface Pos {
  player: Side;
  index: number;
}

export interface MoveResult {
  /** Pits receiving a seed, in order. */
  sown: Pos[];
  /** Pits captured, in order. */
  captured: Pos[];
}

export class Oware {
  pits: Record<Side, number[]> = { 1: Array(6).fill(4), 2: Array(6).fill(4) };
  score: Record<Side, number> = { 1: 0, 2: 0 };
  over = false;

  constructor(public turn: Side = 1) {}

  static next({ player, index }: Pos): Pos {
    // nextAntiClockwise upstream: row 1 goes down to 0, row 2 up to 5.
    if (player === 1) return index === 0 ? { player: 2, index: 0 } : { player: 1, index: index - 1 };
    return index === 5 ? { player: 1, index: 5 } : { player: 2, index: index + 1 };
  }

  static previous({ player, index }: Pos): Pos {
    if (player === 1) return index === 5 ? { player: 2, index: 5 } : { player: 1, index: index + 1 };
    return index === 0 ? { player: 1, index: 0 } : { player: 2, index: index - 1 };
  }

  get(p: Pos): number {
    return this.pits[p.player][p.index];
  }

  private row(side: Side): number {
    return this.pits[side].reduce((s, x) => s + x, 0);
  }

  isValid(side: Side, index: number): boolean {
    const seeds = this.pits[side][index];
    if (seeds === 0) return false;
    const other: Side = side === 1 ? 2 : 1;
    if (this.row(other) > 0) return true;
    // The opponent has no seed: the move must reach their side.
    const toEdge = side === 1 ? index : 5 - index;
    return seeds - toEdge > 0;
  }

  validMoves(side: Side): number[] {
    return [0, 1, 2, 3, 4, 5].filter((i) => this.isValid(side, i));
  }

  play(index: number): MoveResult | null {
    const side = this.turn;
    if (this.over || !this.isValid(side, index)) return null;
    const base: Pos = { player: side, index };
    let hand = this.pits[side][index];
    this.pits[side][index] = 0;
    let pos = base;
    const sown: Pos[] = [];
    while (hand > 0) {
      pos = Oware.next(pos);
      if (pos.player === base.player && pos.index === base.index) pos = Oware.next(pos);
      this.pits[pos.player][pos.index]++;
      sown.push(pos);
      hand--;
    }
    const captured: Pos[] = [];
    if (this.captureAllowed(pos, side)) {
      let p = pos;
      while (p.player !== side && (this.get(p) === 2 || this.get(p) === 3)) {
        this.score[side] += this.get(p);
        this.pits[p.player][p.index] = 0;
        captured.push(p);
        p = Oware.previous(p);
      }
    }
    this.switchTurn();
    return { sown, captured };
  }

  /** isCaptureAllowed upstream: a capture must leave the opponent some seeds. */
  private captureAllowed(last: Pos, side: Side): boolean {
    if (last.player === side) return false;
    let remaining = 0;
    let p = last;
    while (p.player !== side && (this.get(p) === 2 || this.get(p) === 3)) p = Oware.previous(p);
    while (p.player !== side) {
      remaining += this.get(p);
      p = Oware.previous(p);
    }
    p = Oware.next(last);
    while (p.player !== side) {
      remaining += this.get(p);
      p = Oware.next(p);
    }
    return remaining > 0;
  }

  private switchTurn(): void {
    if (this.checkWin()) return;
    this.turn = this.turn === 1 ? 2 : 1;
    // No valid move: each player takes the seeds of their own row.
    if (this.validMoves(this.turn).length === 0) {
      for (const s of [1, 2] as Side[]) {
        this.score[s] += this.row(s);
        this.pits[s].fill(0);
      }
      this.checkWin();
      this.over = true;
    }
  }

  private checkWin(): boolean {
    if (this.score[1] >= 25 || this.score[2] >= 25 || (this.score[1] === 24 && this.score[2] === 24)) this.over = true;
    return this.over;
  }

  /** 0 for a draw. */
  get winner(): Side | 0 {
    if (this.score[1] === this.score[2]) return 0;
    return this.score[1] > this.score[2] ? 1 : 2;
  }
}
