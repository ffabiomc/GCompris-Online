// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/target/Target.qml, TargetItem.qml and
// Arrow.qml: click (or Space) throws a dart at the cross while the target
// drifts; then type the total of the darts.

import "./target.css";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { circleColors, scoreAt, STEP, type TargetLevel } from "./engine";

const BACKSPACE = "⌫";

export const targetEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as TargetLevel[]);
    const res = (f: string) => ctx.asset(`activities/target/resource/${f}`);
    const root = ctx.root;
    root.classList.add("target");
    root.style.backgroundImage = `url("${res("target_background.svg")}")`;

    const board = el("div", { className: "tg-board" });
    const cross = el("img", { className: "tg-cross", src: res("cross.svg"), alt: "" });
    const sum = el("p", { className: "tg-sum" });
    const entry = el("p", { className: "tg-entry" });
    const keyboard = el("div", { className: "tg-keyboard" });
    for (const k of [..."0123456789", BACKSPACE]) {
      const b = el("button", { type: "button", className: "tg-key", textContent: k });
      b.addEventListener("click", () => type(k));
      keyboard.append(b);
    }
    const ok = el("button", { type: "button", className: "tg-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const score = createScore();
    const field = el("div", { className: "tg-field" }, board, cross);
    root.append(field, el("div", { className: "tg-texts" }, sum, entry), keyboard, el("div", { className: "tg-side" }, ok, score.element));

    let level: TargetLevel;
    let sub = 0;
    let thrown = 0;
    let flying = false;
    let scores: number[] = [];
    let total = 0;
    let answer = "";
    let inputLocked = true;
    let scale = 1;
    let raf = 0;
    let cancelError = () => {};
    const timers: number[] = [];
    // Drift of the target (Behavior on anchors.*CenterOffset, 3 s, InOutQuad).
    const axis = () => ({ from: 0, to: 0, t0: 0 });
    const drift = { x: axis(), y: axis() };
    let moving = false;

    const maxSize = () => level.circleValues.length * STEP;
    function randomOffset(old: number) {
      if (old !== 0 && Math.random() < 0.5) return 0;
      const m = maxSize();
      let v: number;
      do v = Math.floor(Math.random() * m) - m / 2;
      while (v === old);
      return v;
    }
    const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
    function offset(a: { from: number; to: number; t0: number }, now: number) {
      const t = Math.min(1, (now - a.t0) / 3000);
      if (t >= 1 && moving) {
        const at = a.to;
        Object.assign(a, { from: at, to: randomOffset(at), t0: now });
        return at;
      }
      return a.from + (a.to - a.from) * ease(t);
    }
    function frame(now: number) {
      const x = offset(drift.x, now);
      const y = offset(drift.y, now);
      board.style.translate = `${x * scale}px ${y * scale}px`;
      board.dataset.x = String(x);
      board.dataset.y = String(y);
      raf = requestAnimationFrame(frame);
    }

    function layout() {
      if (!level) return;
      const w = field.clientWidth;
      const h = field.clientHeight;
      scale = Math.max(0.3, Math.min(1.6, (Math.min(w, h) * 0.9) / maxSize()));
      root.style.setProperty("--s", String(scale));
    }
    const ro = new ResizeObserver(layout);
    ro.observe(field);

    function setLevel(i: number) {
      cancelError();
      level = levels[i];
      sub = 0;
      score.set(0, level.subLevels);
      startSub();
    }

    function startSub() {
      for (const t of timers.splice(0)) clearTimeout(t);
      const colors = circleColors(level.circleValues.length);
      board.replaceChildren(
        ...level.circleValues
          .map((v, k) => {
            const c = el("div", { className: "tg-circle" }, el("span", { textContent: String(v) }));
            c.style.setProperty("--d", String(STEP * (k + 1)));
            c.style.background = colors[k];
            return c;
          })
          .reverse(),
      );
      layout();
      scores = [];
      total = 0;
      thrown = 0;
      flying = false;
      answer = "";
      inputLocked = false;
      moving = true;
      const now = performance.now();
      Object.assign(drift.x, { from: 0, to: randomOffset(0), t0: now });
      Object.assign(drift.y, { from: 0, to: randomOffset(0), t0: now });
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
      render();
    }

    function render() {
      const done = thrown === level.arrows && !flying;
      root.classList.toggle("answering", done);
      sum.textContent = scores.join(" + ") + (done ? " = " : "");
      entry.textContent = done ? answer || "?" : "";
      ok.disabled = !done || inputLocked;
      cross.hidden = thrown === level.arrows;
    }

    function shoot() {
      if (thrown >= level.arrows || flying || inputLocked) return;
      ctx.sounds.playFile("activities/target/resource/arrow.wav");
      flying = true;
      thrown++;
      const dart = el("div", { className: "tg-dart" });
      field.append(dart);
      dart.animate([{ scale: 2, opacity: 1 }, { scale: 1, opacity: 1 }], { duration: 1000, easing: "ease-in-out", fill: "forwards" });
      render();
      timers.push(
        window.setTimeout(() => {
          // The dart lands at the cross (the center of the field).
          const x = -Number(board.dataset.x);
          const y = -Number(board.dataset.y);
          dart.remove();
          const stuck = el("div", { className: "tg-dart" });
          stuck.style.translate = `calc(${x} * var(--s) * 1px) calc(${y} * var(--s) * 1px)`;
          board.append(stuck);
          const v = scoreAt(Math.hypot(x, y), level.circleValues);
          scores.push(v);
          total += v;
          flying = false;
          if (thrown === level.arrows) {
            moving = false;
            const now = performance.now();
            Object.assign(drift.x, { from: Number(board.dataset.x), to: 0, t0: now });
            Object.assign(drift.y, { from: Number(board.dataset.y), to: 0, t0: now });
          }
          render();
        }, 1000),
      );
    }

    function type(k: string) {
      if (inputLocked || thrown < level.arrows || flying) return;
      if (k === BACKSPACE) answer = answer.slice(0, -1);
      else if (/^\d$/.test(k) && answer.length <= String(total).length) answer += k;
      render();
    }

    function check() {
      if (ok.disabled) return;
      inputLocked = true;
      render();
      if (answer === String(total)) {
        sub++;
        score.set(sub, level.subLevels);
        ctx.sounds.playFile("core/resource/sounds/completetask.wav");
        score.win(() => {
          if (sub >= level.subLevels) ctx.bonus.good(() => ctx.nextLevel(), "flower");
          else startSub();
        });
      } else {
        ctx.sounds.playFile("core/resource/sounds/crash.wav");
        cancelError = flashError(entry, () => {
          inputLocked = false;
          render();
        });
      }
    }

    field.addEventListener("click", shoot);
    ok.addEventListener("click", check);

    return {
      levelCount: levels.length,
      setLevel,
      onKey(e) {
        if (thrown < level.arrows) {
          if (e.key !== " " && e.key !== "Enter") return false;
          shoot();
        } else if (e.key === "Enter") check();
        else if (e.key === "Backspace") type(BACKSPACE);
        else if (/^\d$/.test(e.key)) type(e.key);
        else return false;
        return true;
      },
      destroy() {
        cancelAnimationFrame(raf);
        ro.disconnect();
        cancelError();
        for (const t of timers) clearTimeout(t);
      },
    };
  },
};
