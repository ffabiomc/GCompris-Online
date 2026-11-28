// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { SAMPLES, makeRound } from "./engine";

describe("algorithm", () => {
  it("builds both rows from the same pattern", () => {
    for (let l = 0; l < SAMPLES.length; l++)
      for (let k = 0; k < 20; k++) {
        const { question, answer } = makeRound(l);
        expect(question).toHaveLength(8);
        // Same equalities between positions in both rows.
        for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) expect(question[i] === question[j]).toBe(answer[i] === answer[j]);
      }
  });
});
