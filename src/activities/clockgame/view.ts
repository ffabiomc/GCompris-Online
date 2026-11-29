// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/clockgame/Clockgame.qml: drag the hands
// (the closest one to the finger moves) to the asked time.

import "./clockgame.css";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { closestHand, dragHand, handAngles, isRight, pad2, Questions, type ClockLevel, type Time } from "./engine";

const polar = (e: HTMLElement, angle: number, r: number) => {
  const a = (angle * Math.PI) / 180;
  e.style.left = `${50 + r * 100 * Math.sin(a)}%`;
  e.style.top = `${50 - r * 100 * Math.cos(a)}%`;
};

export const clockgameEngine: Engine = {
  settings: () => [
    {
      type: "choice",
      key: "mode",
      label: "ckSystem",
      default: 1,
      choices: [
        { value: 1, label: "ck12" },
        { value: 2, label: "ck24" },
      ],
    },
  ],
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as ClockLevel[]);
    const res = (f: string) => ctx.asset(`activities/clockgame/resource/${f}`);
    const root = ctx.root;
    root.classList.add("clockgame");

    const question = el("p", { className: "ck-question" });
    const face = el("div", { className: "ck-face" });
    const zones = el("img", { className: "ck-zones", src: res("clock_zones.svg"), alt: "" });
    face.append(el("img", { className: "ck-setter", src: res("clock_setter.svg"), alt: "" }), el("img", { className: "ck-bg", src: res("clock_bg.svg"), alt: "" }), zones);
    // Clock image = 0.9 of upstream "radius": the offsets below are divided by 0.9.
    const minuteNumbers = Array.from({ length: 60 }, (_, i) => {
      const t = el("span", { className: `ck-minute${(i + 1) % 5 === 0 ? " five" : ""}`, textContent: String(i + 1) });
      polar(t, ((i + 1) * 360) / 60, 0.33 / 0.9);
      return t;
    });
    const secondTicks = Array.from({ length: 60 }, (_, i) => {
      const t = el("span", { className: "ck-tick ck-second-tick" });
      polar(t, ((i + 1) * 360) / 60, 0.3 / 0.9);
      t.style.rotate = `${90 + ((i + 1) * 360) / 60}deg`;
      return t;
    });
    const hourNumbers = Array.from({ length: 12 }, (_, i) => {
      const t = el("span", { className: "ck-hour", textContent: String(i + 1) });
      polar(t, ((i + 1) * 360) / 12, 0.26 / 0.9);
      return t;
    });
    const hourTicks = Array.from({ length: 12 }, (_, i) => {
      const t = el("span", { className: "ck-tick ck-hour-tick" });
      polar(t, ((i + 1) * 360) / 12, 0.3 / 0.9);
      t.style.rotate = `${90 + ((i + 1) * 360) / 12}deg`;
      return t;
    });
    const helper = el("span", { className: "ck-helper" });
    helper.hidden = true;
    const hands = { h: el("span", { className: "ck-hand ck-h" }), m: el("span", { className: "ck-hand ck-m" }), s: el("span", { className: "ck-hand ck-s" }) };
    face.append(...minuteNumbers, ...secondTicks, ...hourNumbers, ...hourTicks, helper, hands.h, hands.m, hands.s, el("span", { className: "ck-center" }));
    const ok = el("button", { type: "button", className: "ck-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const hint = el("button", { type: "button", className: "ck-hint" }, el("img", { src: ctx.asset("core/resource/bar_hint.svg"), alt: "" }));
    hint.setAttribute("aria-label", ctx.t("hint"));
    const score = createScore();
    const box = el("div", { className: "ck-box" }, face);
    root.append(question, box, el("div", { className: "ck-left" }, score.element), el("div", { className: "ck-right" }, hint, ok));

    let level: ClockLevel;
    let questions = new Questions();
    let sub = 0;
    let target: Time;
    let current: Time;
    let blocked = false;
    let dragging: "h" | "m" | "s" | null = null;
    let cancelError = () => {};

    const twelve = () => (ctx.settings.mode ?? 1) === 1;

    function fit() {
      const size = Math.min(box.clientWidth / 1.15, box.clientHeight);
      face.style.setProperty("--c", `${Math.max(120, size)}px`);
    }
    const ro = new ResizeObserver(fit);
    ro.observe(box);

    function setLevel(i: number) {
      cancelError();
      level = levels[i];
      questions = new Questions();
      sub = 0;
      score.set(0, level.numberOfSubLevels);
      startSub();
    }

    function startSub() {
      ({ target, current } = questions.next(level, twelve()));
      blocked = false;
      const visible = (v: boolean | undefined) => v ?? true;
      zones.hidden = !visible(level.zonesVisible);
      for (const t of minuteNumbers) t.hidden = !(level.displayMinutesHand && visible(level.minutesVisible));
      for (const t of secondTicks) t.hidden = !level.displaySecondsHand;
      for (const t of hourNumbers) t.hidden = !visible(level.hoursVisible);
      hourTicks.forEach((t, i) => (t.hidden = !(visible(level.hoursMarksVisible) || (i + 1) % 3 === 0)));
      hands.m.hidden = !level.displayMinutesHand;
      hands.s.hidden = !level.displaySecondsHand;
      hint.hidden = Boolean(level.noHint);
      if (level.noHint) helper.hidden = true;
      question.textContent = [ctx.t("ckSet"), ctx.tn("ckHours", target.h), ctx.tn("ckMinutes", target.m), ...(level.displaySecondsHand ? [ctx.tn("ckSeconds", target.s)] : [])]
        .map((s) => s.replace(" ", " "))
        .join(" ")
        .replace(" ", " ");
      render();
    }

    function render() {
      const a = handAngles(current);
      for (const k of ["h", "m", "s"] as const) hands[k].style.rotate = `${a[k]}deg`;
      minuteNumbers.forEach((t, i) => t.classList.toggle("current", current.m === (i + 1) % 60 || (level.displaySecondsHand && current.s === (i + 1) % 60)));
      hourNumbers.forEach((t, i) => t.classList.toggle("current", current.h === (i + 1) % 12));
      helper.textContent = `${pad2(twelve() ? current.h : current.h + 12)}:${pad2(current.m)}:${pad2(current.s)}`;
      ok.disabled = blocked;
    }

    function angleAt(e: PointerEvent) {
      const r = face.getBoundingClientRect();
      const x = e.clientX - (r.left + r.width / 2);
      const y = e.clientY - (r.top + r.height / 2);
      return ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360;
    }
    face.addEventListener("pointerdown", (e) => {
      if (blocked) return;
      e.preventDefault();
      face.setPointerCapture(e.pointerId);
      dragging = closestHand(angleAt(e), current, level.displayMinutesHand, level.displaySecondsHand);
    });
    face.addEventListener("pointermove", (e) => {
      if (!dragging || blocked) return;
      current = dragHand(current, dragging, angleAt(e));
      render();
    });
    const stop = () => (dragging = null);
    face.addEventListener("pointerup", stop);
    face.addEventListener("pointercancel", stop);

    function check() {
      if (blocked) return;
      blocked = true;
      render();
      if (isRight(current, target)) {
        sub++;
        score.set(sub, level.numberOfSubLevels);
        ctx.sounds.playFile("core/resource/sounds/completetask.wav");
        score.win(() => {
          if (sub >= level.numberOfSubLevels) ctx.bonus.good(() => ctx.nextLevel(), "gnu");
          else startSub();
        });
      } else {
        ctx.sounds.playFile("core/resource/sounds/crash.wav");
        cancelError = flashError(zones.parentElement as HTMLElement, () => {
          blocked = false;
          render();
        });
      }
    }
    ok.addEventListener("click", check);
    hint.addEventListener("click", () => (helper.hidden = !helper.hidden));

    return {
      levelCount: levels.length,
      setLevel,
      onSettingsChanged() {
        setLevel(levels.indexOf(level));
      },
      onKey(e) {
        if (e.key !== "Enter") return false;
        check();
        return true;
      },
      destroy() {
        ro.disconnect();
        cancelError();
      },
    };
  },
};
