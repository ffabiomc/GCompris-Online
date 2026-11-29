// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Board, gestureDir, imageBoards, sanitize, wordBoards, type CraneSub, type Dir } from "./engine";

const levels: CraneSub[][] = [1, 2, 3, 4].flatMap((i) => JSON.parse(readFileSync(`public/gcompris/activities/crane/levels/${i}.json`, "utf8")).data);

/** Cells reachable from `from` by the item there, with the path. */
function paths(board: Board, from: number): Map<number, Dir[]> {
  const out = new Map<number, Dir[]>([[from, []]]);
  const queue = [from];
  while (queue.length) {
    const at = queue.shift()!;
    for (const d of ["left", "right", "up", "down"] as Dir[]) {
      const to = to0(board, at, d);
      if (to < 0 || out.has(to) || board.cells[to]) continue;
      out.set(to, [...out.get(at)!, d]);
      queue.push(to);
    }
  }
  return out;
}
/** The neighbour cell in a direction, or -1 at the edge. */
function to0(board: Board, s: number, d: Dir): number {
  const c = board.columns;
  return d === "left" && s % c !== 0 ? s - 1 : d === "right" && (s + 1) % c !== 0 ? s + 1 : d === "up" && s > c - 1 ? s - c : d === "down" && s < board.cells.length - c ? s + c : -1;
}
function go(board: Board, from: number, path: Dir[]) {
  board.selected = from;
  for (const d of path) expect(board.move(d)).toBeGreaterThanOrEqual(0);
}

/**
 * Puts every item in its place, moving blockers out of the way when needed,
 * and a random item at random when stuck (the boards are small).
 */
function solve(board: Board, model: string[]): boolean {
  for (let guard = 0; guard < 2000 && !board.solved(model); guard++) {
    let done = false;
    for (let w = 0; w < board.cells.length && !done; w++) {
      if (!board.cells[w] || board.cells[w] === model[w]) continue;
      const reach = paths(board, w);
      const goal = [...reach.keys()].find((g) => g !== w && model[g] === board.cells[w]);
      if (goal !== undefined) {
        go(board, w, reach.get(goal)!);
        done = true;
      }
    }
    if (done) continue;
    // Free a goal cell: move its wrong item to any cell outside the model.
    for (let w = 0; w < board.cells.length && !done; w++) {
      if (!board.cells[w] || board.cells[w] === model[w] || !model[w]) continue;
      const reach = paths(board, w);
      const spot = [...reach.keys()].find((g) => g !== w && !model[g]);
      if (spot !== undefined) {
        go(board, w, reach.get(spot)!);
        done = true;
      }
    }
    if (!done || Math.random() < 0.1) {
      const items = board.cells.flatMap((c, i) => (c ? [i] : []));
      const w = items[Math.floor(Math.random() * items.length)];
      const reach = [...paths(board, w).entries()].filter(([g]) => g !== w);
      if (reach.length) go(board, w, reach[Math.floor(Math.random() * reach.length)][1]);
    }
  }
  return board.solved(model);
}

describe("crane", () => {
  it("has 16 levels of 5 boards", () => {
    expect(levels).toHaveLength(16);
    for (const l of levels) expect(l).toHaveLength(5);
  });

  it("every board can be made like the model", () => {
    for (const l of levels)
      for (const sub of l) {
        const { board, model } = sub.isWord ? wordBoards(sub, "abcde".slice(0, sub.wordLength), (c) => c) : imageBoards(sub);
        expect(board.filter(Boolean).sort()).toEqual(model.filter(Boolean).sort());
        expect(Array.from({ length: 10 }).some(() => solve(new Board([...board], sub.columns), model))).toBe(true);
      }
  });

  it("keeps clean words and replaces the others", () => {
    expect(sanitize(["asa", "b c", "luz"], 3)).toEqual(["asa", "dog", "luz"]);
  });

  it("cycles through the items with next", () => {
    const b = new Board(["x", "", "y", "z"], 2);
    expect(b.selected).toBe(0);
    expect(b.next()).toBe(2);
    expect(b.next()).toBe(3);
    expect(b.next()).toBe(0);
  });

  it("reads swipes", () => {
    expect(gestureDir(60, 5)).toBe("right");
    expect(gestureDir(3, -70)).toBe("up");
    expect(gestureDir(10, 10)).toBeNull();
  });
});
