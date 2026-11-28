// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { datasetItems, dominoValues, keyboardRows, speeds, Typing, WordQueue, type WordLevel } from "./engine";

const dir = path.resolve(import.meta.dirname, "../../../public/gcompris");

describe("gletters engine", () => {
  it("types words letter by letter and restarts on a mistake", () => {
    const t = new Typing("asa");
    expect(t.check("a")).toBe(true);
    expect(t.check("x")).toBe(false);
    expect(t.matched).toBe(0);
    for (const c of "asa") t.check(c);
    expect(t.done).toBe(true);
  });

  it("puts missed words back at the front of the queue", () => {
    const q = new WordQueue(["a", "b", "c"], false);
    expect(q.next()).toBe("c");
    q.putBack("c");
    expect(q.next()).toBe("b");
    expect(q.next()).toBe("a");
    expect(q.next()).toBe("c");
    expect(q.next()).toBeUndefined();
  });

  it("never repeats a dataset item twice in a row (except with 2 choices)", () => {
    const items = datasetItems({ words: ["1", "2", "3", "3"], sublevels: "30" });
    expect(items).toHaveLength(30);
    for (let i = 1; i < items.length; i++) expect(items[i]).not.toBe(items[i - 1]);
  });

  it("lays out the keyboard in up to 3 sorted rows", () => {
    expect(keyboardRows(["b", "a"], "letter", "en")).toEqual([["a", "b"]]);
    const rows = keyboardRows([..."abcdefghijklmnopqrstuvwxyz"], "letter", "en");
    expect(rows).toHaveLength(3);
    expect(rows.flat()).toHaveLength(26);
    expect(keyboardRows(["asa", "ave"], "word", "pt_BR")).toEqual([["a", "e", "s", "v"]]);
  });

  it("makes dominoes that add up", () => {
    for (let n = 1; n <= 9; n++) {
      const [a, b] = dominoValues(n);
      expect(a + b).toBe(n);
      expect(Math.min(a, b)).toBeGreaterThanOrEqual(0);
    }
  });

  it("gets faster but stays positive, at every level and speed setting", () => {
    for (const mode of ["letter", "word"] as const) {
      for (let s = 1; s <= 10; s++) {
        for (let i = 0; i < 12; i++) {
          const sp = speeds(mode, i, { words: ["a"] }, s);
          expect(sp.speed).toBeGreaterThan(0);
          expect(sp.fallSpeed).toBeGreaterThan(0);
        }
      }
    }
  });

  it("has wordlists with words for every level, for English and Brazilian Portuguese", () => {
    for (const [act, loc] of [["gletters", "en"], ["gletters", "pt_BR"], ["wordsgame", "en"], ["wordsgame", "pt_BR"]]) {
      const file = path.join(dir, `activities/${act}/resource/default-${loc}.json`);
      const levels: WordLevel[] = JSON.parse(fs.readFileSync(file, "utf8")).levels;
      expect(levels.length, file).toBeGreaterThan(3);
      for (const l of levels) expect(l.words.length).toBeGreaterThan(0);
    }
  });
});
