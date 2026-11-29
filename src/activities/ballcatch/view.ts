// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/ballcatch/Ballcatch.qml and Ball.qml.
// On touch screens the whole left / right half of the beach acts as the
// hand, so both can be tapped at the same time with two fingers.

import "./ballcatch.css";
import { el } from "../../core/core";
import { showTutorial } from "../../core/tutorial";
import type { ActivityContext, Engine } from "../../core/types";
import { Catch, LEVELS } from "./engine";

export const ballcatchEngine: Engine = {
  create(ctx: ActivityContext) {
    const res = (f: string) => ctx.asset(`activities/ballcatch/resource/${f}`);
    const root = ctx.root;
    root.classList.add("ballcatch");
    const tux = el("img", { className: "bc-tux", src: res("tux.svg"), alt: "" });
    const leftHand = el("img", { className: "bc-hand", src: res("hand.svg"), alt: "" });
    const rightHand = el("img", { className: "bc-hand bc-mirror", src: res("hand.svg"), alt: "" });
    const leftKey = el("img", { className: "bc-key", src: res("arrow_key.svg"), alt: "" });
    const rightKey = el("img", { className: "bc-key bc-mirror", src: res("arrow_key.svg"), alt: "" });
    const ball = el("img", { className: "bc-ball", src: res("ball.svg"), alt: "" });
    const leftArea = el("div", { className: "bc-area bc-area-left" });
    const rightArea = el("div", { className: "bc-area bc-area-right" });
    root.append(tux, leftArea, rightArea, leftHand, rightHand, leftKey, rightKey, ball);
    const touch = matchMedia("(pointer: coarse)").matches;
    leftKey.hidden = rightKey.hidden = touch;

    let level = 0;
    let game = new Catch();
    let timer = 0;
    const anims: Animation[] = [];
    let geo = { W: 0, H: 0, hand: 0, handW: 0, ball: 0, tuxX: 0, tuxY: 0, tuxW: 0, tuxH: 0 };
    let tutorial: ReturnType<typeof showTutorial> | null = showTutorial(ctx, [{ text: ctx.t(touch ? "bcTutoMobile" : "bcTutoDesktop") }], () => (tutorial = null), true);

    const at = (e: HTMLElement, x: number, y: number) => `translate(${x}px, ${y}px)${e.classList.contains("bc-mirror") ? " scaleX(-1)" : ""}`;
    const pos = (e: HTMLElement, x: number, y: number) => (e.style.transform = at(e, x, y));
    const leftStart = () => Math.max(0, geo.W / 2 - geo.handW * 2);
    const rightStart = () => Math.min(geo.W / 2 + geo.handW, geo.W - geo.handW);

    function layout() {
      const W = root.clientWidth;
      const H = root.clientHeight;
      if (!W || !H) return;
      const hand = Math.min(W * 0.25, H * 0.25, 150);
      const tuxH = Math.min(H * 0.3, 200);
      const tuxW = (tuxH * 277.35) / 287.86;
      geo = { W, H, hand, handW: (hand * 147.67) / 194.17, ball: Math.min(100, hand * 0.8), tuxX: W / 2 - tuxW / 2, tuxY: H * 0.6 - tuxH, tuxW, tuxH };
      tux.style.height = `${tuxH}px`;
      pos(tux, geo.tuxX, geo.tuxY);
      for (const h of [leftHand, rightHand]) h.style.height = `${hand}px`;
      ball.style.width = ball.style.height = `${geo.ball}px`;
      const key = Math.min(100, H * 0.2, W * 0.2);
      for (const k of [leftKey, rightKey]) k.style.width = `${key}px`;
      pos(leftKey, W * 0.2 - key / 2, H * 0.5 - key);
      pos(rightKey, W * 0.8 - key / 2, H * 0.5 - key);
      reinit();
    }

    function reinit() {
      for (const a of anims.splice(0)) a.cancel();
      pos(leftHand, leftStart(), geo.H / 2);
      pos(rightHand, rightStart(), geo.H / 2);
      pos(ball, geo.W / 2 - geo.ball / 2, geo.H / 2 + geo.hand / 2 - geo.ball / 2);
    }

    function setLevel(i: number) {
      level = i;
      clearTimeout(timer);
      game = new Catch();
      root.style.backgroundImage = `url("${res(`beach${LEVELS[i].background}.svg`)}")`;
      leftKey.classList.remove("pressed");
      rightKey.classList.remove("pressed");
      layout();
    }

    function moveHand(side: "left" | "right") {
      const hand = side === "left" ? leftHand : rightHand;
      const from = side === "left" ? leftStart() : rightStart();
      const to = side === "left" ? geo.W / 2 - geo.handW - 5 : geo.W / 2 + 5;
      const y = geo.H / 2;
      anims.push(hand.animate([{ transform: at(hand, from, y) }, { transform: at(hand, to, y) }], { duration: LEVELS[level].timerInc, easing: "ease-in-out", fill: "forwards" }));
    }

    function press(side: "left" | "right") {
      if (tutorial || game.finished || game[side]) return;
      const other = side === "left" ? game.right : game.left;
      const starts = game.press(side);
      (side === "left" ? leftKey : rightKey).classList.add("pressed");
      if (starts || other) moveHand(side);
      if (other) ctx.sounds.playFile("core/resource/sounds/smudge.wav");
      if (starts) timer = window.setTimeout(throwBall, LEVELS[level].timerInc);
    }

    function throwBall() {
      const won = game.end();
      const startX = geo.W / 2 - geo.ball / 2;
      const startY = geo.H / 2 + geo.hand / 2 - geo.ball / 2;
      const endX = won ? startX : game.left ? geo.tuxX + geo.tuxW : geo.tuxX - geo.tuxW;
      const endY = geo.tuxY + geo.tuxH - geo.ball;
      ctx.sounds.playFile("core/resource/sounds/brick.wav");
      const a = ball.animate(
        [{ transform: `translate(${startX}px, ${startY}px) scale(1) rotate(0deg)` }, { transform: `translate(${endX}px, ${endY}px) scale(0.5) rotate(360deg)` }],
        { duration: 1000, easing: "ease-in-out", fill: "forwards" },
      );
      anims.push(a);
      a.onfinish = () => {
        if (won) {
          ctx.sounds.playFile("core/resource/sounds/completetask.wav");
          ctx.bonus.good(() => ctx.nextLevel(), "tux");
        } else ctx.bonus.bad(() => setLevel(level), "tux");
      };
    }

    leftArea.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      press("left");
    });
    rightArea.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      press("right");
    });
    const ro = new ResizeObserver(() => {
      if (!game.started) layout();
    });
    ro.observe(root);

    return {
      levelCount: LEVELS.length,
      setLevel,
      onKey(e) {
        if (tutorial) return tutorial.key(e);
        if (e.key === "ArrowLeft") press("left");
        else if (e.key === "ArrowRight") press("right");
        else return false;
        return true;
      },
      destroy() {
        ro.disconnect();
        clearTimeout(timer);
        for (const a of anims) a.cancel();
      },
    };
  },
};
