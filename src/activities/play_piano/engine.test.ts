// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { midiNumber, parseMelody, staffPosition, whiteKeys } from "../../core/music";
import { blackKeysFor, clefFor, isNote } from "./engine";

const levels: string[][] = JSON.parse(readFileSync("public/gcompris/activities/play_piano/dataset.json", "utf8")).levels;

describe("play piano", () => {
  it("has 10 levels whose notes are on the staff and on the piano", () => {
    expect(levels).toHaveLength(10);
    levels.forEach((l, i) => {
      const keys = clefFor(i) === "Treble" ? whiteKeys(18, 26) : whiteKeys(11, 19);
      for (const m of l) {
        const { clef, notes } = parseMelody(m);
        expect(clef).toBe(clefFor(i));
        for (const n of notes) {
          expect(staffPosition(n, clef), m).toBeDefined();
          const natural = n.name[0] + n.name.slice(n.name.length - 1);
          expect(keys).toContain(natural);
          if (n.name.includes("#")) expect(blackKeysFor(i)).toBe(true);
        }
      }
    });
  });

  it("checks the keys", () => {
    expect(isNote("Treble E4Quarter C#4Quarter", 1, "C#4")).toBe(true);
    expect(isNote("Treble E4Quarter C#4Quarter", 0, "C4")).toBe(false);
    expect(midiNumber("C4")).toBe(60);
    expect(midiNumber("A4")).toBe(69);
    expect(midiNumber("Bb3")).toBe(58);
  });
});
