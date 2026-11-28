// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { FindRound, type FindItem } from "./engine";

describe("findit engine", () => {
  it("asks every item once", () => {
    const items: FindItem[] = ["a", "b", "c"].map((x) => ({ image: `${x}.svg`, text: { en: x } }));
    const r = new FindRound(items);
    const asked: string[] = [];
    do {
      asked.push(r.current.text.en);
      expect(r.isRight(r.current)).toBe(true);
    } while (r.next());
    expect(asked.sort()).toEqual(["a", "b", "c"]);
  });

  it("has images and sounds for every imported level", () => {
    const dir = path.resolve(import.meta.dirname, "../../../public/gcompris");
    const activities = JSON.parse(fs.readFileSync(path.join(dir, "activities.json"), "utf8"));
    const own = activities.filter((a: { engine: string }) => a.engine === "findit");
    expect(own).toHaveLength(3);
    for (const a of own) {
      for (const l of a.levels) {
        const items: FindItem[] = JSON.parse(fs.readFileSync(path.join(dir, l.file), "utf8")).data[0];
        expect(items.length).toBeGreaterThan(1);
        for (const it of items) {
          expect(fs.existsSync(path.join(dir, it.image)), it.image).toBe(true);
          if (typeof it.audio === "string") expect(fs.existsSync(path.join(dir, it.audio)), it.audio).toBe(true);
        }
        expect(new Set(items.map((i) => i.text.en)).size).toBe(items.length);
      }
    }
  });
});
