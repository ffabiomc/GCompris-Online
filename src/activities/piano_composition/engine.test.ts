// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseMelody, staffPosition } from "../../core/music";
import { Composition, type Melody } from "./engine";

const melodies: Melody[] = JSON.parse(readFileSync("public/gcompris/activities/piano_composition/levels/1.json", "utf8")).data[0];

describe("piano composition", () => {
  it("can show every pre-defined melody", () => {
    expect(melodies.length).toBeGreaterThan(30);
    for (const m of melodies) {
      const { clef, notes } = parseMelody(m.melody);
      for (const n of notes) expect(staffPosition(n, clef), `${m.title} ${n.name}`).toBeDefined();
    }
  });

  it("adds, inserts after the selection, erases and undoes", () => {
    const c = new Composition("Treble");
    c.add({ kind: "note", clef: "Treble", name: "C4", type: "Quarter" });
    c.add({ kind: "note", clef: "Treble", name: "E4", type: "Quarter" });
    c.selected = 1;
    c.add({ kind: "note", clef: "Treble", name: "D4", type: "Half" });
    expect(c.elements.map((e) => e.name)).toEqual(["", "C4", "D4", "E4"]);
    c.erase(2);
    expect(c.elements).toHaveLength(3);
    c.erase(0);
    expect(c.elements).toHaveLength(3);
    expect(c.undo()).toBe(true);
    expect(c.elements).toHaveLength(4);
    c.add({ kind: "clef", clef: "Bass", name: "", type: "" });
    expect(c.clefAt(4)).toBe("Bass");
    expect(c.timeline(120).map((t) => t.ms)).toEqual([500, 1000, 500]);
  });
});
