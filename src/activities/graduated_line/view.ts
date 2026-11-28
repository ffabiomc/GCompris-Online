// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/graduated_line_read/GraduatedLineRead.qml
// (graduated_line_read and graduated_line_use).

import "./graduated.css";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import { getLocale } from "../../core/i18n";
import { createNumPad, type NumPad } from "../../core/numpad";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { GraduatedLine, type LineMode, type LineRules, type Ruler } from "./engine";

export const graduatedLineEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const mode = (ctx.info.options.mode as LineMode) ?? "tick2number";
    const levels = levelFiles.flatMap((f) => (f.data as { rules: LineRules }[]).map((d) => d.rules));
    const tag = () => getLocale().split("@")[0].replace("_", "-");
    const sep = () => (1.5).toLocaleString(tag()).replace(/\d/g, "") || ",";
    const rtl = () => ["ar", "he", "fa", "ur"].includes(getLocale().slice(0, 2));
    const root = ctx.root;
    root.classList.add("graduated", mode);
    root.style.backgroundImage = `url("${ctx.asset("activities/chess/resource/background-wood.svg")}")`;

    const instruction = el("p", { className: "gl-instruction", textContent: ctx.t(mode === "tick2number" ? "glRead" : "glUse") });
    const cursorRow = el("div", { className: "gl-cursors" });
    const ticks = el("div", { className: "gl-ticks" });
    const left = el("span", { className: "gl-limit" });
    const right = el("span", { className: "gl-limit" });
    const ruler = el("div", { className: "gl-ruler" }, left, el("div", { className: "gl-scale" }, cursorRow, ticks), right);
    const prev = el("button", { type: "button", className: "gl-move" }, el("img", { src: ctx.asset("core/resource/arrow_left.svg"), alt: "←" }));
    const next = el("button", { type: "button", className: "gl-move" }, el("img", { src: ctx.asset("core/resource/arrow_right.svg"), alt: "→" }));
    const box = el("span", { className: "gl-box" });
    const mover = el("div", { className: "gl-mover" }, prev, box, next);
    mover.hidden = mode !== "number2tick";
    const ok = el("button", { type: "button", className: "gl-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const score = createScore();
    score.element.classList.add("gl-score");
    root.append(instruction, ruler, mover, ok, score.element);

    let line: GraduatedLine;
    let r: Ruler;
    let sub = 0;
    let cursor = 0;
    let blocked = false;
    let numpad: NumPad | null = null;
    let input: HTMLElement | null = null;
    let cancelError = () => {};

    function setLevel(index: number) {
      cancelError();
      line = new GraduatedLine(levels[index], mode);
      sub = 0;
      score.set(0, levels[index].nbOfQuestions);
      numpad?.element.remove();
      numpad = null;
      if (mode === "tick2number") {
        numpad = createNumPad(
          (v) => {
            if (input) input.textContent = v;
            update();
          },
          line.denominator !== 1 ? { decimal: sep() } : {},
        );
        root.append(numpad.element);
      }
      question();
    }

    function question() {
      r = line.next();
      cursor = r.cursor;
      blocked = false;
      if (numpad) {
        numpad.reset();
        numpad.maxDigits = line.maxLength(r);
      }
      box.textContent = line.format(r.values[r.solution], sep());
      ruler.style.setProperty("--n", String(r.values.length));
      ruler.classList.toggle("rtl", rtl());
      left.textContent = line.format(r.values[rtl() ? r.values.length - 1 : 0], sep());
      right.textContent = line.format(r.values[rtl() ? 0 : r.values.length - 1], sep());
      ticks.replaceChildren(
        ...r.thickness.map((t) => {
          const tick = el("span", { className: "gl-tick" });
          tick.style.setProperty("--t", String(t));
          return tick;
        }),
      );
      render();
    }

    function render() {
      cursorRow.replaceChildren(
        ...r.values.map((_, i) => {
          const slot = el("span", { className: "gl-slot" });
          if (i !== cursor) return slot;
          if (mode === "number2tick") slot.append(el("img", { src: ctx.asset("activities/graduated_line_read/arrow.svg"), alt: "" }));
          else {
            input = el("span", { className: "gl-input", textContent: numpad?.answer ?? "" });
            input.setAttribute("aria-live", "polite");
            slot.append(input);
          }
          return slot;
        }),
      );
      update();
    }

    function update() {
      ok.hidden = mode === "tick2number" && !(numpad?.answer ?? "");
      if (numpad) numpad.enabled = !blocked;
    }

    function move(d: number) {
      if (blocked || mode !== "number2tick") return;
      if (rtl()) d = -d;
      const c = cursor + d;
      if (c < 1 || c > r.values.length - 2) return;
      cursor = c;
      ctx.sounds.playFile("core/resource/sounds/audioclick.wav");
      render();
    }
    prev.addEventListener("click", () => move(-1));
    next.addEventListener("click", () => move(1));

    function check() {
      if (blocked || ok.hidden) return;
      blocked = true;
      update();
      const good = line.check(r, { typed: numpad?.answer, tick: cursor });
      if (good) {
        sub++;
        score.set(sub, line.rules.nbOfQuestions);
        ctx.sounds.play("good");
        if (mode === "number2tick") {
          // Show the number above the tick it was placed on.
          const slot = cursorRow.children[cursor];
          slot.append(el("span", { className: "gl-input", textContent: box.textContent }));
        }
        score.win(() => {
          if (sub >= line.rules.nbOfQuestions) ctx.bonus.good(() => ctx.nextLevel(), "flower");
          else question();
        });
      } else {
        ctx.sounds.play("bad");
        cancelError = flashError(ruler, () => {
          blocked = false;
          update();
        });
      }
    }
    ok.addEventListener("click", check);

    return {
      get levelCount() {
        return levels.length;
      },
      setLevel,
      onKey(e) {
        if (e.key === "Enter" || e.key === " ") {
          check();
          return true;
        }
        if (mode === "number2tick" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
          move(e.key === "ArrowLeft" ? -1 : 1);
          return true;
        }
        return Boolean(numpad && !blocked && numpad.key(e));
      },
      destroy() {
        cancelError();
      },
    };
  },
};
