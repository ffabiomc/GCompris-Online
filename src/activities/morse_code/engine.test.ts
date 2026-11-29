// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { alphaToMorse, isCorrect, maxLength, morseToAlpha, soundSequence, type MorseLevel } from "./engine";

const levels: MorseLevel[] = [1, 2, 3].flatMap((i) => JSON.parse(readFileSync(`public/gcompris/activities/morse_code/levels/${i}.json`, "utf8")).data);

describe("morse code", () => {
  it("converts both ways", () => {
    expect(alphaToMorse("SOS")).toBe("... --- ...");
    expect(morseToAlpha("... --- ...")).toBe("SOS");
    expect(alphaToMorse("S?")).toBe("");
  });

  it("accepts the right answer of every question, and only it", () => {
    expect(levels).toHaveLength(21);
    for (const l of levels)
      for (const v of l.values[1]) {
        const answer = l.toAlpha ? morseToAlpha(v).toLowerCase() : alphaToMorse(v);
        expect(answer).not.toBe("");
        expect(isCorrect(answer, l, v)).toBe(true);
        expect(answer.length).toBeLessThanOrEqual(maxLength(l, v));
        expect(isCorrect(l.toAlpha ? "Q9" : "..--..", l, v)).toBe(false);
      }
  });

  it("plays a silence after each letter (after each sign of a Morse question)", () => {
    expect(soundSequence(".- -")).toEqual(["dot", "silence", "dash", "silence", "silence", "dash", "silence"]);
    expect(soundSequence("CAT")).toEqual(["dash", "dot", "dash", "dot", "silence", "dot", "dash", "silence", "dash", "silence"]);
  });
});
