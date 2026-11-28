// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { alphabetLevel, CHART_LETTERS, CHART_NUMBERS, charOf, dotsOf, funQuestions, LETTERS, Reorder } from "./engine";

describe("braille", () => {
  it("reads every character back from its dots", () => {
    for (const c of [...CHART_LETTERS, ...CHART_NUMBERS].filter(Boolean)) {
      expect(charOf(dotsOf(c), c >= "A" && c <= "Z")).toBe(c);
    }
    expect(charOf([4, 1], true)).toBe("C");
    expect(charOf([6], true)).toBe("");
    expect(new Set(Object.values(LETTERS).map(String)).size).toBe(26);
  });

  it("plays each alphabet dataset with, then without the chart", () => {
    expect(alphabetLevel(0)).toEqual({ dataset: 0, withChart: true, instruction: "" });
    expect(alphabetLevel(3)).toEqual({ dataset: 1, withChart: false, instruction: "brHarder" });
    expect(alphabetLevel(6).instruction).toBe("brNumbers");
  });

  it("asks 26 questions of 1 to 3 letters", () => {
    const q = funQuestions(2);
    expect(q).toHaveLength(26);
    expect(q.every((s) => /^[A-Z]{3}$/.test(s))).toBe(true);
    expect(q[0][0]).toBe("A");
  });

  it("reorders the story events", () => {
    const r = new Reorder(4, () => 0);
    expect(r.done).toBe(false);
    for (let guard = 0; !r.done && guard < 20; guard++) {
      const i = r.order.findIndex((v, k) => v !== k);
      r.click(r.order.indexOf(i));
      r.click(i);
    }
    expect(r.done).toBe(true);
  });

  it("has the imported questions and story", () => {
    const dir = path.resolve(import.meta.dirname, "../../../public/gcompris");
    const levels = (id: string) => fs.readdirSync(path.join(dir, "activities", id, "levels")).length;
    expect(levels("braille_alphabets")).toBe(5);
    const story = JSON.parse(fs.readFileSync(path.join(dir, "activities/louis-braille/levels/1.json"), "utf8")).data[0];
    expect(story).toHaveLength(11);
    for (const e of story) expect(fs.existsSync(path.join(dir, e.img)), e.img).toBe(true);
    const q4 = JSON.parse(fs.readFileSync(path.join(dir, "activities/braille_alphabets/levels/4.json"), "utf8")).data[0];
    for (const q of q4) expect(dotsOf(q.letter).length).toBeGreaterThan(0);
  });
});
