// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { staffPosition } from "../../core/music";
import { keyboards, notesSequence, startOctave, type NoteLevel } from "./engine";

const levels: NoteLevel[] = Array.from({ length: 18 }, (_, i) => JSON.parse(readFileSync(`public/gcompris/activities/note_names/levels/${i + 1}.json`, "utf8")).data[0]);

describe("note names", () => {
  it("has 18 levels whose notes are on the staff and on a keyboard", () => {
    expect(levels).toHaveLength(18);
    for (const l of levels)
      for (const n of l.sequence) {
        expect(staffPosition({ name: n, type: "Quarter" }, l.clef), n).toBeDefined();
        const reachable = [0, 1, 2].some((o) => keyboards(l.clef, o).flat().includes(n));
        expect(reachable, `${l.clef} ${n}`).toBe(true);
      }
  });

  it("mixes 25 learned notes and 25 new ones", () => {
    const s = notesSequence(levels, 2);
    expect(s).toHaveLength(50);
    expect(s.filter((n) => levels[2].sequence.includes(n)).length).toBeGreaterThanOrEqual(25);
    expect(notesSequence(levels, 0).every((n) => levels[0].sequence.includes(n))).toBe(true);
  });

  it("starts on the middle octaves", () => {
    expect(keyboards("Treble", startOctave("Treble"))[0][0]).toBe("C4");
    expect(keyboards("Bass", startOctave("Bass"))[1][0]).toBe("C4");
  });
});
