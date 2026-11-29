// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { circleOf, DATASET, differenceAt } from "./engine";

describe("photo_hunter", () => {
  it("has a picture and an image for every difference", () => {
    expect(DATASET).toHaveLength(10);
    DATASET.forEach((boxes, l) => {
      expect(fs.existsSync(`public/gcompris/activities/photo_hunter/resource/photo${l + 1}.svg`)).toBe(true);
      boxes.forEach((b, i) => {
        expect(fs.existsSync(`public/gcompris/activities/photo_hunter/resource/photo${l + 1}_${i + 1}.svg`)).toBe(true);
        expect(b.x + b.w).toBeLessThanOrEqual(1);
        expect(b.y + b.h).toBeLessThanOrEqual(1);
      });
    });
  });

  it("finds each difference at its center, and nothing far from them", () => {
    DATASET.forEach((boxes, l) =>
      boxes.forEach((b, i) => expect(differenceAt(l, b.x + b.w / 2, b.y + b.h / 2, 600, 30)).toBe(i)),
    );
    expect(differenceAt(0, 0.6, 0.4, 600, 30)).toBe(null);
  });

  it("makes tiny differences easier to hit", () => {
    // level 9, difference 2 is 1.8 % wide: 11 px on a 600 px picture
    const b = DATASET[8][1];
    const x = b.x + b.w / 2 + 12 / 600;
    expect(differenceAt(8, x, b.y + b.h / 2, 600, 30)).toBe(1);
    expect(differenceAt(8, x, b.y + b.h / 2, 600, 10)).toBe(null);
    expect(circleOf(b, 600, 30).d).toBeCloseTo(45 / 600);
  });
});
