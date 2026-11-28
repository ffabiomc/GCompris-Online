// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeQuestion, subLevelStarts, titleKind, validLevel, type AdjacentLevel } from "./engine";

const levels: AdjacentLevel[] = [1, 2, 3, 4, 5].flatMap((n) => JSON.parse(readFileSync(`public/gcompris/activities/adjacent_numbers/levels/${n}.json`, "utf8")).data);

describe("adjacent numbers", () => {
  it("imports valid levels", () => {
    expect(levels.length).toBeGreaterThan(10);
    expect(levels.every(validLevel)).toBe(true);
  });

  it("makes answerable questions", () => {
    for (const l of levels)
      for (const s of subLevelStarts(l)) {
        const q = makeQuestion(l, s);
        expect(q.shown.length).toBe(l.numberShown);
        expect(q.propositions.length).toBe(Math.max(l.numberPropositions, l.indicesToGuess.length));
        expect(new Set(q.propositions).size).toBe(q.propositions.length);
        q.shown.forEach((v, i) => v === null && expect(q.propositions).toContain(q.answer[i]));
      }
  });

  it("chooses the instruction", () => {
    const base = { randomSubLevels: true, lowerBound: 0, upperBound: 9, step: 1, numberShown: 4, numberRandomLevel: 1, fixedLevels: [], numberPropositions: 3 };
    expect(titleKind({ ...base, indicesToGuess: [0, 1] })).toBe("prev");
    expect(titleKind({ ...base, indicesToGuess: [3] })).toBe("next");
    expect(titleKind({ ...base, indicesToGuess: [1, 2] })).toBe("middle");
    expect(titleKind({ ...base, indicesToGuess: [0, 3] })).toBe("missing");
  });
});
