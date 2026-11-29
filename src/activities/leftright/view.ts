// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/leftright/Leftright.qml: a hand on the
// blackboard, and the buttons Left hand / Right hand (or ← / →).

import "./leftright.css";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine } from "../../core/types";
import { isLeft, levelHands, LEVELS, type Hand } from "./engine";

export const leftrightEngine: Engine = {
  create(ctx: ActivityContext) {
    const res = (f: string) => ctx.asset(`activities/leftright/resource/${f}`);
    const root = ctx.root;
    root.classList.add("leftright");
    const light = el("img", { className: "lr-light", src: res("light.svg"), alt: "" });
    const hand = el("img", { className: "lr-hand", alt: "" });
    const board = el("div", { className: "lr-board" }, el("img", { className: "lr-blackboard", src: res("blackboard.svg"), alt: "" }), light, hand);
    const left = el("button", { type: "button", className: "lr-answer", textContent: ctx.t("lrLeft") });
    const right = el("button", { type: "button", className: "lr-answer", textContent: ctx.t("lrRight") });
    const score = createScore();
    root.append(board, el("div", { className: "lr-buttons" }, left, right), score.element);

    let hands: Hand[] = [];
    let sub = 0;
    let blocked = true;
    let cancelError = () => {};
    let fade = 0;

    function setLevel(i: number) {
      cancelError();
      hands = levelHands(i);
      sub = 0;
      score.set(0, hands.length);
      show();
    }

    function show() {
      blocked = true;
      board.classList.add("off");
      clearTimeout(fade);
      fade = window.setTimeout(() => {
        hand.src = res(hands[sub].image);
        hand.style.rotate = `${hands[sub].rotation}deg`;
        board.classList.remove("off");
        fade = window.setTimeout(() => (blocked = false), 300);
      }, 300);
    }

    function answer(leftAnswer: boolean, button: HTMLElement) {
      if (blocked) return;
      blocked = true;
      if (isLeft(hands[sub]) === leftAnswer) {
        ctx.sounds.playFile("core/resource/sounds/completetask.wav");
        sub++;
        score.set(sub, hands.length);
        score.win(() => {
          if (sub >= hands.length) ctx.bonus.good(() => ctx.nextLevel(), "flower");
          else show();
        });
      } else {
        ctx.sounds.playFile("core/resource/sounds/crash.wav");
        cancelError = flashError(button, () => (blocked = false));
      }
    }
    left.addEventListener("click", () => answer(true, left));
    right.addEventListener("click", () => answer(false, right));

    return {
      levelCount: LEVELS.length,
      setLevel,
      onKey(e) {
        if (e.key === "ArrowLeft") answer(true, left);
        else if (e.key === "ArrowRight") answer(false, right);
        else return false;
        return true;
      },
      destroy() {
        clearTimeout(fade);
        cancelError();
      },
    };
  },
};
