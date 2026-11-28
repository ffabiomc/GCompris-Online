// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { MILLS, Morris, NEIGHBOURS, tuxMove } from "./engine";

describe("nine men's morris", () => {
  it("has a consistent board", () => {
    expect(MILLS).toHaveLength(16);
    // 4 corners of each square have 2 neighbours… midpoints 3 or 4.
    expect(NEIGHBOURS.map((n) => n.length).sort().join("")).toBe("222222222222333333334444");
    NEIGHBOURS.forEach((ns, i) => ns.forEach((j) => expect(NEIGHBOURS[j]).toContain(i)));
  });

  it("places, mills, removes and moves", () => {
    const g = new Morris(1);
    expect(g.place(0)).toBe(false);
    g.place(9);
    g.place(1);
    g.place(10);
    expect(g.place(2)).toBe(true); // mill 0-1-2
    expect(g.removing).toBe(true);
    expect(g.removable().sort((a, b) => a - b)).toEqual([9, 10]);
    g.remove(9);
    expect(g.toPlay).toBe(2);
    expect(g.board[9]).toBe(0);
    expect(() => g.move(10, 9)).toThrow(); // still placing
  });

  it("protects mills unless every piece is in one", () => {
    const g = new Morris(1);
    g.board = Array(24).fill(0);
    for (const i of [0, 1, 2]) g.board[i] = 2;
    g.board[5] = 2;
    g.board[21] = 1;
    g.board[22] = 1;
    g.hand = [0, 1, 5];
    g.place(23);
    expect(g.removable()).toEqual([5]);
  });

  it("ends when a player cannot move or has 2 pieces", () => {
    const g = new Morris(1);
    // Player 2 at 0 is blocked by 1 and 9; it is player 1's turn to move.
    g.board = Array(24).fill(0);
    g.board[0] = 2;
    g.board[1] = 1;
    g.board[9] = 1;
    g.board[22] = 2;
    g.board[19] = 1;
    g.board[16] = 1;
    g.board[23] = 2;
    g.board[14] = 1;
    g.board[21] = 1;
    g.board[2] = 1;
    g.board[3] = 2;
    g.board[4] = 1;
    g.board[10] = 1;
    g.hand = [0, 0, 0];
    expect(g.movable(2)).toEqual([]);
    g.move(16, 15);
    expect(g.winner).toBe(1);

    const h = new Morris(1);
    h.board = Array(24).fill(0);
    for (const i of [0, 1, 4]) h.board[i] = 1;
    for (const i of [21, 22, 23]) h.board[i] = 2;
    h.hand = [0, 0, 0];
    expect(h.canFly(1)).toBe(true);
    expect(h.targets(4)).toHaveLength(18);
    expect(h.move(4, 2)).toBe(true);
    h.remove(22);
    expect(h.winner).toBe(1);
  });

  it("Tux completes and blocks mills, and finishes games", () => {
    const g = new Morris(2);
    g.board = Array(24).fill(0);
    g.board[0] = 2;
    g.board[1] = 2;
    g.board[21] = 1;
    g.board[22] = 1;
    g.hand = [0, 7, 7];
    expect(tuxMove(g, 1).to).toBe(2);
    expect(tuxMove(g, 4).to).toBe(2);
    g.board[1] = 0;
    g.board[3] = 2;
    expect(tuxMove(g, 2).to).toBe(23);
    expect(tuxMove(g, 3).to).toBe(23);

    for (const level of [0, 3, 5]) {
      let rnd = 7;
      const r = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
      const m = new Morris(1);
      let turns = 0;
      while (!m.over && turns < 300) {
        m.apply(tuxMove(m, m.toPlay === 1 ? 0 : level, r));
        turns++;
      }
      if (level === 5) expect(m.winner).toBe(2);
    }
  });
});
