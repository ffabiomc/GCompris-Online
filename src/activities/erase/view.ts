// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/erase/Erase.qml and Block.qml.

import "./erase.css";
import { el, shuffle } from "../../core/core";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine } from "../../core/types";
import { BLOCKS, EraseBoard, gridSize, LEVELS, PHOTOS, SUBLEVELS, type EraseType } from "./engine";

const RES = "activities/erase/resource/";
const MODE = { AUTOMATIC: 1, OK_BUTTON: 2 } as const;

export const eraseEngine: Engine = {
  settings: () => [
    {
      type: "choice",
      key: "mode",
      label: "mode",
      default: MODE.AUTOMATIC,
      choices: [
        { value: MODE.AUTOMATIC, label: "automatic" },
        { value: MODE.OK_BUTTON, label: "okButton" },
      ],
    },
  ],

  create(ctx: ActivityContext) {
    const type = ctx.info.options.type as EraseType;
    const root = ctx.root;
    root.classList.add("erase-activity");

    const photo = el("img", { className: "er-photo", alt: "" });
    const grid = el("div", { className: "er-grid" });
    const score = createScore();
    score.element.classList.add("er-score");
    const ok = el("button", { type: "button", className: "er-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    root.append(photo, grid, score.element, ok);

    const photos = shuffle(PHOTOS);
    let photoIndex = 0;
    let blockIndex = 0;
    let level = 0;
    let sub = 0;
    let board: EraseBoard;
    let blocks: HTMLElement[] = [];
    let finished = false;

    function setLevel(index: number) {
      level = index;
      sub = 0;
      score.set(0, SUBLEVELS);
      newPicture();
    }

    function newPicture() {
      finished = false;
      ok.hidden = true;
      photoIndex = (photoIndex + 1) % photos.length;
      blockIndex = (blockIndex + 1) % BLOCKS.length;
      const [file, h, v] = photos[photoIndex];
      photo.src = ctx.asset(RES + file);
      photo.style.objectPosition = `${h} ${v}`;
      const { nx, ny } = gridSize(level, root.clientWidth, root.clientHeight);
      grid.style.gridTemplateColumns = `repeat(${nx}, 1fr)`;
      grid.style.gridTemplateRows = `repeat(${ny}, 1fr)`;
      board = new EraseBoard(nx * ny);
      blocks = Array.from({ length: nx * ny }, (_, i) => {
        const b = el("div", { className: "er-block" });
        b.style.backgroundImage = `url("${ctx.asset(RES + BLOCKS[blockIndex])}")`;
        b.dataset.i = String(i);
        if (type === "click") b.addEventListener("click", () => erase(i));
        if (type === "double_click") b.addEventListener("dblclick", () => erase(i));
        return b;
      });
      grid.replaceChildren(...blocks);
    }

    function erase(i: number) {
      if (finished || !board.erase(i)) return;
      blocks[i].classList.add("gone");
      ctx.sounds.playFile(RES + (i % 2 ? "eraser1.wav" : "eraser2.wav"));
      if (board.done) pictureDone();
    }

    function pictureDone() {
      finished = true;
      sub++;
      score.set(sub, SUBLEVELS);
      ctx.sounds.playFile("core/resource/sounds/win.wav");
      // Automatic mode goes on by itself; OK-button mode lets the child look at the photo.
      if (ctx.settings.mode === MODE.OK_BUTTON) ok.hidden = false;
      else score.win(next);
    }

    function next() {
      if (sub >= SUBLEVELS) ctx.bonus.good(() => ctx.nextLevel(), "flower");
      else newPicture();
    }
    ok.addEventListener("click", () => {
      ok.hidden = true;
      next();
    });

    // Moving over the blocks erases them (mouse hover, or a finger sliding).
    if (type === "erase") {
      const at = (e: PointerEvent) => {
        const target = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
        const i = target?.closest(".er-block") ? Number((target.closest(".er-block") as HTMLElement).dataset.i) : -1;
        if (i >= 0) erase(i);
      };
      grid.addEventListener("pointermove", at);
      grid.addEventListener("pointerdown", (e) => {
        grid.releasePointerCapture?.(e.pointerId);
        at(e);
      });
    }

    return {
      levelCount: LEVELS,
      setLevel,
      onKey(e) {
        // Keyboard: Space erases the next block (upstream has no keyboard support).
        if (e.key === " " && !finished) {
          const i = blocks.findIndex((_, k) => !board.isErased(k));
          if (i >= 0) erase(i);
          return true;
        }
        if (e.key === "Enter" && !ok.hidden) {
          ok.click();
          return true;
        }
        return false;
      },
      destroy() {},
    };
  },
};
