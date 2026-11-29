import { describe, expect, it } from "vitest";
import { isRight, parseDataset, SAMPLE } from "./engine";

describe("multiple_choice_questions", () => {
  it("checks one or several answers", () => {
    const one = SAMPLE[0].subLevels[0];
    expect(isRight(one, ["1", "2", "cat"], [true, false, false])).toBe(true);
    expect(isRight(one, ["1", "2", "cat"], [false, true, false])).toBe(false);
    expect(isRight(one, ["1", "2", "cat"], [false, false, false])).toBe(false);
    const many = SAMPLE[1].subLevels[0];
    expect(isRight(many, ["1", "2", "cat"], [true, true, false])).toBe(true);
    expect(isRight(many, ["1", "2", "cat"], [true, false, false])).toBe(false);
    expect(isRight(many, ["1", "2", "cat"], [true, true, true])).toBe(false);
  });

  it("reads a dataset file", () => {
    expect(parseDataset({ data: SAMPLE }).length).toBe(3);
    expect(parseDataset([{ subLevels: [{ question: "q", answers: [1, 2], correctAnswers: [2] }] }])[0].subLevels[0]).toMatchObject({ answers: ["1", "2"], mode: "oneAnswer" });
    expect(() => parseDataset({})).toThrow();
    expect(() => parseDataset([{ subLevels: [{ question: 3 }] }])).toThrow();
  });
});
