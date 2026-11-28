// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/reversecount/Reversecount.qml, Tux.qml and
// ChooseDiceBar.qml: count the blocks to the fish and set the domino.

import "./reversecount.css";
import { el } from "../../core/core";
import { DOMINO, dominoSetting, fillHalf } from "../../core/domino";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { RING, ReverseCount, heading, type ReverseLevel } from "./engine";

export const reversecountEngine: Engine = {
  settings: () => [dominoSetting()],

  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as ReverseLevel[]);
    const res = (f: string) => ctx.asset(`activities/reversecount/resource/${f}`);
    const root = ctx.root;
    root.classList.add("reversecount");

    const board = el("div", { className: "rc-board" });
    for (const [x, y] of RING) {
      const b = el("img", { className: "rc-block", src: res("ice-block.svg"), alt: "" });
      b.style.setProperty("--x", String(x));
      b.style.setProperty("--y", String(y));
      board.append(b);
    }
    const fish = el("img", { className: "rc-fish", src: res("fish-blue.svg"), alt: "" });
    const tux = el("img", { className: "rc-tux", src: ctx.asset("activities/maze/resource/tux_top_south.svg"), alt: "" });
    const halves = [el("button", { type: "button", className: "domino-half rc-half" }), el("button", { type: "button", className: "domino-half rc-half" })];
    const ok = el("button", { type: "button", className: "rc-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const bar = el("div", { className: "rc-bar" }, ok, el("div", { className: "domino rc-domino" }, ...halves));
    board.append(fish, tux, bar);
    const clock = el("img", { className: "rc-clock", alt: "" });
    root.append(clock, el("div", { className: "rc-area" }, board));

    let game: ReverseCount;
    let values = [0, 0];
    let max = 1;
    let busy = false;
    let timer = 0;
    let rotation = -90;
    let half = 0;

    function place(e: HTMLElement, i: number) {
      e.style.setProperty("--x", String(RING[i][0]));
      e.style.setProperty("--y", String(RING[i][1]));
    }

    function setLevel(i: number) {
      clearTimeout(timer);
      game = new ReverseCount(levels[i]);
      max = levels[i].maxNumber;
      values = [0, 0];
      busy = false;
      rotation = -90;
      tux.style.transitionDuration = "0ms";
      place(tux, 0);
      tux.style.rotate = `${rotation}deg`;
      void tux.offsetWidth;
      tux.style.transitionDuration = "";
      place(fish, game.fish);
      fish.classList.remove("hidden");
      setClock(game.lives);
      render();
    }

    function setClock(n: number) {
      clock.src = res(`flower${n}.svg`);
      clock.classList.remove("turn");
      void clock.offsetWidth;
      clock.classList.add("turn");
    }

    function render() {
      halves.forEach((h, k) => {
        fillHalf(h, values[k], ctx.settings.domino ?? DOMINO.DOT, ctx.asset);
        h.disabled = busy;
        h.classList.toggle("cursor", root.classList.contains("keyboard") && k === half);
      });
      ok.disabled = busy;
    }

    function change(k: number, delta: number) {
      if (busy) return;
      values[k] = (values[k] + delta + max + 1) % (max + 1);
      ctx.sounds.playFile("core/resource/sounds/scroll.wav");
      render();
    }

    function validate() {
      if (busy) return;
      const r = game.answer(values[0] + values[1]);
      if (r === "none") return;
      if (r !== "good") {
        ctx.sounds.playFile("core/resource/sounds/darken.wav");
        setClock(game.lives);
        if (r === "lost") {
          busy = true;
          render();
          ctx.bonus.bad(() => setLevel(levels.indexOf(game.level)), "tux");
        }
        return;
      }
      busy = true;
      render();
      walk(game.distance);
    }

    /** Tux walks block by block, faster for longer walks (Tux.duration). */
    function walk(steps: number) {
      const duration = 1000 - steps * 40;
      tux.style.setProperty("--speed", `${duration}ms`);
      let pos = game.tux;
      const step = () => {
        pos = (pos + 1) % RING.length;
        const h = heading(pos);
        // Turn the shortest way, as RotationAnimation would.
        let d = h - (((rotation % 360) + 540) % 360 - 180);
        d = ((d + 540) % 360) - 180;
        rotation += d;
        tux.style.rotate = `${rotation}deg`;
        place(tux, pos);
        ctx.sounds.playFile("activities/reversecount/resource/icy_walk.wav");
        if (pos !== game.fish) {
          timer = window.setTimeout(step, duration);
          return;
        }
        timer = window.setTimeout(() => {
          ctx.sounds.playFile("activities/gnumch-equality/resource/eat.wav");
          if (game.eat()) {
            fish.classList.add("hidden");
            setClock(Math.min(game.lives + 1, 6));
            ctx.bonus.good(() => ctx.nextLevel(), "flower");
            return;
          }
          fish.classList.add("hidden");
          timer = window.setTimeout(() => {
            place(fish, game.fish);
            fish.classList.remove("hidden");
            values = [0, 0];
            busy = false;
            render();
          }, 500);
        }, duration);
      };
      step();
    }

    halves.forEach((h, k) => {
      h.addEventListener("click", () => change(k, 1));
      h.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        change(k, -1);
      });
    });
    ok.addEventListener("click", validate);

    return {
      levelCount: levels.length,
      setLevel,
      onSettingsChanged: render,
      onKey(e) {
        const keys: Record<string, () => void> = {
          ArrowLeft: () => (half = 0),
          ArrowRight: () => (half = 1),
          ArrowUp: () => change(half, 1),
          ArrowDown: () => change(half, -1),
        };
        if (keys[e.key]) {
          root.classList.add("keyboard");
          keys[e.key]();
          render();
          return true;
        }
        if (e.key === "Enter") {
          validate();
          return true;
        }
        return false;
      },
      destroy() {
        clearTimeout(timer);
      },
    };
  },
};
