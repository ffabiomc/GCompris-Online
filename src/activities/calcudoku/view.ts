// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/calcudoku/Calcudoku.qml, CalcudokuCase.qml
// and CalcudokuListWidget.qml: like sudoku, but each cage shows the result
// of its numbers with an operator.

import "./calcudoku.css";
import { el } from "../../core/core";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { conflicts, generate, solved, type CalcudokuLevel, type Cage } from "./engine";

export const calcudokuEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as CalcudokuLevel[]);
    const img = (n: number) => ctx.asset(`activities/sudoku/resource/${n}.svg`);
    const root = ctx.root;
    root.classList.add("calcudoku");
    root.style.backgroundImage = `url("${ctx.asset("activities/sudoku/resource/background.svg")}")`;

    const grid = el("div", { className: "cd-grid" });
    const list = el("div", { className: "cd-list" });
    const score = createScore();
    root.append(el("div", { className: "cd-area" }, grid), el("div", { className: "cd-side" }, list, score.element));

    let level: CalcudokuLevel;
    let sub = 0;
    let size = 3;
    let cages: Cage[] = [];
    let cells: (number | null)[] = [];
    let selected = 1;
    let cursor = -1;
    let blocked = false;
    let boxes: HTMLButtonElement[] = [];
    const errors = new Map<number, number>();

    function setLevel(i: number) {
      level = levels[i];
      sub = 0;
      start();
    }

    function start() {
      size = level.size;
      cages = generate(size, level.operators).cages;
      cells = Array(size * size).fill(null);
      selected = 1;
      cursor = -1;
      blocked = false;
      score.set(sub, level.length);
      const owner = Array(size * size).fill(0);
      cages.forEach((c, k) => c.indexes.forEach((i) => (owner[i] = k)));
      grid.style.setProperty("--n", String(size));
      boxes = cells.map((_, i) => {
        const b = el("button", { type: "button", className: "cd-cell" });
        const x = i % size;
        const y = Math.floor(i / size);
        const same = (j: number) => owner[j] === owner[i];
        if (y === 0 || !same(i - size)) b.classList.add("wall-top");
        if (x === 0 || !same(i - 1)) b.classList.add("wall-left");
        if (x === size - 1 || !same(i + 1)) b.classList.add("wall-right");
        if (y === size - 1 || !same(i + size)) b.classList.add("wall-bottom");
        const cage = cages[owner[i]];
        if (Math.min(...cage.indexes) === i) b.append(el("span", { className: "cd-label", textContent: `${cage.result}${cage.operator ? ` ${cage.operator}` : ""}` }));
        b.append(el("img", { className: "cd-value", alt: "" }));
        b.addEventListener("click", () => click(i));
        return b;
      });
      grid.replaceChildren(...boxes);
      list.replaceChildren(
        ...Array.from({ length: size }, (_, k) => {
          const b = el("button", { type: "button", className: "cd-symbol" }, el("img", { src: img(k + 1), alt: String(k + 1) }));
          b.addEventListener("click", () => select(k + 1));
          return b;
        }),
      );
      render();
    }

    function render() {
      boxes.forEach((b, i) => {
        const v = b.querySelector<HTMLImageElement>(".cd-value")!;
        v.hidden = cells[i] === null;
        if (cells[i] !== null) v.src = img(cells[i]!);
        b.classList.toggle("cursor", i === cursor);
        b.disabled = blocked;
      });
      [...list.children].forEach((b, k) => b.classList.toggle("selected", k + 1 === selected));
    }

    function select(n: number) {
      if (n === selected) return;
      selected = n;
      ctx.sounds.playFile("core/resource/sounds/scroll.wav");
      render();
    }

    function click(i: number) {
      if (blocked) return;
      if (cells[i] !== null) {
        cells[i] = null;
        ctx.sounds.playFile("core/resource/sounds/smudge.wav");
        return render();
      }
      const bad = conflicts(cells, size, i, selected);
      if (bad.length) {
        ctx.sounds.playFile("core/resource/sounds/darken.wav");
        for (const j of bad) {
          clearTimeout(errors.get(j));
          boxes[j].classList.add("error");
          errors.set(j, window.setTimeout(() => boxes[j]?.classList.remove("error"), 1000));
        }
        return;
      }
      cells[i] = selected;
      ctx.sounds.playFile("core/resource/sounds/bleep.wav");
      render();
      if (solved(cells, cages)) {
        blocked = true;
        render();
        sub++;
        score.set(sub, level.length);
        ctx.sounds.playFile("core/resource/sounds/completetask.wav");
        score.win(() => {
          if (sub >= level.length) ctx.bonus.good(() => ctx.nextLevel(), "flower");
          else start();
        });
      }
    }

    return {
      levelCount: levels.length,
      setLevel,
      onKey(e) {
        const moves: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        if (moves[e.key]) {
          if (cursor < 0) cursor = 0;
          else {
            const x = Math.min(size - 1, Math.max(0, (cursor % size) + moves[e.key][0]));
            const y = Math.min(size - 1, Math.max(0, Math.floor(cursor / size) + moves[e.key][1]));
            cursor = y * size + x;
          }
          render();
          return true;
        }
        if (cursor < 0) cursor = 0;
        const n = Number(e.key);
        if (n >= 1 && n <= size) {
          select(n);
          if (cells[cursor] === null) click(cursor);
          return true;
        }
        if (e.key === " " || e.key === "Enter") {
          click(cursor);
          return true;
        }
        if ((e.key === "Delete" || e.key === "Backspace") && cells[cursor] !== null) {
          click(cursor);
          return true;
        }
        return false;
      },
      destroy() {
        errors.forEach(clearTimeout);
      },
    };
  },
};
