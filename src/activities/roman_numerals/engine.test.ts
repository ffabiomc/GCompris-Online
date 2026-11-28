// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { LEVELS, isCorrect, questions, toArabic, toRoman } from "./engine";

describe("roman numerals", () => {
  it("converts both ways", () => {
    for (let n = 1; n <= 3999; n++) expect(toArabic(toRoman(n))).toBe(n);
    expect(toRoman(1994)).toBe("MCMXCIV");
    expect(toArabic("IIII")).toBe(0);
    expect(toArabic("VX")).toBe(0);
    expect(toArabic("mmxxvi")).toBe(2026);
  });

  it("has answerable questions", () => {
    for (const level of LEVELS)
      for (const q of questions(level)) {
        if (level.toArabic) {
          expect(typeof q).toBe("string");
          expect(isCorrect(q, String(toArabic(q as string)), true)).toBe(true);
        } else {
          expect(q).toBeGreaterThanOrEqual(1);
          expect(isCorrect(q, toRoman(q as number), false)).toBe(true);
        }
      }
    expect(isCorrect(4, "IIII", false)).toBe(false);
    expect(isCorrect("IV", "04", true)).toBe(true);
  });
});
