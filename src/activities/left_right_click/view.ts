// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/left_right_click/Left_right_click.qml,
// Animal.qml and MouseButton.qml. On touch screens a long press (which
// browsers turn into a right click) stands for the right click.

import "./left_right_click.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { goodClick, LEVEL_CARDS, levelCards } from "./engine";

export const leftRightClickEngine: Engine = {
  create(ctx: ActivityContext) {
    const res = (f: string) => ctx.asset(`activities/left_right_click/resource/${f}`);
    const root = ctx.root;
    root.classList.add("left-right-click");
    const pond = el("img", { className: "lrc-target", src: res("pond.svg"), alt: "" });
    const tree = el("img", { className: "lrc-target", src: res("tree.svg"), alt: "" });
    const leftButton = el("img", { className: "lrc-button", src: res("mouse_button.svg"), alt: "" });
    const rightButton = el("img", { className: "lrc-button lrc-right", src: res("mouse_button.svg"), alt: "" });
    const cross = el("img", { className: "lrc-cross", src: ctx.asset("core/resource/cancel.svg"), alt: "" });
    const mouse = el("div", { className: "lrc-mouse" }, el("img", { src: res("mouse.svg"), alt: "" }), leftButton, rightButton, cross);
    const grid = el("div", { className: "lrc-grid" });
    const hill = el("img", { className: "lrc-hill", src: res("hill.svg"), alt: "" });
    root.append(hill, el("div", { className: "lrc-top" }, pond, el("div", { className: "lrc-mouse-box" }, mouse), tree), grid);

    let level = 0;
    let found = 0;
    let crossTimer = 0;
    const anims: Animation[] = [];

    function layout() {
      // The hill is stretched (Image.Stretch upstream), an SVG keeps its ratio.
      if (hill.naturalWidth) hill.style.scale = `1 ${(root.clientHeight * 0.8) / ((root.clientWidth * hill.naturalHeight) / hill.naturalWidth)}`;
      const n = grid.children.length || 1;
      const w = grid.clientWidth;
      const h = grid.clientHeight;
      let best = 0;
      let bestCols = 1;
      for (let cols = 1; cols <= n; cols++) {
        const size = Math.min(w / cols, h / Math.ceil(n / cols));
        if (size > best) [best, bestCols] = [size, cols];
      }
      grid.style.setProperty("--card", `${Math.floor(best)}px`);
      grid.style.setProperty("--cols", String(bestCols));
    }
    const ro = new ResizeObserver(layout);
    ro.observe(grid);
    ro.observe(root);
    hill.addEventListener("load", layout);

    function flash(b: HTMLElement) {
      b.getAnimations().forEach((a) => a.cancel());
      b.animate([{ opacity: 1, scale: 1 }, { opacity: 1, scale: 0.9, offset: 0.1 }, { opacity: 1, scale: 1, offset: 0.2 }, { opacity: 0 }], { duration: 1000 });
    }

    function setLevel(i: number) {
      level = i;
      found = 0;
      for (const a of anims.splice(0)) a.cancel();
      grid.replaceChildren(
        ...levelCards(i).map((card) => {
          const cell = el("button", { type: "button", className: "lrc-card" });
          if (!card) {
            cell.disabled = true;
            cell.classList.add("empty");
            return cell;
          }
          cell.append(el("img", { src: res(`${card}.svg`), alt: "" }));
          const handle = (button: number) => {
            if (cell.classList.contains("done")) return;
            flash(button === 0 ? leftButton : rightButton);
            if (goodClick(card, button)) move(cell, card === "fish" ? pond : tree);
            else {
              ctx.sounds.playFile("core/resource/sounds/crash.wav");
              cross.hidden = false;
              clearTimeout(crossTimer);
              crossTimer = window.setTimeout(() => (cross.hidden = true), 500);
            }
          };
          cell.addEventListener("click", () => handle(0));
          cell.addEventListener("contextmenu", (e) => {
            e.preventDefault();
            handle(2);
          });
          return cell;
        }),
      );
      layout();
    }

    /** toLeftTarget / toRightTarget: the animal goes to its place, then disappears. */
    function move(cell: HTMLElement, target: HTMLElement) {
      cell.classList.add("done");
      const img = cell.firstElementChild as HTMLElement;
      const a = img.getBoundingClientRect();
      const t = target.getBoundingClientRect();
      const dx = t.left + t.width / 2 - (a.left + a.width / 2);
      const dy = t.top + t.height * (target === pond ? 0.75 : 0.5) - (a.top + a.height / 2);
      const anim = img.animate([{ translate: "0 0" }, { translate: `${dx}px ${dy}px` }], { duration: 1000, easing: "ease-out", fill: "forwards" });
      anims.push(anim);
      anim.onfinish = () => (img.style.visibility = "hidden");
      found++;
      if (found % LEVEL_CARDS[level] === 0) ctx.bonus.good(() => ctx.nextLevel(), "lion");
    }

    root.addEventListener("contextmenu", (e) => e.preventDefault());
    cross.hidden = true;

    return {
      levelCount: LEVEL_CARDS.length,
      setLevel,
      destroy() {
        ro.disconnect();
        clearTimeout(crossTimer);
      },
    };
  },
};
