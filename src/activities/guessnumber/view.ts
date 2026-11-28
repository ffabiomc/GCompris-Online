// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/guessnumber/Guessnumber.qml and Helico.qml.

import "./guessnumber.css";
import { el } from "../../core/core";
import { getLocale } from "../../core/i18n";
import { createNumPad } from "../../core/numpad";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { Guess, type GuessLevel } from "./engine";

export const guessnumberEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as GuessLevel[]);
    const root = ctx.root;
    root.classList.add("guessnumber");
    const fmt = new Intl.NumberFormat(getLocale().replace("_", "-").split("@")[0]);

    const instruction = el("p", { className: "gn-instruction" });
    const info = el("p", { className: "gn-info" });
    info.setAttribute("aria-live", "polite");
    const answer = el("p", { className: "gn-answer", textContent: "0" });
    const ok = el("button", { type: "button", className: "gn-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const helico = el("img", { className: "gn-helico", src: ctx.asset("activities/planegame/resource/tuxhelico.svg"), alt: "" });
    const area = el("div", { className: "gn-area" }, helico);
    const cave = el("img", { className: "gn-cave", src: ctx.asset("activities/guessnumber/resource/cave.svg"), alt: "" });
    const numpad = createNumPad((v) => {
      answer.textContent = fmt.format(Number(v || 0));
      ok.disabled = blocked || !Number(v);
    });
    root.append(
      cave,
      el("div", { className: "gn-top" }, instruction, el("div", { className: "gn-row" }, info, el("div", { className: "gn-answer-box" }, answer, ok))),
      area,
      numpad.element,
    );

    let game: Guess;
    let blocked = false;

    function move(diffX: number, diffY: number, exit = false) {
      helico.style.setProperty("--x", String(1 - diffX));
      helico.style.setProperty("--y", String(diffY));
      helico.classList.toggle("exit", exit);
      helico.classList.remove("advancing");
      void helico.offsetWidth;
      helico.classList.add("advancing");
    }

    function setLevel(i: number) {
      const l = levels[i];
      game = new Guess(l);
      blocked = false;
      instruction.textContent = ctx.t("gnBetween").replace("%1", fmt.format(l.minNumber)).replace("%2", fmt.format(l.maxNumber));
      info.textContent = "";
      info.hidden = true;
      numpad.maxDigits = String(l.maxNumber).length;
      numpad.enabled = true;
      numpad.reset();
      helico.classList.remove("exit", "advancing");
      helico.style.setProperty("--x", "0");
      helico.style.setProperty("--y", "0");
    }

    function check() {
      const v = Number(numpad.answer);
      if (blocked || !v) return;
      const r = game.answer(v);
      info.hidden = false;
      if (r.result === "found") {
        blocked = true;
        numpad.enabled = false;
        ok.disabled = true;
        info.textContent = ctx.t("gnFound");
        ctx.sounds.playFile("activities/guessnumber/resource/helicopter.wav");
        move(0, 0, true);
        ctx.bonus.good(() => ctx.nextLevel(), "tux");
      } else {
        info.textContent = ctx.t(r.result === "high" ? "gnHigh" : "gnLow");
        move(r.diffX, r.diffY);
      }
    }

    ok.addEventListener("click", check);

    return {
      levelCount: levels.length,
      setLevel,
      onKey(e) {
        if (e.key === "Enter") {
          check();
          return true;
        }
        return numpad.key(e);
      },
      destroy() {},
    };
  },
};
