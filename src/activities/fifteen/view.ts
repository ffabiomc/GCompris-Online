// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/fifteen/Fifteen.qml and SlideButton.qml
// (fifteen and sixteen).

import "./fifteen.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { LEVELS, Puzzle, type Side } from "./engine";

export const fifteenEngine: Engine = {
  create(ctx: ActivityContext) {
    const mode = (ctx.info.options.mode as "fifteen" | "sixteen") ?? "fifteen";
    const res = (f: string) => ctx.asset(`activities/fifteen/resource/${f}`);
    const root = ctx.root;
    root.classList.add("fifteen", mode);
    root.style.backgroundImage = `url("${res("background.svg")}")`;

    const grid = el("div", { className: "ff-grid" });
    const frame = el("div", { className: "ff-frame" }, grid);
    frame.style.backgroundImage = `url("${res("blueframe.svg")}")`;
    const arrows: Record<Side, HTMLButtonElement[]> = { L: [], R: [], T: [], B: [] };
    const board = el("div", { className: "ff-board" }, frame);
    if (mode === "sixteen") {
      for (const side of ["T", "B", "L", "R"] as Side[]) {
        const strip = el("div", { className: `ff-arrows ${side}` });
        for (let i = 0; i < 4; i++) {
          const b = el("button", { type: "button", className: "ff-arrow" }, el("img", { src: ctx.asset("activities/path_encoding/resource/arrow.svg"), alt: "" }));
          b.setAttribute("aria-label", `${side}${i + 1}`);
          b.addEventListener("click", () => slide(side, i));
          arrows[side].push(b);
          strip.append(b);
        }
        board.append(strip);
      }
    }
    const hintButton = el("button", { type: "button", className: "ff-tool" }, el("img", { src: ctx.asset("core/resource/bar_hint.svg"), alt: "" }));
    hintButton.setAttribute("aria-label", "?");
    const resetButton = el("button", { type: "button", className: "ff-tool" }, el("img", { src: ctx.asset("core/resource/bar_reload.svg"), alt: "" }));
    resetButton.setAttribute("aria-label", "↺");
    const tools = el("div", { className: "ff-tools" }, hintButton, resetButton);
    tools.hidden = mode !== "sixteen";
    root.append(el("div", { className: "ff-area" }, board), tools);

    let puzzle: Puzzle;
    let level = 0;
    let blocked = false;
    let showHint = false;
    const tiles = new Map<number, HTMLElement>();
    let last = new Map<number, number>();

    function setLevel(index: number) {
      level = index;
      puzzle = new Puzzle(mode, index);
      showHint = false;
      build();
    }

    function build() {
      blocked = false;
      grid.replaceChildren();
      tiles.clear();
      last = new Map();
      const scene = res(level < 4 ? "Fishing_Boat_Scene.svg" : "Coastal_Path.svg");
      for (let v = 1; v <= 16; v++) {
        if (v === 16 && mode === "fifteen") continue;
        const t = el("button", { type: "button", className: "ff-tile" });
        t.style.backgroundImage = `url("${scene}")`;
        t.style.backgroundPosition = `${((v - 1) % 4) * 33.333}% ${Math.floor((v - 1) / 4) * 33.333}%`;
        // Numbers help on odd levels (1, 3, 5…), as upstream.
        if (level % 2 === 0) t.append(el("span", { textContent: String(v) }));
        t.addEventListener("click", () => clickTile(v));
        tiles.set(v, t);
        grid.append(t);
      }
      render();
    }

    function render() {
      puzzle.cells.forEach((v, pos) => {
        const t = tiles.get(v);
        if (!t) return;
        // Tiles that wrap around a row or column jump instead of sliding across.
        const before = last.get(v);
        const jump = before !== undefined && Math.abs((before % 4) - (pos % 4)) + Math.abs(Math.floor(before / 4) - Math.floor(pos / 4)) > 1;
        t.classList.toggle("jump", jump);
        t.style.left = `${(pos % 4) * 25}%`;
        t.style.top = `${Math.floor(pos / 4) * 25}%`;
        t.setAttribute("aria-label", String(v));
        last.set(v, pos);
      });
      for (const side of Object.keys(arrows) as Side[]) arrows[side].forEach((b, i) => b.classList.toggle("hint", showHint && puzzle.hint === `${side}${i}`));
      hintButton.classList.toggle("on", showHint);
    }

    function done() {
      if (!puzzle.solved) return;
      blocked = true;
      ctx.bonus.good(() => ctx.nextLevel(), "flower");
    }

    function clickTile(v: number) {
      if (blocked || mode !== "fifteen") return;
      if (puzzle.click(puzzle.cells.indexOf(v))) {
        ctx.sounds.playFile("core/resource/sounds/audioclick.wav");
        render();
        done();
      }
    }

    function slide(side: Side, i: number) {
      if (blocked) return;
      puzzle.play(side, i);
      ctx.sounds.playFile("core/resource/sounds/audioclick.wav");
      render();
      done();
    }

    hintButton.addEventListener("click", () => {
      showHint = !showHint;
      render();
    });
    resetButton.addEventListener("click", () => {
      if (blocked) return;
      puzzle.reset();
      build();
    });

    return {
      get levelCount() {
        return LEVELS;
      },
      setLevel,
      onKey(e) {
        if (mode !== "fifteen" || blocked) return false;
        const dir = ({ ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" } as const)[e.key as "ArrowLeft"];
        if (!dir) return false;
        if (puzzle.key(dir)) {
          ctx.sounds.playFile("core/resource/sounds/audioclick.wav");
          render();
          done();
        }
        return true;
      },
      destroy() {},
    };
  },
};
