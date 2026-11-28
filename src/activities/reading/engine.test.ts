// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Reading } from "./engine";

describe("reading", () => {
  it("asks words present about half of the time", () => {
    const words = Array.from({ length: 40 }, (_, i) => `w${i}`);
    const r = new Reading(words);
    expect(r.total).toBe(10);
    let present = 0;
    for (let k = 0; k < 400; k++) {
      r.next();
      expect(r.shown.length).toBeLessThanOrEqual(15);
      expect(new Set(r.shown).size).toBe(r.shown.length);
      if (r.present) present++;
      r.retry();
    }
    expect(present).toBeGreaterThan(140);
    expect(present).toBeLessThan(260);
  });

  it("works with the imported wordlists", () => {
    for (const loc of ["en", "pt_BR", "fr"]) {
      const levels = JSON.parse(readFileSync(`public/gcompris/activities/wordsgame/resource/default-${loc}.json`, "utf8")).levels;
      expect(levels.length).toBeGreaterThan(3);
      for (const l of levels) {
        const r = new Reading(l.words);
        r.next();
        expect(r.target).toBeTruthy();
      }
    }
  });
});
