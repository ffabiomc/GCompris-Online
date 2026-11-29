// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/baby_keyboard/Baby_keyboard.qml. The
// on-screen keyboard is shown on touch screens (upstream shows the system
// keyboard of the phone).

import "./baby_keyboard.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { soundFilenameForChar } from "../../core/voices";
import { keyAction, ROWS } from "./engine";

export const babyKeyboardEngine: Engine = {
  create(ctx: ActivityContext) {
    const root = ctx.root;
    root.classList.add("baby-keyboard");
    root.style.backgroundImage = `url("${ctx.asset("activities/menu/resource/background.svg")}")`;
    const typed = el("p", { className: "bk-text" });
    const keyboard = el(
      "div",
      { className: "bk-keyboard" },
      ...ROWS.map((r) =>
        el(
          "div",
          { className: "bk-row" },
          ...r.map((k) => {
            const b = el("button", { type: "button", className: "bk-key", textContent: k });
            b.addEventListener("click", () => press(k));
            return b;
          }),
        ),
      ),
    );
    keyboard.hidden = !matchMedia("(pointer: coarse)").matches;
    root.append(typed, keyboard);

    function press(key: string): boolean {
      const action = keyAction(key);
      if (action === "char") {
        typed.textContent = key.toLocaleUpperCase();
        if (ctx.voices.available()) ctx.voices.play(`alphabet/${soundFilenameForChar(key.toLowerCase())}`, key);
        else ctx.sounds.playFile("core/resource/sounds/bleep.wav");
      } else if (action === "click") {
        ctx.voices.stop();
        ctx.sounds.playFile("core/resource/sounds/audioclick.wav");
        typed.textContent = "";
      }
      return action !== null;
    }

    return {
      levelCount: 1,
      setLevel() {
        typed.textContent = "";
      },
      onKey(e) {
        if (e.ctrlKey || e.metaKey || e.altKey) return false;
        return press(e.key);
      },
      destroy() {
        ctx.voices.stop();
      },
    };
  },
};
