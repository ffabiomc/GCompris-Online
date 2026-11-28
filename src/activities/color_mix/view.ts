// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/color_mix/ColorMix.qml and ColorChooser.qml:
// three tubes of paint (or flashlights) aim at the circle in the middle;
// set each one with − / + or its slider to match the target color.

import "./colormix.css";
import { el } from "../../core/core";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine } from "../../core/types";
import { colorOf, hints, LEVELS, maxStepsOf, randomTarget, SUB_LEVELS, type Triple } from "./engine";

export const colorMixEngine: Engine = {
  create(ctx: ActivityContext) {
    const rgb = Boolean(ctx.info.options.rgb);
    const res = (f: string) => ctx.asset(`activities/color_mix/resource/${f}`);
    const root = ctx.root;
    root.classList.add("colormix", rgb ? "light" : "paint");
    root.style.backgroundImage = `url("${res(rgb ? "background.svg" : "background2.svg")}")`;

    const target = el("div", { className: "cm-target" });
    const result = el("div", { className: "cm-result" });
    const help = el("p", { className: "cm-help" });
    help.setAttribute("aria-live", "polite");
    const ok = el("button", { type: "button", className: "cm-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const score = createScore();
    score.element.classList.add("cm-score");

    const hues = rgb ? ["r", "g", "b"] : ["m", "y", "c"];
    const tools = rgb ? ["flashlight-red", "flashlight-green", "flashlight-blue"] : ["tube-magenta", "tube-yellow", "tube-cyan"];
    const names = rgb ? ["cmRed", "cmGreen", "cmBlue"] : ["cmMagenta", "cmYellow", "cmCyan"];
    const current: Triple = [0, 0, 0];
    const choosers = [0, 1, 2].map((i) => chooser(i));
    const scene = el("div", { className: "cm-scene" }, result, ...choosers.map((c) => c.element));
    root.append(
      el("div", { className: "cm-top" }, el("span", { className: "cm-match", textContent: ctx.t("cmMatch") }), target),
      el("div", { className: "cm-area" }, scene, help),
      ok,
      score.element,
    );

    let level = 0;
    let maxSteps = 1;
    let goal: Triple = [0, 0, 0];
    let last: Triple | null = null;
    let sub = 0;
    let blocked = false;

    function chooser(i: number) {
      const glow = el("img", { className: "cm-glow", src: rgb ? res(`flashlight2-${hues[i]}.svg`) : "", alt: "" });
      const beam = el("img", { className: "cm-beam", src: res(rgb ? `light-${hues[i]}.svg` : `brush-${hues[i]}.svg`), alt: "" });
      const minus = el("button", { type: "button", className: "cm-step" }, el("img", { src: res("minus.svg"), alt: "−" }));
      const plus = el("button", { type: "button", className: "cm-step" }, el("img", { src: res("plus.svg"), alt: "+" }));
      const slider = el("input", { type: "range", className: "cm-slider" }) as HTMLInputElement;
      slider.min = "0";
      slider.setAttribute("aria-label", ctx.t(names[i]));
      const element = el(
        "div",
        { className: `cm-chooser c${i + 1}` },
        el("img", { className: "cm-tool", src: res(`${tools[i]}.svg`), alt: "" }),
        glow,
        beam,
        el("div", { className: "cm-controls" }, minus, slider, plus),
      );
      const set = (v: number) => {
        if (blocked) return;
        current[i] = Math.max(0, Math.min(maxSteps, v));
        help.textContent = "";
        paint();
      };
      minus.addEventListener("click", () => set(current[i] - 1));
      plus.addEventListener("click", () => set(current[i] + 1));
      slider.addEventListener("input", () => set(Number(slider.value)));
      return { element, glow, beam, slider };
    }

    function paint() {
      result.style.background = colorOf(current, maxSteps, rgb);
      choosers.forEach((c, i) => {
        const f = current[i] / maxSteps;
        c.slider.max = String(maxSteps);
        c.slider.value = String(current[i]);
        c.element.style.setProperty("--f", String(f));
        c.beam.hidden = current[i] === 0;
      });
    }

    function setLevel(index: number) {
      level = index;
      sub = 0;
      score.set(0, SUB_LEVELS);
      question();
    }

    function question() {
      maxSteps = maxStepsOf(level);
      goal = randomTarget(maxSteps, last);
      last = goal;
      current.fill(0);
      target.style.background = colorOf(goal, maxSteps, rgb);
      help.textContent = "";
      blocked = false;
      paint();
    }

    function check() {
      if (blocked) return;
      const h = hints(current, goal, rgb);
      help.textContent = h.map((k) => ctx.t(k)).join("\n");
      if (h.length) {
        ctx.sounds.play("bad");
        return;
      }
      blocked = true;
      sub++;
      score.set(sub, SUB_LEVELS);
      ctx.sounds.play("good");
      score.win(() => {
        if (sub >= SUB_LEVELS) ctx.bonus.good(() => ctx.nextLevel(), "gnu");
        else question();
      });
    }
    ok.addEventListener("click", check);

    return {
      get levelCount() {
        return LEVELS;
      },
      setLevel,
      onKey(e) {
        if (e.key === "Enter") {
          check();
          return true;
        }
        return false;
      },
      destroy() {},
    };
  },
};
