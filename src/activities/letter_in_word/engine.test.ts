// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { allCorrect, letterQuestions } from "./engine";

describe("letter in word", () => {
  it("asks the most frequent letters", () => {
    const q = letterQuestions(["banana", "ice cream", "cat"]);
    expect(q).toHaveLength(9);
    expect(q).toContain("a");
    expect(q).not.toContain(" ");
    expect(letterQuestions(["ab"]).sort()).toEqual(["a", "b"]);
  });

  it("checks the selection", () => {
    const words = ["banana", "cat", "dog"];
    expect(allCorrect(words, [true, true, false], "a")).toBe(true);
    expect(allCorrect(words, [true, false, false], "a")).toBe(false);
    expect(allCorrect(words, [false, false, true], "o")).toBe(true);
  });
});
