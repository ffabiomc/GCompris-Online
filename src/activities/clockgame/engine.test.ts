// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { closestHand, dragHand, handAngles, isRight, Questions, type ClockLevel } from "./engine";

const levels: ClockLevel[] = [1, 2, 3, 4, 5, 6].flatMap((i) => JSON.parse(readFileSync(`public/gcompris/activities/clockgame/levels/${i}.json`, "utf8")).data);

describe("clockgame", () => {
  it("asks times the hands can show, different from the start", () => {
    expect(levels).toHaveLength(10);
    for (const twelve of [true, false])
      for (const l of levels) {
        const q = new Questions();
        for (let i = 0; i < l.numberOfSubLevels; i++) {
          const { target, current } = q.next(l, twelve);
          expect(isRight(current, target)).toBe(false);
          expect(target.h).toBeGreaterThanOrEqual(twelve ? 0 : 12);
          if (!l.displayMinutesHand) expect(target.m).toBe(0);
          // Dragging the hands to the target angles sets the clock right.
          const a = handAngles({ h: target.h % 12, m: target.m, s: target.s });
          let t = current;
          if (l.displaySecondsHand) t = dragHand(t, "s", a.s);
          if (l.displayMinutesHand) t = dragHand(t, "m", a.m);
          t = dragHand(t, "h", a.h);
          expect(isRight(t, target)).toBe(true);
        }
      }
  });

  it("carries over to the next minute and hour", () => {
    expect(dragHand({ h: 3, m: 59, s: 0 }, "m", 0)).toEqual({ h: 4, m: 0, s: 0 });
    expect(dragHand({ h: 3, m: 10, s: 50 }, "s", 6)).toEqual({ h: 3, m: 11, s: 1 });
  });

  it("picks the closest visible hand", () => {
    const t = { h: 3, m: 30, s: 0 };
    expect(closestHand(100, t, true, false)).toBe("h");
    expect(closestHand(170, t, true, false)).toBe("m");
    expect(closestHand(170, t, false, false)).toBe("h");
  });
});
