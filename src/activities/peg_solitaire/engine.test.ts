// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { BOARDS, Solitaire } from "./engine";

/** Depth-first search with memo, to check the boards can be won. */
function solvable(g: Solitaire, seen = new Set<string>()): boolean {
  if (g.state === "won") return true;
  const key = g.pegs.map(Number).join("");
  if (seen.has(key)) return false;
  seen.add(key);
  for (let i = 0; i < g.pegs.length; i++)
    for (const m of g.targets(i)) {
      g.play(m);
      if (solvable(g, seen)) return true;
      g.undo();
    }
  return false;
}

describe("peg solitaire", () => {
  it("has the upstream boards", () => {
    expect(BOARDS.map((b) => b.coords.length)).toEqual([33, 37, 32, 39]);
    // Default holes: the centre of the English board.
    expect(BOARDS[0].coords[16]).toEqual([3, 3]);
  });

  it("plays, undoes and redoes", () => {
    const g = new Solitaire(BOARDS[0]);
    g.removeFirst(16);
    expect(g.movable).toBe(4);
    const m = g.targets(g.at(3, 1))[0];
    expect(m).toEqual({ from: g.at(3, 1), over: g.at(3, 2), to: 16 });
    g.play(m);
    expect(g.remaining).toBe(31);
    g.undo();
    expect(g.remaining).toBe(32);
    g.redo();
    expect(g.pegs[16]).toBe(true);
  });

  it("the English board can be won from the centre", () => {
    const g = new Solitaire(BOARDS[0]);
    g.removeFirst(16);
    expect(solvable(g)).toBe(true);
    expect(g.remaining).toBe(1);
  }, 60000);
});
