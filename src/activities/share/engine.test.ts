import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isRight, setUp, type ShareLevel } from "./engine";

const levels: ShareLevel[] = [1, 2, 3].flatMap((i) => JSON.parse(readFileSync(`public/gcompris/activities/share/levels/${i}.json`, "utf8")).data);

describe("share", () => {
  it("has 15 levels whose numbers can be shared", () => {
    expect(levels.length).toBe(15);
    for (const l of levels)
      for (const s of l.subLevels)
        for (let k = 0; k < (s.randomisedInputData ? 30 : 1); k++) {
          const u = setUp(s);
          const children = u.boys + u.girls;
          expect(children).toBeGreaterThan(0);
          expect(u.candies).toBeGreaterThanOrEqual(u.used);
          const share = Math.floor(u.candies / children);
          expect(share).toBeLessThanOrEqual(6);
          expect(u.placedInBoys <= share && u.placedInGirls <= share).toBe(true);
          if (u.rest) expect(u.showBasket).toBe(true);
        }
  });

  it("checks the share and the rest", () => {
    const u = setUp({ randomisedInputData: false, totalBoys: 1, totalGirls: 1, totalCandies: 5 });
    expect(u.rest).toBe(1);
    expect(
      isRight(u, [
        { kind: "boy", count: 2 },
        { kind: "girl", count: 2 },
        { kind: "basket", count: 1 },
      ]),
    ).toBe(true);
    expect(
      isRight(u, [
        { kind: "boy", count: 2 },
        { kind: "girl", count: 2 },
      ]),
    ).toBe(false);
    expect(isRight(u, [{ kind: "boy", count: 2 }])).toBe(false);
  });
});
