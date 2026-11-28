// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/lightsoff/Lightsoff.qml: a building at
// night; the sky gets darker with more lights on. Tux shows the solution.

import "./lightsoff.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { Lights, type LightsLevel } from "./engine";

export const lightsoffEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as LightsLevel[]);
    const res = (f: string) => ctx.asset(`activities/lightsoff/resource/${f}`);
    const root = ctx.root;
    root.classList.add("lightsoff");
    root.style.backgroundImage = `url("${ctx.asset("activities/family/resource/background.svg")}")`;

    const night = el("div", { className: "lo-night" });
    const sun = el("img", { className: "lo-sun", src: ctx.asset("activities/menu/resource/all.svg"), alt: "" });
    const land = el("img", { className: "lo-land", src: res("back.svg"), alt: "" });
    const grid = el("div", { className: "lo-grid" });
    const building = el("div", { className: "lo-building" }, grid, el("div", { className: "lo-grass" }));
    building.querySelector<HTMLElement>(".lo-grass")!.style.backgroundImage = `url("${res("grass.svg")}")`;
    const tux = el("button", { type: "button", className: "lo-tux" }, el("img", { src: ctx.asset("activities/ballcatch/resource/tux.svg"), alt: "" }));
    tux.setAttribute("aria-label", ctx.t("hint"));
    root.append(night, sun, land, el("div", { className: "lo-area" }, building), tux);

    let game: Lights;
    let showSolution = false;
    let blocked = false;
    let cursor = -1;
    let windows: HTMLButtonElement[] = [];

    function setLevel(i: number) {
      game = new Lights(levels[i], i);
      showSolution = false;
      blocked = false;
      cursor = -1;
      building.style.setProperty("--n", String(game.size));
      windows = game.table.map((_, k) => {
        const b = el("button", { type: "button", className: "lo-window" }, el("img", { alt: "" }));
        b.addEventListener("click", () => press(k));
        return b;
      });
      grid.replaceChildren(...windows);
      render();
      check();
    }

    function render() {
      windows.forEach((b, k) => {
        (b.firstElementChild as HTMLImageElement).src = res(game.table[k] ? "on.svg" : "off.svg");
        b.classList.toggle("solution", showSolution && game.solution[k] === 1);
        b.classList.toggle("cursor", k === cursor);
        b.disabled = blocked;
      });
      const ratio = game.lit / (game.size * game.size);
      night.style.opacity = String(ratio);
      root.style.setProperty("--ratio", String(ratio));
    }

    function press(k: number) {
      if (blocked) return;
      ctx.sounds.playFile("core/resource/sounds/scroll.wav");
      game.toggle(k);
      render();
      check();
    }

    function check() {
      if (game.lit === 0) {
        blocked = true;
        render();
        ctx.bonus.good(() => ctx.nextLevel(), "tux");
      }
    }

    tux.addEventListener("click", () => {
      showSolution = !showSolution;
      render();
    });

    return {
      levelCount: levels.length,
      setLevel,
      onKey(e) {
        const n = game.size;
        const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n };
        if (moves[e.key] !== undefined) {
          cursor = cursor < 0 ? 0 : (cursor + moves[e.key] + n * n) % (n * n);
          render();
          return true;
        }
        if ((e.key === " " || e.key === "Enter") && cursor >= 0) {
          press(cursor);
          return true;
        }
        return false;
      },
      destroy() {},
    };
  },
};
