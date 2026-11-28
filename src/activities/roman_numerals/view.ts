// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/roman_numerals/RomanNumerals.qml: convert
// roman numbers to arabic and back, with the converted value of the answer
// shown as a hint (toggled by the hint button) and the rules explained.

import "./roman_numerals.css";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine } from "../../core/types";
import { LEVELS, isCorrect, questions, toArabic, toRoman, type RomanLevel } from "./engine";

const ROMAN = ["I", "V", "X", "L", "C", "D", "M"];
const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

export const romanNumeralsEngine: Engine = {
  create(ctx: ActivityContext) {
    const res = (f: string) => ctx.asset(`activities/roman_numerals/resource/${f}`);
    const root = ctx.root;
    root.classList.add("roman");

    const question = el("p", { className: "rn-question" });
    question.setAttribute("aria-live", "polite");
    const input = el("div", { className: "rn-input" });
    const feedback = el("div", { className: "rn-feedback" });
    const instruction = el("p", { className: "rn-instruction" });
    const score = createScore();
    const ok = el("button", { type: "button", className: "rn-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const hint = el("button", { type: "button", className: "rn-hint" }, el("img", { src: ctx.asset("core/resource/bar_hint.svg"), alt: "" }));
    hint.setAttribute("aria-label", ctx.t("hint"));
    const keys = el("div", { className: "rn-keys" });

    root.append(
      question,
      el(
        "div",
        { className: "rn-main" },
        el("div", { className: "rn-answer" }, input, feedback),
        el("div", { className: "rn-side" }, score.element, ok, hint),
      ),
      instruction,
      keys,
    );

    let level: RomanLevel;
    let list: (string | number)[] = [];
    let index = 0;
    let answer = "";
    let blocked = false;
    let cancelError = () => {};

    function setLevel(i: number) {
      cancelError();
      level = LEVELS[i];
      list = questions(level);
      index = 0;
      root.style.backgroundImage = `url("${res(level.toArabic ? "arabian-building.svg" : "roman-building.svg")}")`;
      instruction.textContent = level.instruction ? ctx.t(`rnInstruction${level.instruction}`) : "";
      instruction.hidden = !level.instruction;
      keys.replaceChildren(
        ...(level.toArabic ? DIGITS : ROMAN).map((k) => {
          const b = el("button", { type: "button", className: "rn-key", textContent: k });
          b.addEventListener("click", () => type(k));
          return b;
        }),
        (() => {
          const b = el("button", { type: "button", className: "rn-key back", textContent: "⌫" });
          b.setAttribute("aria-label", ctx.t("backspace"));
          b.addEventListener("click", backspace);
          return b;
        })(),
      );
      showQuestion();
    }

    function showQuestion() {
      const q = list[index];
      question.textContent = ctx.t(level.toArabic ? "rnToArabic" : "rnToRoman").replace("%1", String(q));
      score.set(index, list.length);
      answer = "";
      blocked = false;
      update();
    }

    /** Longest useful answer, as upstream's maximumLength. */
    const maxLength = () => {
      const q = list[index];
      return (level.toArabic ? String(toArabic(q as string)) : toRoman(q as number)).length + 1;
    };

    function type(k: string) {
      if (blocked || answer.length >= maxLength()) return;
      answer += k;
      update();
    }

    function backspace() {
      if (blocked) return;
      answer = answer.slice(0, -1);
      update();
    }

    function update() {
      input.textContent = answer;
      const value = level.toArabic ? (answer ? toRoman(Number(answer)) : "") : toArabic(answer) || "";
      feedback.textContent = ctx.t(level.toArabic ? "rnRomanValue" : "rnArabicValue").replace("%1", String(value));
      ok.disabled = blocked;
      keys.querySelectorAll("button").forEach((b) => ((b as HTMLButtonElement).disabled = blocked));
    }

    function check() {
      if (blocked) return;
      blocked = true;
      update();
      if (isCorrect(list[index], answer, level.toArabic)) {
        ctx.sounds.playFile("core/resource/sounds/completetask.wav");
        score.set(index + 1, list.length);
        score.win(() => {
          index++;
          if (index >= list.length) ctx.bonus.good(() => ctx.nextLevel(), "tux");
          else showQuestion();
        });
      } else {
        ctx.sounds.playFile("core/resource/sounds/crash.wav");
        cancelError = flashError(input, () => {
          blocked = false;
          update();
        });
      }
    }

    ok.addEventListener("click", check);
    hint.addEventListener("click", () => feedback.classList.toggle("hidden"));

    return {
      levelCount: LEVELS.length,
      setLevel,
      onKey(e) {
        if (e.key === "Enter") {
          check();
          return true;
        }
        if (e.key === "Backspace") {
          backspace();
          return true;
        }
        const k = e.key.toUpperCase();
        if ((level.toArabic ? DIGITS : ROMAN).includes(k)) {
          type(k);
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
