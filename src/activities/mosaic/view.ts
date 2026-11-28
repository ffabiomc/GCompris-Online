// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/mosaic/Mosaic.qml: copy the model (top)
// into the answer grid by picking an image in the selector (bottom).

import "./mosaic.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { Mosaic, type MosaicLevel } from "./engine";

export const mosaicEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as MosaicLevel[]);
    const res = (f: string) => ctx.asset(`activities/mosaic/resource/${f}`);
    const root = ctx.root;
    root.classList.add("mosaic");
    root.style.backgroundImage = `url("${res("background.svg")}")`;

    const question = el("div", { className: "mo-grid question" });
    const answer = el("div", { className: "mo-grid answer" });
    const selector = el("div", { className: "mo-selector" });
    const boards = el("div", { className: "mo-boards" }, el("div", { className: "mo-slot q" }, question), el("div", { className: "mo-slot a" }, answer));
    const selectorBox = el("div", { className: "mo-selector-box" }, selector);
    root.append(boards, selectorBox);

    /** Core.fitItems: the biggest square size fitting `count` items in the box. */
    function fitChoices() {
      const n = choices.length;
      const w = selectorBox.clientWidth - 8;
      const h = selectorBox.clientHeight - 8;
      if (!n || w <= 0 || h <= 0) return;
      let size = Math.min(w, h);
      while (size > 30 && Math.floor(w / (size + 4)) * Math.floor(h / (size + 4)) < n) size -= 2;
      selector.style.setProperty("--choice", `${Math.min(110, size)}px`);
    }
    const observer = new ResizeObserver(fitChoices);
    observer.observe(selectorBox);

    let game: Mosaic;
    let picked = "";
    let blocked = false;
    let cells: HTMLButtonElement[] = [];
    let choices: HTMLButtonElement[] = [];
    let focus: "selector" | "answer" = "selector";
    let cursor = 0;

    function setLevel(i: number) {
      const l = levels[i];
      game = new Mosaic(l);
      picked = "";
      blocked = false;
      focus = "selector";
      cursor = 0;
      boards.classList.toggle("smaller", l.modelDisplayLayout === "smaller");
      for (const g of [question, answer]) {
        g.style.setProperty("--cols", String(game.columns));
        g.style.setProperty("--rows", String(game.rows));
      }
      question.replaceChildren(...game.question.map((q) => el("span", { className: "mo-cell" }, el("img", { src: res(q), alt: "" }))));
      cells = game.answer.map((_, k) => {
        const b = el("button", { type: "button", className: "mo-cell" }, el("img", { alt: "" }));
        b.addEventListener("click", () => place(k));
        return b;
      });
      answer.replaceChildren(...cells);
      selector.style.setProperty("--count", String(l.images.length));
      choices = l.images.map((img) => {
        const b = el("button", { type: "button", className: "mo-choice" }, el("img", { src: res(img), alt: "" }));
        b.addEventListener("click", () => pick(img));
        return b;
      });
      selector.replaceChildren(...choices);
      fitChoices();
      render();
    }

    function render() {
      const kb = root.classList.contains("keyboard");
      cells.forEach((c, k) => {
        (c.firstElementChild as HTMLImageElement).src = res(game.answer[k]);
        c.disabled = blocked;
        c.classList.toggle("cursor", kb && focus === "answer" && k === cursor);
      });
      choices.forEach((c, k) => {
        c.classList.toggle("selected", game.level.images[k] === picked);
        c.classList.toggle("cursor", kb && focus === "selector" && k === cursor);
      });
    }

    function pick(img: string) {
      if (blocked) return;
      picked = img;
      ctx.sounds.playFile("core/resource/sounds/scroll.wav");
      render();
    }

    function place(k: number) {
      if (blocked || !picked) return;
      ctx.sounds.playFile("activities/redraw/resource/brush.wav");
      game.set(k, picked);
      render();
      if (game.done) {
        blocked = true;
        render();
        ctx.bonus.good(() => ctx.nextLevel(), "flower");
      }
    }

    return {
      levelCount: levels.length,
      setLevel,
      onKey(e) {
        const list = focus === "selector" ? choices : cells;
        const cols = focus === "answer" ? game.columns : Math.max(1, Math.round(selector.clientWidth / (choices[0]?.offsetWidth || 1)));
        const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols };
        if (moves[e.key] !== undefined) {
          root.classList.add("keyboard");
          cursor = Math.min(list.length - 1, Math.max(0, cursor + moves[e.key]));
          render();
          return true;
        }
        if (e.key === "Tab") {
          root.classList.add("keyboard");
          focus = focus === "selector" ? "answer" : "selector";
          cursor = 0;
          render();
          return true;
        }
        if (e.key === " " || e.key === "Enter") {
          root.classList.add("keyboard");
          if (focus === "selector") {
            pick(game.level.images[cursor]);
            focus = "answer";
            cursor = 0;
            render();
          } else place(cursor);
          return true;
        }
        return false;
      },
      destroy() {
        observer.disconnect();
      },
    };
  },
};
