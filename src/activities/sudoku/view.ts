// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/sudoku/Sudoku.qml, SudokuCase.qml and
// SudokuListWidget.qml: pick a symbol in the list, then click a free cell.

import "./sudoku.css";
import { el, shuffle } from "../../core/core";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { Sudoku, type SudokuDataset, type SudokuSymbol } from "./engine";

export const sudokuEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    // As activity.datasets: every data entry of every level file is a level.
    const sets = levelFiles.flatMap((f) => (f.data as SudokuDataset[]).map((d) => ({ set: d, objective: f.objective })));
    const res = (f: string) => ctx.asset(`activities/sudoku/resource/${f}`);
    const root = ctx.root;
    root.classList.add("sudoku");
    root.style.backgroundImage = `url("${res("background.svg")}")`;

    const grid = el("div", { className: "sd-grid" });
    const list = el("div", { className: "sd-list" });
    list.setAttribute("role", "radiogroup");
    const score = createScore();
    root.append(el("div", { className: "sd-area" }, grid), el("div", { className: "sd-side" }, list, score.element));

    let level = 0;
    let grids: string[][][] = [];
    let sub = 0;
    let game: Sudoku;
    let symbols: SudokuSymbol[] = [];
    let selected = 0;
    let cursor = -1;
    let blocked = false;
    let cells: HTMLButtonElement[] = [];
    const errors = new Map<number, number>();

    function setLevel(i: number) {
      level = i;
      grids = shuffle([...sets[i].set.data]);
      sub = 0;
      start();
    }

    function start() {
      const g = grids[sub];
      game = new Sudoku(g);
      symbols = Sudoku.usedSymbols(sets[level].set, g);
      selected = 0;
      cursor = -1;
      blocked = false;
      score.set(sub, grids.length);
      errors.forEach(clearTimeout);
      errors.clear();
      grid.style.setProperty("--n", String(game.size));
      grid.style.setProperty("--region", String(game.region));
      cells = game.cells.map((_, i) => {
        const b = el("button", { type: "button", className: "sd-cell" });
        const x = i % game.size;
        const y = Math.floor(i / game.size);
        if (game.region > 1) {
          b.classList.toggle("region-right", x % game.region === game.region - 1 && x < game.size - 1);
          b.classList.toggle("region-bottom", y % game.region === game.region - 1 && y < game.size - 1);
        }
        b.addEventListener("click", () => clickOn(i));
        return b;
      });
      grid.replaceChildren(...cells);
      list.style.setProperty("--count", String(symbols.length));
      list.replaceChildren(
        ...symbols.map((s, k) => {
          const b = el("button", { type: "button", className: "sd-symbol" }, el("img", { src: res(s.imgName), alt: s.text }));
          b.setAttribute("role", "radio");
          b.addEventListener("click", () => select(k));
          return b;
        }),
      );
      render();
    }

    const imageOf = (text: string) => symbols.find((s) => s.text === text)?.imgName;

    function render() {
      game.cells.forEach((v, i) => {
        const b = cells[i];
        const img = v === "." ? undefined : imageOf(v);
        const cur = b.firstElementChild as HTMLImageElement | null;
        if (!img) b.replaceChildren();
        else if (!cur || cur.dataset.text !== v) {
          const im = el("img", { src: res(img), alt: v });
          im.dataset.text = v;
          b.replaceChildren(im);
        }
        b.classList.toggle("initial", game.initial[i]);
        b.classList.toggle("cursor", i === cursor);
        b.disabled = blocked;
      });
      [...list.children].forEach((b, k) => {
        b.classList.toggle("selected", k === selected);
        b.setAttribute("aria-checked", String(k === selected));
      });
    }

    function select(k: number) {
      if (k === selected) return;
      selected = k;
      ctx.sounds.playFile("core/resource/sounds/scroll.wav");
      render();
    }

    function clickOn(i: number) {
      if (blocked) return;
      const { result, conflicts } = game.click(i, symbols[selected].text);
      if (result === "placed") ctx.sounds.playFile("core/resource/sounds/bleep.wav");
      else if (result === "cleared") ctx.sounds.playFile("core/resource/sounds/smudge.wav");
      else if (result === "illegal") {
        ctx.sounds.playFile("core/resource/sounds/darken.wav");
        for (const j of conflicts) {
          clearTimeout(errors.get(j));
          cells[j].classList.add("error");
          errors.set(
            j,
            window.setTimeout(() => {
              cells[j]?.classList.remove("error");
              errors.delete(j);
            }, 1000),
          );
        }
      }
      render();
      if (game.solved) {
        blocked = true;
        render();
        ctx.sounds.playFile("core/resource/sounds/completetask.wav");
        score.set(sub + 1, grids.length);
        score.win(() => {
          sub++;
          if (sub >= grids.length) ctx.bonus.good(() => ctx.nextLevel(), "flower");
          else start();
        });
      }
    }

    return {
      levelCount: sets.length,
      setLevel,
      onKey(e) {
        const n = game.size;
        const moves: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        if (moves[e.key]) {
          if (cursor < 0) cursor = 0;
          else {
            const x = Math.min(n - 1, Math.max(0, (cursor % n) + moves[e.key][0]));
            const y = Math.min(n - 1, Math.max(0, Math.floor(cursor / n) + moves[e.key][1]));
            cursor = y * n + x;
          }
          render();
          return true;
        }
        if (cursor < 0) cursor = 0;
        if (e.key === " " || e.key === "Enter") {
          clickOn(cursor);
          return true;
        }
        if (e.key === "Delete" || e.key === "Backspace") {
          if (game.cells[cursor] !== ".") clickOn(cursor);
          return true;
        }
        // Typing a symbol's text (e.g. "3" or "A") selects it and fills the cell.
        const k = symbols.findIndex((s) => s.text.toLowerCase() === e.key.toLowerCase());
        if (k >= 0) {
          select(k);
          if (game.cells[cursor] === ".") clickOn(cursor);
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
