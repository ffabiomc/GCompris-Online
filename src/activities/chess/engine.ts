// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/chess/chess.js (no DOM), on top of the same
// p4wn engine. Shared by chess, chess_partyend and chess_2players.

import { shuffle } from "../../core/core";
import * as P4 from "./p4wn.js";
import type { P4Move, P4State } from "./p4wn.js";

export const INITIAL = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 1 1";

/** Board square, 0 = a1 … 7 = h1, 56 = a8 (upstream "view position"). */
export type Square = number;

export const toEngine = (pos: Square) => (Math.floor(pos / 8) + 2) * 10 + (pos % 8) + 1;
export const toView = (pos: number): Square => pos - 21 - Math.floor((pos - 20) / 10) * 2;

const NAMES: Record<number, string> = { 2: "wp", 3: "bp", 4: "wr", 5: "br", 6: "wn", 7: "bn", 8: "wb", 9: "bb", 10: "wk", 11: "bk", 12: "wq", 13: "bq" };

export type Status =
  | { kind: "turn"; black: boolean }
  | { kind: "check"; byWhite: boolean }
  | { kind: "mate"; whiteWins: boolean }
  | { kind: "draw" }
  | { kind: "invalid" };

export function statusOf(move: P4Move | undefined, blackToPlay: boolean): Status {
  const turn: Status = { kind: "turn", black: blackToPlay };
  if (!move) return turn;
  const CM = P4.P4_MOVE_FLAG_CHECK | P4.P4_MOVE_FLAG_MATE;
  if ((move.flags & CM) === CM) return { kind: "mate", whiteWins: blackToPlay };
  if ((move.flags & P4.P4_MOVE_FLAG_MATE) === P4.P4_MOVE_FLAG_MATE || (move.flags & P4.P4_MOVE_FLAG_DRAW) === P4.P4_MOVE_FLAG_DRAW) return { kind: "draw" };
  if ((move.flags & P4.P4_MOVE_FLAG_CHECK) === P4.P4_MOVE_FLAG_CHECK) return { kind: "check", byWhite: blackToPlay };
  if (move.flags === P4.P4_MOVE_ILLEGAL) return { kind: "invalid" };
  return turn;
}

export class ChessGame {
  state: P4State;
  redoStack: [number, number, number][] = [];
  status: Status;
  readonly initial: Record<string, number>;

  constructor(
    readonly fen: string,
    readonly twoPlayers = false,
  ) {
    this.state = P4.p4_fen2state(fen);
    P4.p4_prepare(this.state);
    this.status = statusOf(undefined, this.blackToPlay);
    this.initial = this.counts();
  }

  get blackToPlay(): boolean {
    return this.state.to_play === 1;
  }

  get over(): boolean {
    return this.status.kind === "mate" || this.status.kind === "draw";
  }

  /** Pieces by square ("wp", "bk"…). */
  pieces(): Map<Square, string> {
    const m = new Map<Square, string>();
    const b = this.state.board;
    for (let i = 0; i < b.length; i++) if (NAMES[b[i]]) m.set(toView(i), NAMES[b[i]]);
    return m;
  }

  /** Legal targets of the piece at `from` (showPossibleMoves upstream). */
  targets(from: Square): Square[] {
    const s = this.state;
    const out: Square[] = [];
    const e = toEngine(from);
    for (const [, a, b] of P4.p4_parse(s, s.to_play, s.enpassant, 0)) {
      if (a !== e) continue;
      const mv = P4.p4_make_move(s, a, b);
      const check = P4.p4_check_check(s, s.to_play);
      P4.p4_unmake_move(s, mv);
      if (!check) out.push(toView(b));
    }
    return out;
  }

  /** Plays a move (promotion: always a queen, as upstream). */
  move(from: Square, to: Square): P4Move {
    const mv = this.state.move(toEngine(from), toEngine(to));
    this.status = statusOf(mv, this.blackToPlay);
    if (mv.ok) this.redoStack = [];
    return mv;
  }

  private play(s: number, e: number): P4Move {
    const mv = this.state.move(s, e);
    this.status = statusOf(mv, this.blackToPlay);
    return mv;
  }

  /** Tux's move: random at first, better with the level (randomMove upstream). */
  computerMove(opts: { difficultyByLevel: boolean; level: number; levelCount: number }, rand: () => number = Math.random): [Square, Square] {
    const best = (): [Square, Square] => {
      const [s, e] = this.state.findmove(3);
      this.play(s, e);
      return [toView(s), toView(e)];
    };
    if (!opts.difficultyByLevel) return best();
    // Too easy for the child: play well.
    const [white, black] = this.score();
    if (white / black < 0.7) return best();
    if (rand() < opts.level / Math.max(1, opts.levelCount - 1)) return best();
    const moves = shuffle(P4.p4_parse(this.state, this.state.to_play, this.state.enpassant, 0), rand);
    for (const [, s, e] of moves) {
      const mv = this.state.move(s, e);
      if (mv.ok) {
        this.status = statusOf(mv, this.blackToPlay);
        return [toView(s), toView(e)];
      }
    }
    return best();
  }

  get canUndo(): boolean {
    return this.state.moveno > 0 && this.state.history.length > 0 && this.state.moveno <= this.state.history.length;
  }

  /** Takes back one move (two against Tux, so that white plays again). */
  undo(): void {
    const s = this.state;
    if (s.moveno <= 0) return;
    this.redoStack.push(s.history[s.moveno - 1]);
    s.jump_to_moveno(s.moveno - 1);
    if (!this.twoPlayers && s.to_play !== 0 && s.moveno > 0) {
      this.redoStack.push(s.history[s.moveno - 1]);
      s.jump_to_moveno(s.moveno - 1);
    }
    P4.p4_prepare(s);
    this.status = statusOf(undefined, this.blackToPlay);
  }

  undoAll(): void {
    while (this.state.moveno > 0) this.undo();
  }

  redo(): void {
    const m = this.redoStack.pop();
    if (!m) return;
    this.play(m[0], m[1]);
    if (!this.twoPlayers && this.state.to_play !== 0) {
      const n = this.redoStack.pop();
      if (n) this.play(n[0], n[1]);
    }
  }

  /** Material: pawn 1, knight 3, bishop 3, rook 5, queen 9. [white, black]. */
  score(): [number, number] {
    const lut: Record<number, number> = { 2: 1, 4: 5, 6: 3, 8: 3, 12: 9 };
    let white = 0;
    let black = 0;
    for (const p of Array.from(this.state.board)) {
      const v = lut[p & 0xfe];
      if (!v) continue;
      if (p & 1) black += v;
      else white += v;
    }
    return [white, black];
  }

  private counts(): Record<string, number> {
    const c: Record<string, number> = {};
    for (const p of this.pieces().values()) c[p] = (c[p] ?? 0) + 1;
    return c;
  }

  /** Captured pieces of each colour, compared with the start position. */
  captured(): { white: string[]; black: string[] } {
    const now = this.counts();
    const out = { white: [] as string[], black: [] as string[] };
    for (const [p, n] of Object.entries(this.initial)) {
      const lost = n - (now[p] ?? 0);
      for (let i = 0; i < lost; i++) (p[0] === "w" ? out.white : out.black).push(p);
    }
    return out;
  }
}
