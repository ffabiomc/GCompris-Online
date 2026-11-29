// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/positions/Positions.qml and
// BoxBoyPosition.qml. Odd levels: choose the picture for the sentence;
// even levels: choose the word for the picture.

import "./positions.css";
import { el, shuffle } from "../../core/core";
import { flashError } from "../../core/error";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { boyPlacement, choices, type PositionsLevel, type Question } from "./engine";

type Tr = Record<string, string>;

export const positionsEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as PositionsLevel<Tr>[]);
    const res = (f: string) => ctx.asset(`activities/positions/resource/${f}`);
    const root = ctx.root;
    root.classList.add("positions");
    root.style.backgroundImage = `url("${ctx.asset("activities/family/resource/background.svg")}")`;

    const question = el("p", { className: "pos-question" });
    const picture = el("div", { className: "pos-picture" });
    const answers = el("div", { className: "pos-answers" });
    const ok = el("button", { type: "button", className: "pos-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const score = createScore();
    const answersBox = el("div", { className: "pos-answers-box" }, answers);
    const main = el("div", { className: "pos-main" }, question, picture, answersBox);
    root.append(main, el("div", { className: "pos-side" }, score.element, ok));

    /** Core.fitItems: the biggest square cells for the pictures. */
    function fit() {
      const n = options.length || 1;
      const gap = parseFloat(getComputedStyle(answers).columnGap) || 0;
      const w = answersBox.clientWidth;
      const h = answersBox.clientHeight;
      let best = 0;
      let bestCols = 1;
      for (let cols = 1; cols <= n; cols++) {
        const rows = Math.ceil(n / cols);
        const size = Math.min((w - (cols - 1) * gap) / cols, (h - (rows - 1) * gap) / rows);
        if (size > best) [best, bestCols] = [size, cols];
      }
      answers.style.setProperty("--cols", String(bestCols));
      answers.style.setProperty("--cell", `${Math.floor(best)}px`);
    }
    const ro = new ResizeObserver(fit);
    ro.observe(answersBox);

    let levelIndex = 0;
    let list: Question<Tr>[] = [];
    let sub = 0;
    let options: Question<Tr>[] = [];
    let selected = -1;
    let blocked = false;
    let cancelError = () => {};

    /** BoxBoyPosition.qml */
    function scene(id: number): HTMLElement {
      const p = boyPlacement(id);
      const box = el("div", { className: "pos-scene" });
      const boy = el("img", { className: `pos-boy ${p.front}`, src: res("boy.svg"), alt: "" });
      boy.style.translate = `calc(-50% + ${p.dx} * var(--box)) calc(-50% + ${p.dy} * var(--box))`;
      const side = (f: string, cls: string) => el("img", { className: `pos-side-img ${cls}`, src: res(f), alt: "" });
      box.append(boy, side("back_side.svg", "back"), side("right_side.svg", "back"), side("left_side.svg", "front"), side("front_side.svg", "front"));
      if (p.lid) box.append(side("top_side.svg", "front"));
      return box;
    }

    function setLevel(i: number) {
      cancelError();
      levelIndex = i;
      const l = levels[i];
      list = l.generateRandomPositions ? shuffle([...l.questions]) : [...l.questions];
      sub = 0;
      score.set(0, list.length);
      startSub();
    }

    const pictureMode = () => levelIndex % 2 === 0;

    function startSub() {
      blocked = false;
      selected = -1;
      ok.disabled = true;
      const q = list[sub];
      options = choices(list, sub);
      root.classList.toggle("words", !pictureMode());
      question.textContent = ctx.tr(q.text);
      question.hidden = !pictureMode();
      picture.replaceChildren(...(pictureMode() ? [] : [scene(q.id)]));
      answers.replaceChildren(
        ...options.map((o, k) => {
          const b = el("button", { type: "button", className: "pos-answer" });
          if (pictureMode()) b.append(scene(o.id));
          else b.textContent = ctx.tr(o.position);
          b.addEventListener("click", () => select(k));
          return b;
        }),
      );
      answers.style.setProperty("--n", String(options.length));
      fit();
    }

    function select(k: number) {
      if (blocked) return;
      selected = k;
      [...answers.children].forEach((b, j) => b.classList.toggle("selected", j === k));
      ok.disabled = false;
    }

    function verify() {
      if (blocked || selected < 0) return;
      blocked = true;
      ok.disabled = true;
      if (options[selected].id === list[sub].id) {
        ctx.sounds.playFile("core/resource/sounds/completetask.wav");
        sub++;
        score.set(sub, list.length);
        score.win(() => {
          if (sub >= list.length) ctx.bonus.good(() => ctx.nextLevel(), "flower");
          else startSub();
        });
      } else {
        ctx.sounds.playFile("core/resource/sounds/crash.wav");
        cancelError = flashError(answers.children[selected] as HTMLElement, () => {
          blocked = false;
          ok.disabled = false;
        });
      }
    }
    ok.addEventListener("click", verify);

    return {
      levelCount: levels.length,
      setLevel,
      onKey(e) {
        const n = options.length;
        if (e.key === "Enter" || e.key === " ") verify();
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") select(selected < 0 ? 0 : (selected + 1) % n);
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") select(selected <= 0 ? n - 1 : selected - 1);
        else return false;
        return true;
      },
      destroy() {
        ro.disconnect();
        cancelError();
      },
    };
  },
};
