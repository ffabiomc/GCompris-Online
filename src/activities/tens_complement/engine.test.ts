// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { findQuestion, findSubLevels, rowCorrect, swapQuestion, useQuestion, useSubLevels, type FindLevel, type SwapLevel, type UseLevel } from "./engine";

const dir = path.resolve(import.meta.dirname, "../../../public/gcompris/activities");
const levels = <T>(id: string): T[] =>
  fs.readdirSync(path.join(dir, id, "levels")).flatMap((f) => JSON.parse(fs.readFileSync(path.join(dir, id, "levels", f), "utf8")).data as T[]);

/** Fills the slots with the cards, trying every arrangement. */
function solvable(rows: { kind: string; value: string }[][], cards: number[], mode: "find" | "use"): boolean {
  const slots = rows.flatMap((r, i) => r.flatMap((t, j) => (t.kind === "slot" ? [[i, j]] : [])));
  const used = Array(cards.length).fill(false);
  const go = (k: number): boolean => {
    if (k === slots.length) return rows.every((r) => rowCorrect(mode, r as never));
    for (let c = 0; c < cards.length; c++) {
      if (used[c]) continue;
      used[c] = true;
      rows[slots[k][0]][slots[k][1]].value = String(cards[c]);
      if (go(k + 1)) return true;
      used[c] = false;
    }
    rows[slots[k][0]][slots[k][1]].value = "";
    return false;
  };
  return go(0);
}

describe("tens complement", () => {
  it("find: the cards complete every addition", () => {
    for (const l of levels<FindLevel>("tens_complement_find"))
      for (let s = 0; s < findSubLevels(l); s++) {
        const q = findQuestion(l, s);
        expect(q.cards.length).toBeLessThanOrEqual(6);
        expect(solvable(q.rows, q.cards, "find")).toBe(true);
      }
  });

  it("use: the cards split every addition through 10", () => {
    for (const l of levels<UseLevel>("tens_complement_use"))
      for (let s = 0; s < useSubLevels(l); s++) {
        const q = useQuestion(l, s);
        expect(solvable(q.rows, q.cards, "use")).toBe(true);
      }
  });

  it("swap and calculate: pairs can be swapped to make 10 each", () => {
    for (const [id, mode] of [["tens_complement_swap", "swap"], ["tens_complement_calculate", "calculate"]] as const)
      for (const l of levels<SwapLevel>(id)) {
        const q = swapQuestion(l, mode);
        for (const row of q.rows) {
          // Some order of the numbers is right (at most 5 numbers: try them all).
          const numIdx = row.flatMap((t, i) => (t.kind === "num" && i < row.length - 1 ? [i] : []));
          const values = numIdx.map((i) => row[i].value);
          const perms = (xs: string[]): string[][] => (xs.length <= 1 ? [xs] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])));
          const ok = perms(values).some((p) => {
            p.forEach((v, k) => (row[numIdx[k]].value = v));
            if (mode === "calculate") row[row.length - 1].value = String(p.reduce((acc, v) => acc + parseInt(v), 0));
            return rowCorrect(mode, row);
          });
          expect(ok, values.join(" ")).toBe(true);
        }
      }
  });
});
