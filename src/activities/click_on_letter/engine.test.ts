// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { LetterRound, levelFiles, prepare, type LetterLevel } from "./engine";

const dir = path.resolve(import.meta.dirname, "../../../public/gcompris/activities/click_on_letter/resource");

describe("click on letter", () => {
  it("finds the levels file of a locale", () => {
    expect(levelFiles("pt_BR")).toEqual(["levels-pt_BR.json", "levels-pt.json", "levels-en.json"]);
    expect(levelFiles("ca@valencia")[0]).toBe("levels-ca@valencia.json");
  });

  it("every question can be answered with a carriage, in every language", () => {
    const files = fs.readdirSync(dir).filter((f) => f.startsWith("levels-"));
    expect(files.length).toBeGreaterThan(20);
    for (const f of files) {
      const locale = f.slice(7, -5);
      for (const upper of [false, true]) {
        const levels = prepare(JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as LetterLevel[], upper, locale);
        expect(levels.length, f).toBeGreaterThan(0);
        for (const l of levels) {
          const r = new LetterRound(l);
          while (!r.done) {
            const k = r.carriages.indexOf(r.current);
            expect(k, `${f} level ${l.level}: ${r.current}`).toBeGreaterThanOrEqual(0);
            expect(r.answer(k)).toBe(true);
          }
        }
      }
    }
  });

  it("refuses the wrong carriage", () => {
    const r = new LetterRound({ level: 1, questions: "a|b", answers: "a|b" });
    const wrong = r.carriages.findIndex((c) => c !== r.current);
    expect(r.answer(wrong)).toBe(false);
    expect(r.index).toBe(0);
  });
});
