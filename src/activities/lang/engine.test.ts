// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildLessons, type LangWord } from "./data";
import { MAX_WORDS, chunks, quizChoices, spellHint } from "./engine";

const dir = "public/gcompris/activities/lang/resource";
const lessons = buildLessons(JSON.parse(readFileSync(`${dir}/words_sample.json`, "utf8")), JSON.parse(readFileSync(`${dir}/content-pt_BR.json`, "utf8")));

describe("lang", () => {
  it("splits lessons in chunks of 12", () => {
    for (const l of lessons) {
      const c = chunks(l.words);
      expect(c.length).toBe(Math.ceil(l.words.length / MAX_WORDS));
      for (const chunk of c) expect(chunk.length).toBe(Math.min(MAX_WORDS, l.words.length));
      expect(new Set(c.flat()).size).toBe(l.words.length);
    }
  });

  it("offers 5 choices with the good one", () => {
    const words = lessons[0].words;
    const c = quizChoices(words[3], words);
    expect(c).toHaveLength(5);
    expect(c).toContain(words[3]);
    expect(new Set(c).size).toBe(5);
    const two: LangWord[] = words.slice(0, 2);
    expect(quizChoices(two[0], two)).toHaveLength(2);
  });

  it("gives spelling hints", () => {
    expect(spellHint("banana", "bxnxna")).toBe("ban.na");
    expect(spellHint("ice cream", "ice")).toBe("ice c....");
  });
});
