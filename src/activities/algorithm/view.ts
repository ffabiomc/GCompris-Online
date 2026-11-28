// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/algorithm/Algorithm.qml: the model row
// follows a pattern; the answer row uses other fruits with the same pattern.
// Pick in the bottom row the fruit that comes next.

import "./algorithm.css";
import { el } from "../../core/core";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine } from "../../core/types";
import { IMAGES, SAMPLES, SUBLEVELS, VISIBLE, makeRound } from "./engine";

export const algorithmEngine: Engine = {
  create(ctx: ActivityContext) {
    const fruit = (n: string) => ctx.asset(`activities/enumerate/resource/${n}.svg`);
    const root = ctx.root;
    root.classList.add("algorithm");
    root.style.backgroundImage = `url("${ctx.asset("activities/algorithm/resource/desert_scene.svg")}")`;

    const question = el("div", { className: "al-row question" });
    const answer = el("div", { className: "al-row answer" });
    const choices = el("div", { className: "al-row choices" });
    const score = createScore();
    root.append(el("div", { className: "al-trays" }, question, answer), choices, score.element);

    let level = 0;
    let sub = 0;
    let model: string[] = [];
    let expected: string[] = [];
    let found = VISIBLE;
    let blocked = false;
    let cursor = 0;

    choices.replaceChildren(
      ...IMAGES.map((n) => {
        const b = el("button", { type: "button", className: "al-choice" }, el("img", { src: fruit(n), alt: "" }));
        b.addEventListener("click", () => choose(n, b));
        return b;
      }),
    );

    function setLevel(i: number) {
      level = i;
      sub = 0;
      start();
    }

    function start() {
      const r = makeRound(level);
      model = r.question;
      expected = r.answer;
      found = VISIBLE;
      blocked = false;
      score.set(sub, SUBLEVELS);
      question.replaceChildren(...model.map((n) => el("img", { className: "al-cell", src: fruit(n), alt: "" })));
      render();
    }

    function render() {
      const cells = expected.slice(0, found).map((n) => el("img", { className: "al-cell", src: fruit(n), alt: "" }));
      if (found < expected.length) cells.push(el("img", { className: "al-cell mark", src: fruit("question_mark"), alt: "?" }));
      answer.replaceChildren(...cells);
      [...choices.children].forEach((b, k) => {
        (b as HTMLButtonElement).disabled = blocked;
        b.classList.toggle("cursor", root.classList.contains("keyboard") && k === cursor);
      });
    }

    function choose(n: string, b: HTMLElement) {
      if (blocked) return;
      if (n !== expected[found]) {
        ctx.sounds.playFile("core/resource/sounds/brick.wav");
        b.classList.remove("wrong");
        void b.offsetWidth;
        b.classList.add("wrong");
        return;
      }
      found++;
      if (found < expected.length) {
        ctx.sounds.playFile("core/resource/sounds/bleep.wav");
        return render();
      }
      blocked = true;
      render();
      sub++;
      score.set(sub, SUBLEVELS);
      ctx.sounds.playFile("core/resource/sounds/completetask.wav");
      score.win(() => {
        if (sub >= SUBLEVELS) ctx.bonus.good(() => ctx.nextLevel(), "tux");
        else start();
      });
    }

    return {
      levelCount: SAMPLES.length,
      setLevel,
      onKey(e) {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          root.classList.add("keyboard");
          cursor = (cursor + (e.key === "ArrowRight" ? 1 : -1) + IMAGES.length) % IMAGES.length;
          render();
          return true;
        }
        if (e.key === " " || e.key === "Enter") {
          root.classList.add("keyboard");
          choose(IMAGES[cursor], choices.children[cursor] as HTMLElement);
          return true;
        }
        return false;
      },
      destroy() {},
    };
  },
};
