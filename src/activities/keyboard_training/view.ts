// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/keyboard_training/Keyboard_training.qml:
// a letter is shown, type it on the keyboard (or on the on-screen keyboard
// with the letters of the level, on touch screens).

import "./keyboard_training.css";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import { getLocale } from "../../core/i18n";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine } from "../../core/types";
import { soundFilenameForChar, voicesLocale } from "../../core/voices";
import { keyboardRows, type WordLevel } from "../gletters/engine";
import { letterOrder, withCase } from "./engine";

export const keyboardTrainingEngine: Engine = {
  settings: () => [{ type: "toggle", key: "uppercase", label: "uppercaseOnly", default: 0 }],
  create(ctx: ActivityContext) {
    const root = ctx.root;
    root.classList.add("keyboard-training");
    root.style.backgroundImage = `url("${ctx.asset("activities/menu/resource/background.svg")}")`;
    const question = el("p", { className: "kt-question" });
    const score = createScore();
    const keyboard = el("div", { className: "kt-keyboard" });
    keyboard.hidden = !matchMedia("(pointer: coarse)").matches;
    root.append(question, keyboard, el("div", { className: "kt-score" }, score.element));

    let levels: WordLevel[] = [];
    let level = 0;
    let order: string[] = [];
    let sub = 0;
    let locked = true;
    let cancelError = () => {};
    const upper = () => Boolean(ctx.settings.uppercase);

    async function load() {
      const loc = voicesLocale(getLocale());
      for (const name of [...new Set([loc, loc.split("_")[0], "en"])]) {
        try {
          const res = await fetch(ctx.asset(`activities/gletters/resource/default-${name}.json`));
          if (res.ok) {
            levels = (await res.json()).levels;
            return;
          }
        } catch {
          /* next */
        }
      }
    }

    function setLevel(i: number) {
      cancelError();
      level = i;
      order = letterOrder(levels[i].words);
      sub = 0;
      score.set(0, order.length);
      const rows = keyboardRows(levels[i].words.map((w) => withCase(w, upper())), "letter", getLocale());
      keyboard.replaceChildren(
        ...rows.map((r) =>
          el(
            "div",
            { className: "kt-row" },
            ...r.map((k) => {
              const b = el("button", { type: "button", className: "kt-key", textContent: k });
              b.addEventListener("click", () => press(k));
              return b;
            }),
          ),
        ),
      );
      ask();
    }

    function ask() {
      question.textContent = withCase(order[sub], upper());
      locked = false;
    }

    function press(text: string) {
      if (locked) return;
      locked = true;
      if (withCase(text, upper()) !== question.textContent) {
        ctx.sounds.playFile("core/resource/sounds/crash.wav");
        cancelError = flashError(question, () => (locked = false));
        return;
      }
      ctx.voices.play(`alphabet/${soundFilenameForChar(text.toLowerCase())}`, text);
      question.animate([{ scale: 1 }, { scale: 1.3 }, { scale: 1 }], { duration: 400 });
      sub++;
      score.set(sub, order.length);
      score.win(() => {
        if (sub >= order.length) {
          question.textContent = "";
          ctx.bonus.good(() => ctx.nextLevel(), "flower");
        } else ask();
      });
    }

    return {
      get levelCount() {
        return levels.length || 1;
      },
      ready: load(),
      setLevel,
      onSettingsChanged() {
        setLevel(level);
      },
      onKey(e) {
        if ([...e.key].length !== 1 || !e.key.trim()) return false;
        press(e.key);
        return true;
      },
      destroy() {
        cancelError();
      },
    };
  },
};
