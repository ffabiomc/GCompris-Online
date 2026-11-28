// SPDX-License-Identifier: GPL-3.0-or-later
// Types for the parts of p4wn (p4wn.js) used by the chess activities.

export interface P4Move {
  flags: number;
  ok: boolean;
  string?: string;
}

export interface P4State {
  board: ArrayLike<number>;
  to_play: number;
  enpassant: number;
  moveno: number;
  history: [number, number, number][];
  move(s: number, e: number, promotion?: number): P4Move;
  findmove(level: number): [number, number, number];
  jump_to_moveno(moveno: number): void;
}

export function p4_fen2state(fen: string): P4State;
export function p4_prepare(state: P4State): void;
/** Pseudo-legal moves: [score, from, to]. */
export function p4_parse(state: P4State, colour: number, ep: number, score: number): [number, number, number][];
export function p4_make_move(state: P4State, s: number, e: number, promotion?: number): unknown;
export function p4_unmake_move(state: P4State, move: unknown): void;
export function p4_check_check(state: P4State, colour: number): boolean;
export function p4_state2fen(state: P4State, reduced?: boolean): string;

export const P4_MOVE_FLAG_OK: number;
export const P4_MOVE_FLAG_CHECK: number;
export const P4_MOVE_FLAG_MATE: number;
export const P4_MOVE_FLAG_CAPTURE: number;
export const P4_MOVE_FLAG_CASTLE_KING: number;
export const P4_MOVE_FLAG_CASTLE_QUEEN: number;
export const P4_MOVE_FLAG_DRAW: number;
export const P4_MOVE_ILLEGAL: number;
