// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/colors/FindIt.qml and ColorItem.qml.

import "./findit.css";
import { el } from "../../core/core";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { FindRound, type FindItem } from "./engine";

export const finditEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.map((f) => f.data[0] as FindItem[]);
    const root = ctx.root;
    root.classList.add("findit");
    root.style.backgroundImage = `url("${ctx.asset(String(ctx.info.options.background))}")`;

    const question = el("p", { className: "fi-question" });
    question.setAttribute("aria-live", "polite");
    const repeat = el("button", { type: "button", className: "fi-repeat" }, el("img", { src: ctx.asset("core/resource/bar_repeat.svg"), alt: "" }));
    repeat.setAttribute("aria-label", "🔊");
    const grid = el("div", { className: "fi-grid" });
    const score = createScore();
    score.element.classList.add("fi-score");
    root.append(question, grid, repeat, score.element);

    let round: FindRound;
    let nodes: HTMLButtonElement[] = [];
    let locked = false;
    let focusIndex = 0;

    const hasAudio = (it: FindItem) => Boolean(it.audio);

    function say() {
      const a = round.current.audio;
      if (!a) return;
      if (typeof a === "string") ctx.sounds.playFile(a);
      else ctx.voices.play(a.voice, ctx.tr(round.current.text));
    }

    function ask() {
      question.classList.remove("show");
      void question.offsetWidth;
      question.textContent = ctx.tr(round.current.text);
      question.classList.add("show");
      repeat.hidden = !hasAudio(round.current) || (typeof round.current.audio !== "string" && !ctx.voices.available());
      say();
      locked = false;
    }

    function layout() {
      const n = nodes.length || 1;
      const w = grid.clientWidth;
      const h = grid.clientHeight;
      // Core.fitItems upstream: the largest square cell that fits n items.
      let best = 0;
      for (let cols = 1; cols <= n; cols++) {
        const rows = Math.ceil(n / cols);
        best = Math.max(best, Math.min(w / cols, h / rows));
      }
      grid.style.setProperty("--item", `${Math.floor(best * 0.9)}px`);
    }
    const resize = new ResizeObserver(layout);
    resize.observe(grid);

    function setLevel(index: number) {
      round = new FindRound(levels[index]);
      score.set(0, round.questions.length);
      nodes = round.layout.map((it) => {
        const b = el("button", { type: "button", className: "fi-item" }, el("img", { src: ctx.asset(it.image), alt: "" }));
        b.addEventListener("click", () => select(it, b));
        return b;
      });
      grid.replaceChildren(...nodes);
      focusIndex = 0;
      layout();
      ask();
    }

    function select(it: FindItem, node: HTMLButtonElement) {
      if (locked) return;
      locked = true;
      if (round.isRight(it)) {
        ctx.sounds.play("good");
        node.classList.add("found");
        score.set(round.index + 1, round.questions.length);
        score.win(() => {});
        setTimeout(() => {
          node.classList.remove("found");
          if (round.next()) ask();
          else {
            question.classList.remove("show");
            ctx.bonus.good(() => ctx.nextLevel(), "flower");
          }
        }, 900);
      } else {
        ctx.sounds.play("bad");
        node.classList.add("wrong");
        setTimeout(() => {
          node.classList.remove("wrong");
          locked = false;
        }, 900);
      }
    }

    repeat.addEventListener("click", () => !locked && say());

    return {
      get levelCount() {
        return levels.length;
      },
      setLevel,
      onKey(e) {
        const moves: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
        if (e.key in moves) {
          focusIndex = (focusIndex + moves[e.key] + nodes.length) % nodes.length;
          nodes[focusIndex].focus();
          return true;
        }
        if (e.key === "Tab" && !repeat.hidden) {
          say();
          return true;
        }
        return false;
      },
      destroy() {
        resize.disconnect();
      },
    };
  },
};
