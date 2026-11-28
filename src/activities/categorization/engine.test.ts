// SPDX-License-Identifier: GPL-3.0-or-later
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { countCorrect, lessonItems, type Category } from "./engine";

const categories: Category[] = Array.from({ length: 6 }, (_, i) => JSON.parse(readFileSync(`public/gcompris/activities/categorization/levels/${i + 1}.json`, "utf8")).data[0]);

describe("categorization", () => {
  it("every lesson has images on disk", () => {
    let lessons = 0;
    for (const c of categories) {
      expect(existsSync(`public/gcompris/${c.image}`)).toBe(true);
      for (const l of c.content) {
        lessons++;
        const items = lessonItems(l);
        expect(items.some((x) => x.isRight)).toBe(true);
        expect(items.some((x) => !x.isRight)).toBe(true);
        for (const it of items) expect(existsSync(`public/gcompris/${it.image}`)).toBe(true);
      }
    }
    expect(lessons).toBe(39);
  });

  it("counts correctly placed items", () => {
    const items = [
      { image: "a", isRight: true },
      { image: "b", isRight: false },
    ];
    expect(countCorrect(items, ["right", "left"])).toBe(2);
    expect(countCorrect(items, ["left", null])).toBe(0);
  });
});
