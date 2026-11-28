// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { LEVELS, TicTacToe, tuxMove } from "./engine";

describe("tic tac toe", () => {
  it("finds lines and draws", () => {
    const g = new TicTacToe();
    for (const k of [0, 3, 1, 4]) g.play(k);
    expect(g.play(3)).toBe(false);
    g.play(2);
    expect(g.winner).toBe(1);
    expect(g.line).toEqual([0, 1, 2]);
    const d = new TicTacToe();
    for (const k of [0, 1, 2, 4, 3, 5, 7, 6, 8]) d.play(k);
    expect(d.winner).toBe(0);
    expect(d.full).toBe(true);
  });

  it("Tux wins, then blocks, from the right levels", () => {
    const g = new TicTacToe();
    for (const k of [0, 3, 1, 4]) g.play(k); // child threatens 2, Tux threatens 5
    g.play(8);
    expect(tuxMove(g, 1, () => 0)).toBe(5); // win first
    const b = new TicTacToe();
    for (const k of [0, 4]) b.play(k);
    b.play(1); // child threatens 2
    expect(tuxMove(b, 2, () => 0)).toBe(2);
    expect(tuxMove(b, 0, () => 0.99)).not.toBe(-1);
  });

  it("rarely loses at the last level against random play", () => {
    let childWins = 0;
    for (let k = 0; k < 300; k++) {
      const g = new TicTacToe(k % 2 ? 1 : 2);
      while (!g.over) g.play(g.toPlay === 2 ? tuxMove(g, LEVELS - 1) : g.cells.flatMap((c, i) => (c ? [] : [i]))[Math.floor(Math.random() * (9 - g.track.length))]);
      // Tux (2) blocks every direct threat; a child can still win by a fork, rarely.
      if (g.winner === 1) childWins++;
    }
    expect(childWins).toBeLessThan(30);
  });
});
