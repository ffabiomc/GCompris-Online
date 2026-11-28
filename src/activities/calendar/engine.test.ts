// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { CalendarGame, monthGrid, type CalendarLevel } from "./engine";

const load = (id: string): CalendarLevel[] => {
  const dir = path.resolve(import.meta.dirname, "../../../public/gcompris/activities", id, "levels");
  return fs
    .readdirSync(dir)
    .sort((a, b) => parseInt(a) - parseInt(b))
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")).data[0]);
};
const levels = load("calendar");

describe("calendar", () => {
  it("draws March 2018 starting on a Thursday", () => {
    const g = monthGrid(2018, 2, 0);
    expect(g[0]).toEqual([0, 0, 0, 0, 1, 2, 3]);
    expect(monthGrid(2018, 2, 1)[0]).toEqual([0, 0, 0, 1, 2, 3, 4]);
  });

  it("has answers that match the real calendar", () => {
    expect(levels).toHaveLength(7);
    for (const level of [...levels, ...load("find_the_day")]) {
      const c = level[0][0];
      for (const q of level[1]) {
        const a = q.answer;
        if (c.mode === "findDayOfWeek") {
          if (!/of the given month/.test(q.question.en)) continue;
          const day = Number(q.question.en.match(/(\d+)(st|nd|rd|th)/)![1]);
          expect(new Date(c.visibleYear, c.visibleMonth, day).getDay(), q.question.en).toBe(a.dayOfWeek);
        } else if (c.mode !== "findMonthOnly") {
          // The answer is a real date inside the allowed range.
          const d = new Date(a.year!, a.month as number, a.day!);
          expect(d.getDate()).toBe(a.day);
          const iso = `${a.year}-${String((a.month as number) + 1).padStart(2, "0")}-${String(a.day).padStart(2, "0")}`;
          expect(iso >= c.minimumDate && iso <= c.maximumDate, iso).toBe(true);
          // Weekdays named in the question are right.
          const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
          const named = days.filter((n) => q.question.en.includes(n));
          if (named.length === 1) expect(days[d.getDay()], q.question.en).toBe(named[0]);
        }
      }
    }
  });

  it("navigates within the limits and checks answers", () => {
    const g = new CalendarGame(levels[5]);
    expect(g.moveMonths(-1200)).toBe(false);
    while (g.moveMonths(-1));
    expect([g.year, g.month]).toEqual([2017, 0]);
    expect(g.moveMonths(-12)).toBe(false);
    const a = g.question.answer;
    g.year = a.year!;
    g.month = a.month as number;
    g.day = a.day!;
    expect(g.check()).toBe(true);
    g.day = a.day! === 1 ? 2 : 1;
    expect(g.check()).toBe(false);
  });
});

describe("find the day", () => {
  it("adds and subtracts days as the questions say", () => {
    const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    let checked = 0;
    for (const level of load("find_the_day"))
      for (const q of level[1]) {
        const m = q.question.en.match(/(\d+|one|two|three|four) (days?|weeks?) (after|before) (\w+) (\d+)/);
        const a = q.answer;
        // Compound phrases ("2 weeks and 3 days") are not parsed here.
        if (!m || a.day === undefined || q.question.en.includes(" and ")) continue;
        const n = { one: 1, two: 2, three: 3, four: 4 }[m[1]] ?? Number(m[1]);
        const days = n * (m[2].startsWith("week") ? 7 : 1) * (m[3] === "after" ? 1 : -1);
        const from = new Date(a.year!, months.indexOf(m[4]), Number(m[5]) + days);
        expect([from.getMonth(), from.getDate()], q.question.en).toEqual([a.month, a.day]);
        checked++;
      }
    expect(checked).toBeGreaterThan(5);
  });
});
