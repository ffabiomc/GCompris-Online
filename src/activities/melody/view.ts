// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/melody/Melody.qml: a knock, then the
// xylophone plays a melody; click the bars in the same order.

import "./melody.css";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine } from "../../core/types";
import { LEVELS, melodyFor } from "./engine";

export const melodyEngine: Engine = {
  create(ctx: ActivityContext) {
    const res = (f: string) => `activities/melody/resource/${f}`;
    const root = ctx.root;
    root.classList.add("melody");
    const parts = [0, 1, 2, 3].map((i) => {
      const b = el("button", { type: "button", className: "ml-part" }, el("img", { src: ctx.asset(res(`xylofon_part${i + 1}.svg`)), alt: "" }));
      b.style.setProperty("--i", String(i));
      b.addEventListener("click", () => press(i));
      return b;
    });
    const xylo = el("div", { className: "ml-xylo" }, el("img", { className: "ml-base", src: ctx.asset(res("xylofon.svg")), alt: "" }), ...parts);
    const repeat = el("button", { type: "button", className: "ml-repeat" }, el("img", { src: ctx.asset("core/resource/bar_repeat.svg"), alt: "" }));
    repeat.setAttribute("aria-label", ctx.t("repeat"));
    const score = createScore();
    root.append(el("div", { className: "ml-top" }, repeat, score.element), xylo);

    let level = 0;
    let sub = 0;
    let question: number[] = [];
    let interval = 1000;
    let answer: number[] = [];
    let playing = false;
    let blocked = false;
    const timers: number[] = [];
    let cancelError = () => {};
    const later = (f: () => void, ms: number) => timers.push(window.setTimeout(f, ms));
    const clear = () => timers.splice(0).forEach(clearTimeout);

    function hit(i: number) {
      ctx.sounds.playFile(res(`xylofon_son${i + 1}.wav`));
      parts[i].animate([{ scale: 1 }, { scale: 0.95 }, { scale: 1 }], { duration: 300, easing: "ease-out" });
    }

    /** repeat: the knock, then the notes. */
    function play() {
      clear();
      playing = true;
      answer = [];
      ctx.sounds.playFile(res("knock.wav"));
      question.forEach((n, k) => later(() => hit(n), 1000 + k * interval));
      later(() => (playing = false), 1000 + (question.length - 1) * interval + 300);
    }

    function newQuestion() {
      ({ notes: question, interval } = melodyFor(level));
      answer = [];
      blocked = false;
    }

    function press(i: number) {
      if (playing || blocked) return;
      hit(i);
      answer.push(i);
      if (answer.length < question.length) return;
      blocked = true;
      later(() => {
        if (answer.join() === question.join()) {
          sub++;
          score.set(sub, 5);
          ctx.sounds.playFile("core/resource/sounds/completetask.wav");
          score.win(() => {
            if (sub >= 5) ctx.bonus.good(() => ctx.nextLevel(), "note");
            else {
              newQuestion();
              later(play, 1000);
            }
          });
        } else {
          ctx.sounds.playFile("core/resource/sounds/crash.wav");
          cancelError = flashError(xylo, () => {
            blocked = false;
            later(play, 1000);
          });
        }
      }, 500);
    }
    repeat.addEventListener("click", () => !blocked && play());

    return {
      levelCount: LEVELS,
      setLevel(i) {
        clear();
        cancelError();
        level = i;
        sub = 0;
        score.set(0, 5);
        newQuestion();
        later(play, 1000);
      },
      onKey(e) {
        const n = Number(e.key);
        if (n >= 1 && n <= 4) press(n - 1);
        else if (e.key === " " || e.key === "Enter") !blocked && play();
        else return false;
        return true;
      },
      destroy() {
        clear();
        cancelError();
      },
    };
  },
};
