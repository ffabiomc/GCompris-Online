// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/crane/Crane.qml and Controls.qml. The
// selected item moves with the arrows of the command panel, the arrow keys
// or a swipe on the board; Space / Enter / Tab, or a click, selects another.

import "./crane.css";
import { el, shuffle } from "../../core/core";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { Board, gestureDir, imageBoards, sanitize, wordBoards, type CraneSub, type Dir } from "./engine";

export const craneEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as CraneSub[][]);
    const res = (f: string) => ctx.asset(`activities/crane/resource/${f}`);
    const root = ctx.root;
    root.classList.add("crane");
    root.style.backgroundImage = `url("${res("background.svg")}")`;

    const words: Record<number, string[]> = {};
    for (const n of [3, 4, 5]) words[n] = shuffle(sanitize(ctx.t(`craneWords${n}`).split(";"), n));
    const nextWord = (n: number) => {
      const w = words[n].shift()!;
      words[n].push(w);
      return w;
    };

    const cells = el("div", { className: "cr-cells" });
    const selector = el("img", { className: "cr-selector", src: res("selected.svg"), alt: "" });
    const cable = el("div", { className: "cr-cable" });
    const board = el("div", { className: "cr-board" }, cells, selector, cable);
    const model = el("div", { className: "cr-board cr-model" });
    const arrows = {} as Record<Dir, HTMLButtonElement>;
    const command = el("div", { className: "cr-command" });
    command.style.backgroundImage = `url("${res("command.svg")}")`;
    for (const d of ["up", "down", "left", "right"] as Dir[]) {
      arrows[d] = el("button", { type: "button", className: "cr-arrow" }, el("img", { src: res(`arrow_${d}.svg`), alt: "" }));
      arrows[d].setAttribute("aria-label", d);
      arrows[d].addEventListener("click", () => move(d));
      command.append(arrows[d]);
    }
    const score = createScore();
    root.append(
      el("img", { className: "cr-beam", src: res("crane_up.svg"), alt: "" }),
      el("img", { className: "cr-mast", src: res("crane_vertical.svg"), alt: "" }),
      board,
      model,
      command,
      el("img", { className: "cr-body", src: res("crane_only.svg"), alt: "" }),
      score.element,
    );

    let levelIndex = 0;
    let sub = 0;
    let state: Board;
    let target: string[] = [];
    let current: CraneSub;
    let blocked = true;
    let anim: Animation | null = null;

    function grid(box: HTMLElement, list: string[], withGrid: boolean) {
      box.style.setProperty("--cols", String(current.columns));
      box.style.setProperty("--rows", String(current.rows));
      box.classList.toggle("grid", withGrid);
      return list.map((src) => {
        const c = el("div", { className: "cr-cell" });
        if (src) c.append(el("img", { src: ctx.asset(src), alt: "" }));
        return c;
      });
    }

    function setLevel(i: number) {
      anim?.cancel();
      levelIndex = i;
      sub = 0;
      score.set(0, levels[i].length);
      startSub();
    }

    function startSub() {
      current = levels[levelIndex][sub];
      const boards = current.isWord
        ? wordBoards(current, current.word ?? nextWord(current.wordLength ?? 3), (c) => `activities/crane/resource/letters/${c}.svg`)
        : imageBoards(current);
      state = new Board(boards.board, current.columns);
      target = boards.model;
      model.replaceChildren(...grid(model, target, current.showGrid));
      blocked = false;
      render();
    }

    function render() {
      cells.replaceChildren(
        ...grid(board, state.cells, current.showGrid).map((c, i) => {
          c.addEventListener("click", () => {
            if (!blocked && state.cells[i]) {
              state.selected = i;
              place();
            }
          });
          return c;
        }),
      );
      place();
    }

    /** The selector and the cable follow the selected cell. */
    function place() {
      const col = state.selected % current.columns;
      const row = Math.floor(state.selected / current.columns);
      selector.style.left = `${(col * 100) / current.columns}%`;
      selector.style.top = `${(row * 100) / current.rows}%`;
      cable.style.left = `${((col + 0.5) * 100) / current.columns}%`;
      cable.style.height = `${(row * 100) / current.rows}%`;
    }

    function move(d: Dir) {
      if (blocked) return;
      const to = state.target(d);
      if (to < 0) return;
      blocked = true;
      const img = cells.children[state.selected]?.firstElementChild as HTMLElement | null;
      const cell = cells.children[state.selected] as HTMLElement;
      const dx = d === "left" ? -cell.offsetWidth : d === "right" ? cell.offsetWidth : 0;
      const dy = d === "up" ? -cell.offsetHeight : d === "down" ? cell.offsetHeight : 0;
      const col = to % current.columns;
      const row = Math.floor(to / current.columns);
      selector.style.left = `${(col * 100) / current.columns}%`;
      selector.style.top = `${(row * 100) / current.rows}%`;
      cable.style.left = `${((col + 0.5) * 100) / current.columns}%`;
      cable.style.height = `${(row * 100) / current.rows}%`;
      const done = () => {
        anim = null;
        state.move(d);
        render();
        if (state.solved(target)) {
          sub++;
          score.set(sub, levels[levelIndex].length);
          ctx.sounds.playFile("core/resource/sounds/completetask.wav");
          score.win(() => {
            if (sub >= levels[levelIndex].length) ctx.bonus.good(() => ctx.nextLevel(), "flower");
            else startSub();
          });
        } else blocked = false;
      };
      if (img) {
        anim = img.animate([{ translate: "0 0" }, { translate: `${dx}px ${dy}px` }], { duration: 200 });
        anim.onfinish = done;
      } else done();
    }

    // MouseArea gesture: a swipe anywhere on the board.
    let start: { x: number; y: number } | null = null;
    board.addEventListener("pointerdown", (e) => (start = { x: e.clientX, y: e.clientY }));
    board.addEventListener("pointerup", (e) => {
      if (!start) return;
      const d = gestureDir(e.clientX - start.x, e.clientY - start.y);
      start = null;
      if (d) move(d);
    });

    return {
      levelCount: levels.length,
      setLevel,
      onKey(e) {
        const d = ({ ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" } as Record<string, Dir>)[e.key];
        if (d) {
          arrows[d].classList.add("pressed");
          setTimeout(() => arrows[d].classList.remove("pressed"), 150);
          move(d);
        } else if (e.key === " " || e.key === "Enter" || e.key === "Tab") {
          if (!blocked) {
            state.next();
            place();
          }
        } else return false;
        return true;
      },
      destroy() {
        anim?.cancel();
      },
    };
  },
};
