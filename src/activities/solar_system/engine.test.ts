// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Assessment, options, type Body } from "./engine";

const bodies: Body[] = JSON.parse(readFileSync("public/gcompris/activities/solar_system/levels/1.json", "utf8")).data[0];

describe("solar system", () => {
  it("has the Sun and 8 planets, each question with one right option", () => {
    expect(bodies).toHaveLength(9);
    for (const b of bodies)
      for (const q of b.levels) {
        expect(q.options).toHaveLength(4);
        expect(q.closeness.filter((c) => c === 100)).toHaveLength(1);
        expect(options(q).map((o) => o.closeness).sort()).toEqual([...q.closeness].sort());
      }
  });

  it("scores the assessment, adding questions after wrong answers", () => {
    const a = new Assessment(bodies);
    let n = 0;
    for (let q = a.next(); q; q = a.next()) {
      a.answer(n++ % 3 !== 0);
    }
    expect(a.total).toBe(24);
    expect(n).toBe(24);
    expect(a.percentage).toBeGreaterThan(0);
    const perfect = new Assessment(bodies);
    while (perfect.next()) perfect.answer(true);
    expect(perfect.percentage).toBe(100);
  });
});
