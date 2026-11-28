// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildLessons } from "../lang/data";
import { Hangman, keyboardRows } from "./engine";

const dir = "public/gcompris/activities/lang/resource";

describe("hangman", () => {
  it("plays a word", () => {
    const g = new Hangman("Ice cream");
    expect(g.hidden.join("")).toBe("___ _____");
    expect(g.guess("e")).toBe("good");
    expect(g.guess("E")).toBe("repeat");
    expect(g.guess("z")).toBe("bad");
    expect(g.lives).toBe(5);
    for (const c of "icram") g.guess(c);
    expect(g.won).toBe(true);
    expect(g.hidden.join("")).toBe("Ice cream");
  });

  it("loses after 6 wrong letters", () => {
    const g = new Hangman("ab");
    for (const c of "cdefgh") g.guess(c);
    expect(g.lost).toBe(true);
    expect(g.guess("a")).toBe("over");
  });

  it("builds keyboards in up to 3 rows", () => {
    expect(keyboardRows(["abc"], "en")).toEqual([["a", "b", "c"]]);
    const rows = keyboardRows(["abcdefghijklmnopqrstuvwxyz"], "en");
    expect(rows.length).toBe(3);
    expect(rows.flat().join("")).toBe("abcdefghijklmnopqrstuvwxyz");
  });

  it("has the imported word set, every word with a picture", () => {
    const chapters = JSON.parse(readFileSync(`${dir}/words_sample.json`, "utf8"));
    for (const locale of ["pt_BR", "en", "fr"]) {
      const lessons = buildLessons(chapters, JSON.parse(readFileSync(`${dir}/content-${locale}.json`, "utf8")));
      expect(lessons).toHaveLength(6);
      for (const l of lessons) {
        expect(l.words.length).toBeGreaterThan(5);
        for (const w of l.words) expect(readFileSync(`public/gcompris/${w.image}`).length).toBeGreaterThan(0);
      }
    }
  });
});
