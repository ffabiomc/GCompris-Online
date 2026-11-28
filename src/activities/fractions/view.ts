// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/fractions_create/FractionsCreate.qml,
// ChartDisplay.qml, PieGraph.qml and RectangleChart.qml.

import "./fractions.css";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { checkAnswer, makeQuestion, subLevelsOf, type FractionsLevel, type FractionsMode, type Question, type SubLevel } from "./engine";

const SVG = "http://www.w3.org/2000/svg";

export const fractionsEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const mode = (ctx.info.options.mode as FractionsMode) ?? "selectPie";
    const levels = levelFiles.flatMap((f) => f.data as FractionsLevel[]);
    const root = ctx.root;
    root.classList.add("fractions", mode);
    root.style.backgroundImage = `url("${ctx.asset("activities/fractions_create/background.svg")}")`;

    const instruction = el("p", { className: "fr-instruction" });
    instruction.setAttribute("aria-live", "polite");
    const charts = el("div", { className: "fr-charts" });
    const number = (cls: string) => {
      const value = el("span", { className: "fr-value" });
      const minus = el("button", { type: "button", className: "fr-arrow" }, el("img", { src: ctx.asset("core/resource/bar_previous.svg"), alt: "−" }));
      const plus = el("button", { type: "button", className: "fr-arrow" }, el("img", { src: ctx.asset("core/resource/bar_next.svg"), alt: "+" }));
      return { e: el("div", { className: `fr-number ${cls}` }, minus, value, plus), value, minus, plus };
    };
    const num = number("num");
    const den = number("den");
    const fraction = el("div", { className: "fr-fraction" }, num.e, el("div", { className: "fr-bar" }), den.e);
    const ok = el("button", { type: "button", className: "fr-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const score = createScore();
    score.element.classList.add("fr-score");
    root.append(instruction, el("div", { className: "fr-main" }, el("div", { className: "fr-area" }, charts), el("div", { className: "fr-side" }, fraction, ok)), score.element);

    let subLevels: SubLevel[] = [];
    let index = 0;
    let q: Question;
    let previous: { n: number; d: number } | null = null;
    let selected: boolean[] = [];
    let n = 0;
    let d = 0;
    let blocked = false;
    let cancelError = () => {};

    function setLevel(i: number) {
      cancelError();
      subLevels = subLevelsOf(levels[i]);
      index = 0;
      score.set(0, subLevels.length);
      question();
    }

    function question() {
      q = makeQuestion(subLevels[index], mode, previous);
      previous = { n: q.numerator, d: q.denominator };
      instruction.textContent = mode === "findFraction" ? ctx.t("frFind") : ctx.tr(q.instruction);
      const total = q.charts * q.denominator;
      selected = Array.from({ length: total }, (_, k) => mode === "findFraction" && k < q.numerator);
      n = mode === "findFraction" && !q.editNumerator ? q.numerator : 0;
      d = mode === "findFraction" && q.editDenominator ? 0 : q.denominator;
      blocked = false;
      charts.style.setProperty("--charts", String(q.charts));
      renderCharts();
      renderFraction();
    }

    function renderCharts() {
      charts.replaceChildren(...Array.from({ length: q.charts }, (_, c) => (q.chartType === "pie" ? pie(c) : square(c))));
    }

    function toggle(k: number) {
      if (blocked || mode === "findFraction") return;
      selected[k] = !selected[k];
      n += selected[k] ? 1 : -1;
      renderCharts();
      renderFraction();
    }

    function part(k: number, shape: Element) {
      shape.setAttribute("class", `fr-part${selected[k] ? " selected" : ""}`);
      if (mode === "selectPie") {
        shape.setAttribute("role", "button");
        shape.setAttribute("tabindex", "0");
        shape.setAttribute("aria-pressed", String(selected[k]));
        shape.addEventListener("click", () => toggle(k));
        shape.addEventListener("keydown", (e) => {
          if ((e as KeyboardEvent).key === " ") {
            e.preventDefault();
            toggle(k);
          }
        });
      }
      return shape;
    }

    function pie(c: number): Element {
      const svg = document.createElementNS(SVG, "svg");
      svg.setAttribute("viewBox", "-1.05 -1.05 2.1 2.1");
      svg.setAttribute("class", "fr-chart pie");
      for (let s = 0; s < q.denominator; s++) {
        const k = c * q.denominator + s;
        let shape: Element;
        if (q.denominator === 1) {
          shape = document.createElementNS(SVG, "circle");
          shape.setAttribute("r", "1");
        } else {
          const a0 = (s / q.denominator) * 2 * Math.PI - Math.PI / 2;
          const a1 = ((s + 1) / q.denominator) * 2 * Math.PI - Math.PI / 2;
          const large = a1 - a0 > Math.PI ? 1 : 0;
          shape = document.createElementNS(SVG, "path");
          shape.setAttribute("d", `M0 0 L${Math.cos(a0)} ${Math.sin(a0)} A1 1 0 ${large} 1 ${Math.cos(a1)} ${Math.sin(a1)}Z`);
        }
        svg.append(part(k, shape));
      }
      return svg;
    }

    function square(c: number): Element {
      const svg = document.createElementNS(SVG, "svg");
      svg.setAttribute("viewBox", `-0.02 -0.02 1.04 1.04`);
      svg.setAttribute("class", "fr-chart square");
      for (let s = 0; s < q.denominator; s++) {
        const rect = document.createElementNS(SVG, "rect");
        rect.setAttribute("x", String(s / q.denominator));
        rect.setAttribute("y", "0");
        rect.setAttribute("width", String(1 / q.denominator));
        rect.setAttribute("height", "1");
        svg.append(part(c * q.denominator + s, rect));
      }
      return svg;
    }

    function renderFraction() {
      num.value.textContent = String(n);
      den.value.textContent = String(d);
      num.e.classList.toggle("editable", q.editNumerator);
      den.e.classList.toggle("editable", q.editDenominator);
      for (const x of [num, den]) {
        const editable = x === num ? q.editNumerator : q.editDenominator;
        x.minus.hidden = x.plus.hidden = !editable;
      }
    }

    const change = (which: "n" | "d", delta: number) => {
      if (blocked) return;
      if (which === "n") n = Math.max(0, n + delta);
      else d = Math.max(0, d + delta);
      renderFraction();
    };
    num.minus.addEventListener("click", () => change("n", -1));
    num.plus.addEventListener("click", () => change("n", 1));
    den.minus.addEventListener("click", () => change("d", -1));
    den.plus.addEventListener("click", () => change("d", 1));

    function check() {
      if (blocked) return;
      blocked = true;
      const good = checkAnswer(q, mode, { selected: selected.filter(Boolean).length, numerator: n, denominator: d });
      if (good) {
        index++;
        score.set(index, subLevels.length);
        ctx.sounds.play("good");
        score.win(() => {
          if (index >= subLevels.length) ctx.bonus.good(() => ctx.nextLevel(), "flower");
          else question();
        });
      } else {
        ctx.sounds.play("bad");
        cancelError = flashError(mode === "findFraction" ? fraction : charts, () => (blocked = false));
      }
    }
    ok.addEventListener("click", check);

    return {
      get levelCount() {
        return levels.length;
      },
      setLevel,
      onKey(e) {
        if (e.key === "Enter") {
          check();
          return true;
        }
        if (mode === "findFraction") {
          const keys: Record<string, () => void> = {
            ArrowUp: () => change(q.editNumerator ? "n" : "d", 1),
            ArrowDown: () => change(q.editNumerator ? "n" : "d", -1),
            ArrowRight: () => change(q.editDenominator ? "d" : "n", 1),
            ArrowLeft: () => change(q.editDenominator ? "d" : "n", -1),
          };
          if (keys[e.key]) {
            keys[e.key]();
            return true;
          }
        }
        return false;
      },
      destroy() {
        cancelError();
      },
    };
  },
};
