// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Sudoku, type SudokuDataset } from "./engine";

function solve(s: Sudoku, symbols: string[]): boolean {
  const i = s.cells.indexOf(".");
  if (i < 0) return true;
  for (const v of symbols) {
    if (s.click(i, v).result !== "placed") continue;
    if (solve(s, symbols)) return true;
    s.click(i, v); // clears
  }
  return false;
}

describe("sudoku", () => {
  it("only accepts legal symbols", () => {
    const s = new Sudoku([
      ["1", ".", ".", "."],
      [".", ".", ".", "."],
      [".", ".", ".", "."],
      [".", ".", ".", "."],
    ]);
    expect(s.region).toBe(2);
    expect(s.click(5, "1")).toEqual({ result: "illegal", conflicts: [0] });
    expect(s.click(3, "1").conflicts).toEqual([0]);
    expect(s.click(10, "1").result).toBe("placed");
    expect(s.click(10, "2").result).toBe("cleared");
    expect(s.click(0, "2").result).toBe("fixed");
    expect(new Sudoku([["A", ".", "."], [".", ".", "."], [".", ".", "."]]).region).toBe(1);
  });

  it("every imported grid is consistent and solvable", () => {
    let grids = 0;
    for (const n of [1, 2, 3, 4]) {
      const sets: SudokuDataset[] = JSON.parse(readFileSync(`public/gcompris/activities/sudoku/levels/${n}.json`, "utf8")).data;
      for (const set of sets) {
        for (const g of set.data) {
          const s = new Sudoku(g);
          expect(g.every((row) => row.length === s.size)).toBe(true);
          s.cells.forEach((c, i) => c !== "." && expect(s.conflicts(i, c)).toEqual([]));
          const used = Sudoku.usedSymbols(set, g).map((x) => x.text);
          expect(used.length).toBe(s.size);
          expect(solve(s, used)).toBe(true);
          for (const x of set.symbols) expect(readFileSync(`public/gcompris/activities/sudoku/resource/${x.imgName}`).length).toBeGreaterThan(0);
          grids++;
        }
      }
    }
    expect(grids).toBeGreaterThan(60);
  });
});
