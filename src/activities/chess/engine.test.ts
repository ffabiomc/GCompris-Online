// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { ChessGame, INITIAL, toEngine, toView } from "./engine";

const sq = (name: string) => (Number(name[1]) - 1) * 8 + name.charCodeAt(0) - 97;

describe("chess", () => {
  it("converts squares", () => {
    for (let i = 0; i < 64; i++) expect(toView(toEngine(i))).toBe(i);
    expect(toEngine(0)).toBe(21);
  });

  it("shows legal moves and plays them", () => {
    const g = new ChessGame(INITIAL);
    expect(g.pieces().get(sq("e2"))).toBe("wp");
    expect(g.targets(sq("e2")).sort()).toEqual([sq("e3"), sq("e4")].sort());
    expect(g.targets(sq("g1")).sort()).toEqual([sq("f3"), sq("h3")].sort());
    expect(g.move(sq("e2"), sq("e5")).ok).toBe(false);
    expect(g.move(sq("e2"), sq("e4")).ok).toBe(true);
    expect(g.status).toEqual({ kind: "turn", black: true });
    g.computerMove({ difficultyByLevel: true, level: 0, levelCount: 5 });
    expect(g.blackToPlay).toBe(false);
    g.undo();
    expect(g.pieces().get(sq("e2"))).toBe("wp");
    expect(g.blackToPlay).toBe(false);
    g.redo();
    expect(g.pieces().get(sq("e4"))).toBe("wp");
    expect(g.blackToPlay).toBe(false);
  });

  it("detects mate (fool's mate) and captures", () => {
    const g = new ChessGame(INITIAL, true);
    g.move(sq("f2"), sq("f3"));
    g.move(sq("e7"), sq("e5"));
    g.move(sq("g2"), sq("g4"));
    g.move(sq("d8"), sq("h4"));
    expect(g.status).toEqual({ kind: "mate", whiteWins: false });
    expect(g.over).toBe(true);
  });

  it("finds the mate in 1 of the end-game levels", () => {
    const g = new ChessGame("5k2/8/5K2/4Q3/5P2/8/8/8 w - - 3 1");
    // Qb8#, Qe7#… any mate is fine; the engine finds one.
    g.computerMove({ difficultyByLevel: false, level: 0, levelCount: 1 });
    expect(g.status.kind).toBe("mate");
    const h = new ChessGame("4k3/8/8/8/8/8/8/K4QQ1 w - - 0 1");
    h.move(sq("g1"), sq("g7"));
    h.computerMove({ difficultyByLevel: false, level: 0, levelCount: 1 });
    expect(h.captured().white.length + h.captured().black.length).toBeLessThanOrEqual(1);
  });
});
