// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/maze/Maze.qml.

import "./maze.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { EAST, FAST_MODE_FROM, Maze, NORTH, SIZES, SOUTH, WEST } from "./engine";

const RES = "activities/maze/resource/";
const SVG = "http://www.w3.org/2000/svg";

export const mazeEngine: Engine = {
  create(ctx: ActivityContext) {
    const invisible = Boolean(ctx.info.options.invisible);
    const relative = Boolean(ctx.info.options.relative);
    const root = ctx.root;
    root.classList.add("maze-activity");
    root.style.backgroundImage = `url("${ctx.asset(RES + "maze_bg.svg")}")`;

    const walls = document.createElementNS(SVG, "svg");
    walls.classList.add("mz-walls");
    const tux = el("div", { className: "mz-tux" }, el("img", { className: "mz-tux-img", src: ctx.asset(RES + "tux_top_south.svg"), alt: "" }), el("img", { className: "mz-shoes", src: ctx.asset(RES + "tux_shoes_top_south.svg"), alt: "" }));
    const door = el("img", { className: "mz-door", src: ctx.asset(RES + "door.svg"), alt: "" });
    const board = el("div", { className: "mz-board" }, walls, door, tux);
    const fastButton = el("button", { type: "button", className: "mz-fast" }, el("img", { src: ctx.asset(RES + "fast-mode-button.svg"), alt: "" }));
    fastButton.setAttribute("aria-label", "⏩");
    const toggleButton = el("button", { type: "button", className: "mz-toggle" }, el("img", { src: ctx.asset(RES + "maze-2d-bubble.svg"), alt: "" }));
    toggleButton.setAttribute("aria-label", "👁");
    toggleButton.hidden = !invisible;
    const message = el("p", { className: "mz-message", textContent: ctx.t("mazeLook") });
    message.hidden = true;
    root.append(el("div", { className: "mz-area" }, board), fastButton, toggleButton, message);

    let level = 0;
    let maze: Maze;
    let fast = false;
    let wallsVisible = !invisible;
    let autoTimer = 0;
    let finished = false;

    function drawWalls() {
      const { cols, rows } = maze;
      walls.setAttribute("viewBox", `-0.1 -0.1 ${cols + 0.2} ${rows + 0.2}`);
      const lines: string[] = [];
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const w = maze.wallsAt(x, y);
          if (w & NORTH) lines.push(`M${x} ${y}h1`);
          if (w & WEST) lines.push(`M${x} ${y}v1`);
          if (y === rows - 1 && w & SOUTH) lines.push(`M${x} ${y + 1}h1`);
          // The door replaces the east wall of its cell.
          if (x === cols - 1 && w & EAST && y !== maze.doorY) lines.push(`M${x + 1} ${y}v1`);
        }
      }
      const path = document.createElementNS(SVG, "path");
      path.setAttribute("d", lines.join(""));
      path.setAttribute("stroke-width", String(Math.max(0.06, 0.18 - cols * 0.005)));
      walls.replaceChildren(path);
      board.style.setProperty("--cols", String(cols));
      board.style.setProperty("--rows", String(rows));
    }

    function render() {
      const { cols, rows } = maze;
      tux.style.left = `${(maze.x / cols) * 100}%`;
      tux.style.top = `${(maze.y / rows) * 100}%`;
      tux.style.rotate = `${maze.facing}deg`;
      tux.classList.toggle("fast", fast);
      door.style.top = `${(maze.doorY / rows) * 100}%`;
      walls.classList.toggle("hidden", !wallsVisible);
      fastButton.classList.toggle("on", fast);
    }

    function setLevel(index: number) {
      clearTimeout(autoTimer);
      level = index;
      const [cols, rows] = SIZES[level];
      maze = new Maze(cols, rows);
      fast = level >= FAST_MODE_FROM;
      wallsVisible = !invisible;
      message.hidden = true;
      finished = false;
      for (const n of [tux, door]) {
        n.style.width = `${100 / cols}%`;
        n.style.height = `${100 / rows}%`;
      }
      drawWalls();
      render();
    }

    /** After each move: success, or keep walking along the corridor in fast mode. */
    function moved(ok: boolean, walked = ok) {
      if (!ok) ctx.sounds.playFile("core/resource/sounds/brick.wav");
      render();
      if (maze.won && !finished) {
        finished = true;
        wallsVisible = true;
        render();
        ctx.bonus.good(() => ctx.nextLevel(), "lion");
        return;
      }
      // Like upstream, auto-walking follows a step (not a turn on the spot).
      if (walked && fast) {
        clearTimeout(autoTimer);
        autoTimer = window.setTimeout(() => {
          if (maze.autoStep()) moved(true);
        }, 110);
      }
    }

    function press(key: "left" | "right" | "up" | "down") {
      // In invisible mode, Tux cannot move while the walls are shown.
      if (finished || (invisible && wallsVisible)) return;
      clearTimeout(autoTimer);
      if (relative) {
        const ok = maze.relative(key);
        if (key === "up") moved(ok);
        else moved(true, false);
      } else {
        moved(maze.absolute({ left: WEST, right: EAST, up: NORTH, down: SOUTH }[key]));
      }
    }

    function toggleWalls() {
      if (!invisible || finished) return;
      wallsVisible = !wallsVisible;
      message.hidden = !wallsVisible;
      render();
    }

    fastButton.addEventListener("click", () => {
      fast = !fast;
      render();
    });
    toggleButton.addEventListener("click", toggleWalls);

    // Touch: swipe to move; or tap on a side of Tux (MultiPointTouchArea upstream).
    let start: { x: number; y: number } | null = null;
    board.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      start = { x: e.clientX, y: e.clientY };
    });
    board.addEventListener("pointerup", (e) => {
      if (!start) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      start = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 20) {
        press(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
        return;
      }
      const r = tux.getBoundingClientRect();
      if (e.clientX > r.right) press("right");
      else if (e.clientX < r.left) press("left");
      else if (e.clientY < r.top) press("up");
      else if (e.clientY > r.bottom) press("down");
    });

    return {
      levelCount: SIZES.length,
      setLevel,
      onKey(e) {
        const keys: Record<string, "left" | "right" | "up" | "down"> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
        if (e.key in keys) {
          press(keys[e.key]);
          return true;
        }
        if (e.key === " " && invisible) {
          toggleWalls();
          return true;
        }
        return false;
      },
      destroy() {
        clearTimeout(autoTimer);
      },
    };
  },
};
