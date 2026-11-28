// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/redraw/Redraw.qml (redraw, and
// redraw_symmetrical where the model is shown mirrored): pick a colour, then
// click or drag over the cells of the left grid to copy the model.

import "./redraw.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { COLORS, COLOR_NAMES, Redraw, displayIndex, type RedrawLevel } from "./engine";

export const redrawEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const symmetry = Boolean(ctx.info.options.symmetry);
    const levels = levelFiles.flatMap((f) => f.data as RedrawLevel[]);
    const res = (f: string) => ctx.asset(`activities/redraw/resource/${f}`);
    const root = ctx.root;
    root.classList.add("redraw");
    if (symmetry) root.classList.add("symmetry");
    root.style.backgroundImage = `url("${res("background.svg")}")`;

    const palette = el("div", { className: "rw-palette" });
    palette.setAttribute("role", "radiogroup");
    const user = el("div", { className: "rw-grid user" });
    const target = el("div", { className: "rw-grid target" });
    const grids = el("div", { className: "rw-grids" }, el("div", { className: "rw-slot" }, user), el("div", { className: "rw-slot" }, target));
    root.append(palette, grids);

    let game: Redraw;
    let color = 1;
    let cursor = -1;
    let blocked = false;
    let userCells: HTMLElement[] = [];
    let painting = false;

    function setLevel(i: number) {
      game = new Redraw(levels[i], i === 0);
      color = 1;
      cursor = -1;
      blocked = false;
      for (const g of [user, target]) {
        g.style.setProperty("--cols", String(game.columns));
        g.style.setProperty("--rows", String(game.rows));
      }
      userCells = game.user.map((_, k) => {
        const c = el("div", { className: "rw-cell" }, el("span"));
        c.dataset.index = String(k);
        return c;
      });
      user.replaceChildren(...userCells);
      const shown: HTMLElement[] = [];
      game.target.forEach((v, k) => {
        const c = el("div", { className: "rw-cell" }, el("span", { textContent: v ? String(v) : "" }));
        c.style.background = COLORS[v];
        shown[displayIndex(k, game.columns, symmetry)] = c;
      });
      target.replaceChildren(...shown);
      palette.replaceChildren(
        ...Array.from({ length: game.colorCount }, (_, k) => {
          const b = el("button", { type: "button", className: "rw-color" }, el("img", { src: res(`${COLOR_NAMES[k]}.svg`), alt: "" }), el("span", { textContent: String(k) }));
          b.setAttribute("role", "radio");
          b.setAttribute("aria-label", String(k));
          b.addEventListener("click", () => select(k));
          return b;
        }),
      );
      render();
    }

    function render() {
      game.user.forEach((v, k) => {
        const c = userCells[k];
        c.style.background = COLORS[v];
        (c.firstElementChild as HTMLElement).textContent = v ? String(v) : "";
        c.classList.toggle("cursor", k === cursor);
      });
      [...palette.children].forEach((b, k) => {
        b.classList.toggle("selected", k === color);
        b.setAttribute("aria-checked", String(k === color));
      });
      user.style.setProperty("--brush", COLORS[color]);
    }

    function select(k: number) {
      if (k >= game.colorCount || k === color) return;
      color = k;
      ctx.sounds.playFile("core/resource/sounds/scroll.wav");
      render();
    }

    function paint(k: number) {
      if (blocked || k < 0 || !game.paint(k, color)) return;
      ctx.sounds.playFile(`activities/redraw/resource/${color === 0 ? "eraser" : "brush"}.wav`);
      render();
      if (game.done) {
        blocked = true;
        ctx.bonus.good(() => ctx.nextLevel(), "flower");
      }
    }

    // Click or drag to paint, with the mouse or fingers (MultiPointTouchArea).
    const cellAt = (e: PointerEvent) => {
      const t = document.elementFromPoint(e.clientX, e.clientY)?.closest(".rw-cell") as HTMLElement | null;
      return t && user.contains(t) ? Number(t.dataset.index) : -1;
    };
    user.addEventListener("pointerdown", (e) => {
      painting = true;
      user.releasePointerCapture?.(e.pointerId);
      paint(cellAt(e));
      e.preventDefault();
    });
    user.addEventListener("pointermove", (e) => {
      if (painting) paint(cellAt(e));
    });
    const stop = () => (painting = false);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);

    return {
      levelCount: levels.length,
      setLevel,
      onKey(e) {
        if (blocked) return false;
        const n = game.columns;
        const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n };
        if (moves[e.key] !== undefined) {
          if (cursor < 0) cursor = 0;
          else {
            const next = cursor + moves[e.key];
            const sameRow = Math.abs(moves[e.key]) === n || Math.floor(next / n) === Math.floor(cursor / n);
            if (next >= 0 && next < game.user.length && sameRow) cursor = next;
          }
          render();
          return true;
        }
        if (/^[0-9]$/.test(e.key)) {
          select(Number(e.key));
          return true;
        }
        if (cursor >= 0 && (e.key === "Enter" || e.key === " ")) {
          paint(cursor);
          return true;
        }
        if (cursor >= 0 && (e.key === "Delete" || e.key === "Backspace")) {
          const c = color;
          color = 0;
          paint(cursor);
          color = c;
          render();
          return true;
        }
        return false;
      },
      destroy() {
        window.removeEventListener("pointerup", stop);
        window.removeEventListener("pointercancel", stop);
      },
    };
  },
};
