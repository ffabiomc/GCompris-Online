// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/calendar/calendar.js (no DOM).

import { shuffle } from "../../core/core";
import type { Translated } from "../../core/types";

export type CalendarMode = "findDay" | "findDayOfWeek" | "findMonthOnly" | "findYearMonthDay";

export interface CalendarConfig {
  navigationBarVisible: boolean;
  minimumDate: string;
  maximumDate: string;
  visibleMonth: number;
  visibleYear: number;
  mode: CalendarMode;
}

export interface CalendarQuestion {
  question: Translated;
  answer: { year?: number; month?: number | number[]; day?: number; dayOfWeek?: number };
}

/** One level as in calendar_dataset.js: [[config], [questions]]. */
export type CalendarLevel = [[CalendarConfig], CalendarQuestion[]];

export class CalendarGame {
  readonly config: CalendarConfig;
  readonly questions: CalendarQuestion[];
  index = 0;
  year: number;
  month: number;
  day = 1;
  dayOfWeek = -1;

  constructor(level: CalendarLevel, rand: () => number = Math.random) {
    this.config = level[0][0];
    this.questions = shuffle([...level[1]], rand);
    this.year = this.config.visibleYear;
    this.month = this.config.visibleMonth;
  }

  get question(): CalendarQuestion {
    return this.questions[this.index];
  }

  private limits(): [number, number] {
    const [y0, m0] = this.config.minimumDate.split("-").map(Number);
    const [y1, m1] = this.config.maximumDate.split("-").map(Number);
    return [y0 * 12 + m0 - 1, y1 * 12 + m1 - 1];
  }

  canMove(months: number): boolean {
    const [lo, hi] = this.limits();
    const v = this.year * 12 + this.month + months;
    return v >= lo && v <= hi;
  }

  /** Previous/next month (±1) or year (±12), within the allowed dates. */
  moveMonths(months: number): boolean {
    if (!this.canMove(months)) {
      // A whole year further is clamped to the last allowed month.
      if (Math.abs(months) !== 12) return false;
      const [lo, hi] = this.limits();
      const v = Math.min(hi, Math.max(lo, this.year * 12 + this.month + months));
      if (v === this.year * 12 + this.month) return false;
      this.year = Math.floor(v / 12);
      this.month = v % 12;
    } else {
      const v = this.year * 12 + this.month + months;
      this.year = Math.floor(v / 12);
      this.month = v % 12;
    }
    this.day = Math.min(this.day, daysIn(this.year, this.month));
    return true;
  }

  check(): boolean {
    const a = this.question.answer;
    switch (this.config.mode) {
      case "findDayOfWeek":
        return this.dayOfWeek === a.dayOfWeek;
      case "findMonthOnly":
        return (Array.isArray(a.month) ? a.month : [a.month]).includes(this.month);
      default:
        return this.year === a.year && this.month === a.month && this.day === a.day;
    }
  }

  next(): boolean {
    this.index++;
    return this.index < this.questions.length;
  }
}

export function daysIn(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

/** Weeks of a month: day numbers (0 = outside), starting on `firstDay` (0 = Sunday). */
export function monthGrid(year: number, month: number, firstDay: number): number[][] {
  const start = (new Date(year, month, 1).getDay() - firstDay + 7) % 7;
  const cells = [...Array(start).fill(0), ...Array.from({ length: daysIn(year, month) }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(0);
  const weeks: number[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}
