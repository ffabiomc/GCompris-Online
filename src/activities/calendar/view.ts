// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/calendar/Calendar.qml, ChoiceTable.qml and
// MonthGridDelegate.qml. Month and day names come from the browser (Intl).

import "./calendar.css";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import { getLocale } from "../../core/i18n";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { CalendarGame, monthGrid, type CalendarLevel } from "./engine";

export const calendarEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.map((f) => (f.data as CalendarLevel[])[0]);
    const tag = () => getLocale().split("@")[0].replace("_", "-");
    /** First day of the week of the locale (0 = Sunday), as upstream. */
    const firstDay = () => {
      try {
        const loc = new Intl.Locale(tag()) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
        const info = loc.getWeekInfo?.() ?? loc.weekInfo;
        if (info) return info.firstDay % 7;
      } catch {
        /* fall through */
      }
      return 0;
    };
    const cap = (t: string) => t.charAt(0).toLocaleUpperCase(tag()) + t.slice(1);
    const dayName = (d: number, style: "short" | "long") => cap(new Date(2018, 0, 7 + d).toLocaleDateString(tag(), { weekday: style }));
    const root = ctx.root;
    root.classList.add("calendar");
    root.style.backgroundImage = `url("${ctx.asset("activities/chess/resource/background-wood.svg")}")`;

    const question = el("p", { className: "cal-question" });
    question.setAttribute("aria-live", "polite");
    const navButton = (text: string, months: number) => {
      const b = el("button", { type: "button", className: "cal-nav", textContent: text });
      b.addEventListener("click", () => {
        if (!blocked && game.moveMonths(months)) render();
      });
      return b;
    };
    const title = el("span", { className: "cal-title" });
    const nav = el("div", { className: "cal-navbar" }, navButton("«", -12), navButton("‹", -1), title, navButton("›", 1), navButton("»", 12));
    const head = el("div", { className: "cal-head" });
    const grid = el("div", { className: "cal-grid" });
    const calendar = el("div", { className: "cal-calendar" }, nav, head, grid);
    const choices = el("div", { className: "cal-choices" });
    const ok = el("button", { type: "button", className: "cal-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const score = createScore();
    score.element.classList.add("cal-score");
    root.append(question, el("div", { className: "cal-main" }, calendar, choices, ok), score.element);

    let game: CalendarGame;
    let blocked = false;
    let cancelError = () => {};

    function setLevel(index: number) {
      cancelError();
      game = new CalendarGame(levels[index]);
      const days = [...Array(7).keys()].map((i) => (i + firstDay()) % 7);
      head.replaceChildren(...days.map((d) => el("span", { textContent: dayName(d, "short") })));
      choices.replaceChildren(
        ...days.map((d) => {
          const b = el("button", { type: "button", textContent: dayName(d, "long") });
          b.addEventListener("click", () => {
            if (blocked) return;
            game.dayOfWeek = d;
            check();
          });
          return b;
        }),
      );
      const dow = game.config.mode === "findDayOfWeek";
      choices.hidden = !dow;
      ok.hidden = dow;
      nav.classList.toggle("locked", !game.config.navigationBarVisible);
      score.set(0, game.questions.length);
      ask();
    }

    function ask() {
      blocked = false;
      question.textContent = ctx.tr(game.question.question);
      game.day = 1;
      game.year = game.config.visibleYear;
      game.month = game.config.visibleMonth;
      render();
    }

    function render() {
      const d = new Date(game.year, game.month, 1);
      const t = d.toLocaleDateString(tag(), { month: "long", year: "numeric" });
      title.textContent = cap(t);
      for (const b of nav.querySelectorAll<HTMLButtonElement>(".cal-nav")) b.disabled = !game.config.navigationBarVisible;
      const selectable = game.config.mode !== "findDayOfWeek" && game.config.mode !== "findMonthOnly";
      grid.replaceChildren(
        ...monthGrid(game.year, game.month, firstDay()).flat().map((day) => {
          if (!day) return el("span", { className: "cal-empty" });
          const b = el("button", { type: "button", className: "cal-day", textContent: String(day) });
          b.classList.toggle("selected", selectable && day === game.day);
          b.disabled = !selectable;
          b.addEventListener("click", () => {
            if (blocked) return;
            game.day = day;
            render();
          });
          return b;
        }),
      );
    }

    function check() {
      if (blocked) return;
      blocked = true;
      if (game.check()) {
        score.set(game.index + 1, game.questions.length);
        ctx.sounds.play("good");
        score.win(() => {
          if (game.next()) ask();
          else ctx.bonus.good(() => ctx.nextLevel(), "lion");
        });
      } else {
        ctx.sounds.play("bad");
        cancelError = flashError(calendar, () => (blocked = false));
      }
    }
    ok.addEventListener("click", check);

    return {
      get levelCount() {
        return levels.length;
      },
      setLevel,
      onKey(e) {
        if (e.key === "Enter" && !ok.hidden) {
          check();
          return true;
        }
        const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
        if (moves[e.key] && game.config.mode !== "findDayOfWeek" && game.config.mode !== "findMonthOnly" && !blocked) {
          const max = new Date(game.year, game.month + 1, 0).getDate();
          game.day = Math.min(max, Math.max(1, game.day + moves[e.key]));
          render();
          return true;
        }
        if ((e.key === "PageUp" || e.key === "PageDown") && game.config.navigationBarVisible && !blocked) {
          if (game.moveMonths(e.key === "PageUp" ? -1 : 1)) render();
          return true;
        }
        return false;
      },
      destroy() {
        cancelError();
      },
    };
  },
};
