// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/hanoi_real/HanoiReal.qml (hanoi_real and
// hanoi): tap a tower to pick up its top disc, then tap where it goes
// (dragging works too; arrows + Enter/Space with the keyboard).

import "./hanoi.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { Hanoi, type HanoiMode } from "./engine";

const SIZES = [1.6, 1.3, 1, 0.7, 0.5];

export const hanoiEngine: Engine = {
  create(ctx: ActivityContext) {
    const mode = (ctx.info.options.mode as HanoiMode) ?? "real";
    const res = (f: string) => ctx.asset(`activities/hanoi_real/resource/${f}`);
    const root = ctx.root;
    root.classList.add("hanoi", mode);
    root.style.backgroundImage = `url("${res("background.svg")}")`;
    const instruction = el("p", { className: "hn-instruction", textContent: ctx.t(mode === "real" ? "hnReal" : "hnSimplified") });
    const row = el("div", { className: "hn-row" });
    root.append(instruction, row);

    let game: Hanoi;
    let selected: number | null = null;
    let cursor = 0;
    let done = false;
    let towers: HTMLElement[] = [];

    function setLevel(index: number) {
      game = new Hanoi(mode, index);
      selected = null;
      cursor = 0;
      done = false;
      row.style.setProperty("--towers", String(game.towers.length));
      row.style.setProperty("--slots", String(mode === "real" ? 1 / 0.15 - 1 : game.maxPerTower));
      render();
    }

    function render() {
      towers = game.towers.map((ids, t) => {
        const img = t === game.target ? "disc_support-green.svg" : t === game.model ? "disc_support-red.svg" : "disc_support.svg";
        const stack = el("div", { className: "hn-stack" });
        ids.forEach((id, pos) => {
          const d = game.discs[id];
          const disc = el("div", { className: "hn-disc", textContent: d.text });
          disc.style.setProperty("--c", d.color);
          if (mode === "real") disc.style.setProperty("--w", String(SIZES[id] ?? 0.5));
          if (pos === ids.length - 1) {
            disc.classList.add("top");
            if (selected === t) disc.classList.add("selected");
            if (!done && game.movable(t)) drag(disc, t);
          }
          stack.append(disc);
        });
        const tower = el("button", { type: "button", className: "hn-tower" }, el("img", { src: res(img), alt: "" }), stack);
        tower.classList.toggle("cursor", cursor === t && root.classList.contains("keyboard"));
        tower.classList.toggle("can-drop", selected !== null && game.canMove(selected, t));
        tower.setAttribute("aria-label", `${t + 1}: ${ids.map((id) => game.discs[id].text || String(game.discs.length - id)).join(" ")}`);
        tower.addEventListener("click", () => clickTower(t));
        return tower;
      });
      row.replaceChildren(...towers);
    }

    function clickTower(t: number) {
      if (done) return;
      cursor = t;
      if (selected === null) {
        if (game.movable(t)) selected = t;
      } else if (selected === t) selected = null;
      else if (game.canMove(selected, t)) {
        move(selected, t);
        return;
      } else if (game.movable(t)) selected = t;
      render();
    }

    function move(from: number, to: number) {
      selected = null;
      if (game.move(from, to)) ctx.sounds.playFile("core/resource/sounds/audioclick.wav");
      render();
      if (game.solved) {
        done = true;
        ctx.bonus.good(() => ctx.nextLevel(), "flower");
      }
    }

    /** Dragging the top disc onto another tower. */
    function drag(disc: HTMLElement, from: number) {
      disc.addEventListener("pointerdown", (e) => {
        const x0 = e.clientX;
        const y0 = e.clientY;
        let moving = false;
        const onMove = (ev: PointerEvent) => {
          if (!moving && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 6) {
            moving = true;
            disc.classList.add("dragging");
          }
          if (moving) disc.style.translate = `${ev.clientX - x0}px ${ev.clientY - y0}px`;
        };
        const onUp = (ev: PointerEvent) => {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          window.removeEventListener("pointercancel", onUp);
          if (!moving) return;
          disc.dataset.dragged = "1";
          const to = towers.findIndex((tw) => {
            const r = tw.getBoundingClientRect();
            return ev.clientX > r.left && ev.clientX < r.right;
          });
          if (to >= 0 && game.canMove(from, to)) move(from, to);
          else render();
        };
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onUp);
      });
      // A drag ends with a click on the tower: ignore it.
      disc.addEventListener("click", (e) => {
        if (disc.dataset.dragged) e.stopPropagation();
      });
    }

    return {
      get levelCount() {
        return mode === "real" ? 3 : 6;
      },
      setLevel,
      onKey(e) {
        const n = game.towers.length;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          root.classList.add("keyboard");
          cursor = (cursor + (e.key === "ArrowLeft" ? n - 1 : 1)) % n;
          render();
          return true;
        }
        if (e.key === " " || e.key === "Enter") {
          root.classList.add("keyboard");
          clickTower(cursor);
          return true;
        }
        return false;
      },
      destroy() {},
    };
  },
};
