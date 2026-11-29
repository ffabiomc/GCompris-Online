// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/simplepaint/Simplepaint.qml, PaintItem.qml
// and PaintCursor.qml: choose a color and paint the squares (with several
// fingers at once). Keyboard: Tab switches between the colors and the grid,
// the arrows move, Space or Enter paints.

import "./simplepaint.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { BACKGROUNDS, colorsFor, gridFor } from "./engine";

export const simplepaintEngine: Engine = {
  create(ctx: ActivityContext) {
    const root = ctx.root;
    root.classList.add("simplepaint");
    const palette = el("div", { className: "sp-palette" });
    const canvas = el("canvas", { className: "sp-canvas" });
    const cursor = el("div", { className: "sp-cursor" });
    const area = el("div", { className: "sp-area" }, canvas, cursor);
    root.append(palette, area);
    const g = canvas.getContext("2d")!;

    let level = 0;
    let colors: string[] = [];
    let selected = 1;
    let grid = { nbX: 1, nbY: 1, size: 10 };
    let cells: number[] = [];
    let colorTab = true;
    let keyboard = false;
    let cx = 0;
    let cy = 0;
    let space = false;

    function buildPalette() {
      palette.replaceChildren(
        ...colors.map((c, i) => {
          const b = el("button", { type: "button", className: "sp-color" });
          b.style.setProperty("--c", c);
          if (i === 0) b.append(el("img", { src: ctx.asset("activities/simplepaint/resource/eraser.svg"), alt: "" }));
          b.addEventListener("click", () => {
            ctx.sounds.playFile("core/resource/sounds/scroll.wav");
            keyboard = false;
            select(i);
          });
          return b;
        }),
      );
      select(selected);
    }

    function select(i: number) {
      selected = i;
      [...palette.children].forEach((b, k) => b.classList.toggle("selected", k === i));
      palette.classList.toggle("keyboard", keyboard && colorTab);
      (palette.children[i] as HTMLElement)?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }

    function draw(i?: number) {
      const s = grid.size;
      const paint = (k: number) => {
        const x = (k % grid.nbX) * s;
        const y = Math.floor(k / grid.nbX) * s;
        g.clearRect(x, y, s, s);
        if (cells[k] > 0) {
          g.fillStyle = colors[cells[k]] ?? "transparent";
          g.fillRect(x, y, s, s);
        }
        if (level === 0) {
          g.strokeStyle = "#373737";
          g.lineWidth = 1;
          g.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
        }
      };
      if (i !== undefined) paint(i);
      else {
        g.clearRect(0, 0, canvas.width, canvas.height);
        cells.forEach((_, k) => paint(k));
      }
    }

    function layout() {
      const w = area.clientWidth;
      const h = area.clientHeight;
      if (!w || !h) return;
      grid = gridFor(level, w, h);
      cells = Array(grid.nbX * grid.nbY).fill(0);
      canvas.width = grid.nbX * grid.size;
      canvas.height = grid.nbY * grid.size;
      cx = cy = 0;
      draw();
      showCursor();
    }

    function showCursor() {
      cursor.hidden = !(keyboard && !colorTab);
      Object.assign(cursor.style, { left: `${canvas.offsetLeft + cx * grid.size}px`, top: `${canvas.offsetTop + cy * grid.size}px`, width: `${grid.size}px`, height: `${grid.size}px` });
    }

    function paintAt(k: number) {
      if (k < 0 || k >= cells.length || cells[k] === selected) return;
      cells[k] = selected;
      draw(k);
    }

    function cellAt(e: PointerEvent): number {
      const r = canvas.getBoundingClientRect();
      const x = Math.floor(((e.clientX - r.left) / r.width) * grid.nbX);
      const y = Math.floor(((e.clientY - r.top) / r.height) * grid.nbY);
      return x >= 0 && y >= 0 && x < grid.nbX && y < grid.nbY ? y * grid.nbX + x : -1;
    }

    const down = new Set<number>();
    canvas.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      down.add(e.pointerId);
      keyboard = false;
      colorTab = false;
      showCursor();
      palette.classList.remove("keyboard");
      paintAt(cellAt(e));
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!down.has(e.pointerId)) return;
      for (const ev of e.getCoalescedEvents?.() ?? [e]) paintAt(cellAt(ev));
    });
    const up = (e: PointerEvent) => {
      if (!down.delete(e.pointerId)) return;
      const k = cellAt(e);
      if (k >= 0) [cx, cy] = [k % grid.nbX, Math.floor(k / grid.nbX)];
    };
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);

    const ro = new ResizeObserver(layout);
    ro.observe(area);
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") space = false;
    };
    document.addEventListener("keyup", onKeyUp);

    return {
      levelCount: BACKGROUNDS.length,
      setLevel(i) {
        level = i;
        root.style.backgroundImage = `url("${ctx.asset(BACKGROUNDS[i])}")`;
        colors = colorsFor(i);
        selected = 1;
        buildPalette();
        layout();
      },
      onKey(e) {
        keyboard = true;
        const move = (dx: number, dy: number) => {
          cx = Math.min(grid.nbX - 1, Math.max(0, cx + dx));
          cy = Math.min(grid.nbY - 1, Math.max(0, cy + dy));
          if (space) paintAt(cy * grid.nbX + cx);
        };
        if (e.key === "Tab") colorTab = !colorTab;
        else if (e.key === "ArrowUp") colorTab ? select((selected - 1 + colors.length) % colors.length) : move(0, -1);
        else if (e.key === "ArrowDown") colorTab ? select((selected + 1) % colors.length) : move(0, 1);
        else if (e.key === "ArrowLeft") !colorTab && move(-1, 0);
        else if (e.key === "ArrowRight") !colorTab && move(1, 0);
        else if (e.key === " " || e.key === "Enter") {
          if (colorTab) colorTab = false;
          else {
            paintAt(cy * grid.nbX + cx);
            space = true;
          }
        } else return false;
        palette.classList.toggle("keyboard", colorTab);
        showCursor();
        return true;
      },
      destroy() {
        ro.disconnect();
        document.removeEventListener("keyup", onKeyUp);
      },
    };
  },
};
