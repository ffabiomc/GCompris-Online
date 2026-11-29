// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/binary_bulb/BinaryBulb.qml and
// LightBulb.qml, with the introduction (Tutorial) before the first level.

import "./binary_bulb.css";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import { createScore } from "../../core/score";
import { showTutorial } from "../../core/tutorial";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { bulbValues, levelNumbers, total, type BulbLevel } from "./engine";

export const binaryBulbEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as BulbLevel[]);
    const res = (f: string) => ctx.asset(`activities/binary_bulb/resource/${f}`);
    const root = ctx.root;
    root.classList.add("binary-bulb");
    root.style.backgroundImage = `url("${ctx.asset("activities/digital_electricity/resource/texture01.webp")}")`;

    const question = el("p", { className: "bb-question" });
    const bulbsBox = el("div", { className: "bb-bulbs" });
    const sum = el("p", { className: "bb-sum" });
    const ok = el("button", { type: "button", className: "bb-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const score = createScore();
    root.append(question, bulbsBox, el("div", { className: "bb-bottom" }, sum, ok, score.element));

    let level: BulbLevel;
    let numbers: number[] = [];
    let sub = 0;
    let on: boolean[] = [];
    let cursor = -1;
    let blocked = false;
    let cancelError = () => {};
    let pending = -1;

    /** A row of bulbs for the tutorial and the game. */
    function bulbRow(states: boolean[], showValues: boolean, onClick?: (i: number) => void): HTMLElement[] {
      const values = bulbValues(states.length);
      return states.map((s, i) => {
        const b = el(
          "button",
          { type: "button", className: "bb-bulb" },
          el("span", { className: "bb-value", textContent: showValues ? String(values[i]) : "" }),
          el("img", { src: res(s ? "bulb_on.svg" : "bulb_off.svg"), alt: "" }),
          el("span", { className: "bb-bit", textContent: s ? "1" : "0" }),
        );
        b.classList.toggle("on", s);
        if (onClick) b.addEventListener("click", () => onClick(i));
        else b.tabIndex = -1;
        return b;
      });
    }

    const row = (states: boolean[]) => () => el("div", { className: "bb-bulbs tutorial-row" }, ...bulbRow(states, true));
    const image = (f: string) => () => el("img", { className: "bb-tutorial-image", src: res(f), alt: "" });
    const table = () => () =>
      el(
        "pre",
        { className: "bb-table" },
        Array.from({ length: 16 }, (_, n) => `${n} = ${n.toString(2).padStart(4, "0")}`)
          .reduce((rows: string[], line, i) => {
            if (i < 8) rows.push(line);
            else rows[i - 8] += `      ${line}`;
            return rows;
          }, [])
          .join("\n"),
      );
    const steps = [
      { text: ctx.t("bbTutorial1"), content: table() },
      { text: ctx.t("bbTutorial2"), content: image("transistor.svg") },
      { text: ctx.t("bbTutorial3"), content: row([false, true]) },
      { text: ctx.t("bbTutorial4"), content: row(Array(8).fill(true)) },
      { text: ctx.t("bbTutorial5"), content: row(Array(8).fill(false)) },
      { text: ctx.t("bbTutorial6"), content: row([false, true, false, true]) },
      { text: ctx.t("bbTutorial7"), content: row([false, true, false, true]) },
      { text: ctx.t("bbTutorial8"), content: image("multipleTwo.svg") },
    ];
    let tutorial: ReturnType<typeof showTutorial> | null = showTutorial(ctx, steps, () => {
      tutorial = null;
      if (pending >= 0) setLevel(pending);
    });

    function setLevel(i: number) {
      if (tutorial) {
        pending = i;
        return;
      }
      cancelError();
      level = levels[i];
      numbers = levelNumbers(level);
      sub = 0;
      start();
    }

    function start() {
      on = Array(level.bulbCount).fill(false);
      cursor = -1;
      blocked = false;
      score.set(sub, numbers.length);
      question.textContent = ctx.t("bbQuestion").replace("%1", String(numbers[sub]));
      render();
    }

    function render() {
      bulbsBox.replaceChildren(...bulbRow(on, level.bulbValueVisible, toggle));
      [...bulbsBox.children].forEach((b, k) => {
        (b as HTMLButtonElement).disabled = blocked;
        b.classList.toggle("cursor", k === cursor);
      });
      bulbsBox.style.setProperty("--count", String(on.length));
      sum.hidden = !level.enableHelp;
      sum.textContent = String(total(on, on.length));
      ok.disabled = blocked;
    }

    function toggle(i: number) {
      if (blocked) return;
      on[i] = !on[i];
      cursor = i;
      ctx.sounds.playFile("core/resource/sounds/scroll.wav");
      render();
    }

    function check() {
      if (blocked) return;
      blocked = true;
      render();
      if (total(on, on.length) === numbers[sub]) {
        sub++;
        score.set(sub, numbers.length);
        ctx.sounds.playFile("core/resource/sounds/completetask.wav");
        score.win(() => {
          if (sub >= numbers.length) ctx.bonus.good(() => ctx.nextLevel(), "lion");
          else start();
        });
      } else {
        ctx.sounds.playFile("core/resource/sounds/crash.wav");
        cancelError = flashError(bulbsBox, () => {
          blocked = false;
          render();
        });
      }
    }

    ok.addEventListener("click", check);

    return {
      levelCount: levels.length,
      setLevel,
      onKey(e) {
        if (tutorial) return tutorial.key(e);
        if (blocked) return false;
        if (e.key === "Enter") check();
        else if (e.key === " " && cursor >= 0) toggle(cursor);
        else if (e.key === "ArrowLeft") cursor = cursor <= 0 ? on.length - 1 : cursor - 1;
        else if (e.key === "ArrowRight") cursor = (cursor + 1) % on.length;
        else return false;
        render();
        return true;
      },
      destroy() {
        cancelError();
      },
    };
  },
};
