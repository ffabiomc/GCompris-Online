// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildLessons } from "../lang/data";
import { lessonQuestions } from "./engine";

const dir = "public/gcompris/activities/lang/resource";

describe("missing letter", () => {
  it("hides one letter that is among the choices", () => {
    for (const loc of ["pt_BR", "en", "de"]) {
      const lessons = buildLessons(JSON.parse(readFileSync(`${dir}/words_sample.json`, "utf8")), JSON.parse(readFileSync(`${dir}/content-${loc}.json`, "utf8")));
      lessons.forEach((l, level) => {
        for (const q of lessonQuestions(l.words, level, loc)) {
          expect([...q.masked].filter((c) => c === "_").length).toBe([...q.clear].filter((c) => c === "_").length + 1);
          expect(q.masked.replace("_", q.answer)).toBe(q.clear);
          expect(q.choices).toContain(q.answer);
          expect(new Set(q.choices).size).toBe(q.choices.length);
          expect(q.choices.length).toBeLessThanOrEqual(7);
          expect(q.answer).not.toMatch(/[ ,;:\-']/);
        }
      });
    }
  });
});
