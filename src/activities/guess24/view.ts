// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/guess24/Guess24.qml: pick a card, an
// operator and another card; the result replaces the second card. After
// three operations the last card must be 24. Undo; the hint shows a solution
// step by step after a wrong try.

import "./guess24.css";
import { el, shuffle } from "../../core/core";
import { flashError } from "../../core/error";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { OPERATORS, apply, pickSolution, solutionSteps, type Guess24Level, type Op, type Problem } from "./engine";

interface Step {
  from: number;
  to: number;
  valFrom: number;
  valTo: number;
  text: string;
}

export const guess24Engine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as Guess24Level[]);
    const root = ctx.root;
    root.classList.add("guess24");
    root.style.backgroundImage = `url("${ctx.asset("activities/guesscount/resource/backgroundW01.svg")}")`;

    const instruction = el("p", { className: "g24-instruction", textContent: ctx.t("g24Instruction") });
    const cardsBox = el("div", { className: "g24-cards" });
    const opsBox = el("div", { className: "g24-ops" });
    const steps = el("pre", { className: "g24-steps" });
    const solution = el("pre", { className: "g24-solution" });
    const undo = el("button", { type: "button", className: "g24-tool" }, el("img", { src: ctx.asset("activities/chess/resource/undo.svg"), alt: "" }));
    undo.setAttribute("aria-label", "undo");
    const hint = el("button", { type: "button", className: "g24-tool" }, el("img", { src: ctx.asset("core/resource/bar_hint.svg"), alt: "" }));
    hint.setAttribute("aria-label", ctx.t("hint"));
    const score = createScore();
    root.append(
      instruction,
      cardsBox,
      opsBox,
      el("div", { className: "g24-panel" }, steps, solution),
      el("div", { className: "g24-bottom" }, undo, hint, score.element),
    );

    let problems: Problem[] = [];
    let level: Guess24Level;
    let sub = 0;
    let values: number[] = [];
    let hidden: boolean[] = [];
    let current = -1;
    let operator: Op | null = null;
    let stack: Step[] = [];
    let hintSteps: string[] = [];
    let hintCount = 0;
    let blocked = false;
    let cancelError = () => {};

    const ready = (async () => {
      problems = await (await fetch(ctx.asset("activities/guess24/resource/guess24.json"))).json();
    })();

    let list: Problem[] = [];

    function setLevel(i: number) {
      level = levels[i];
      list = shuffle(problems.filter((p) => level.complexities.includes(p.complexity))).slice(0, level.count);
      sub = 0;
      opsBox.replaceChildren(
        ...OPERATORS.slice(0, level.operatorsCount).map((o) => {
          const b = el("button", { type: "button", className: "g24-op", textContent: o === "-" ? "−" : o });
          b.dataset.op = o;
          b.addEventListener("click", () => pickOperator(o));
          return b;
        }),
      );
      start();
    }

    function start() {
      cancelError();
      const p = list[sub];
      values = shuffle(p.puzzle.split(" ").map(Number));
      hidden = [false, false, false, false];
      current = -1;
      operator = null;
      stack = [];
      hintSteps = solutionSteps(pickSolution(p, level.complexities));
      hintCount = 0;
      blocked = false;
      score.set(sub, list.length);
      render();
    }

    function render() {
      cardsBox.replaceChildren(
        ...values.map((v, i) => {
          const b = el("button", { type: "button", className: "g24-card", textContent: String(v) });
          b.classList.toggle("selected", i === current);
          b.style.visibility = hidden[i] ? "hidden" : "visible";
          b.disabled = blocked;
          b.addEventListener("click", () => pickCard(i));
          return b;
        }),
      );
      for (const b of opsBox.children) {
        (b as HTMLButtonElement).classList.toggle("selected", (b as HTMLElement).dataset.op === operator);
        (b as HTMLButtonElement).disabled = blocked || current < 0;
      }
      steps.textContent = stack.map((s) => s.text).join("\n");
      solution.textContent = hintSteps.slice(0, hintCount).join("\n");
      undo.hidden = !stack.length || hintCount > 0;
      undo.disabled = blocked;
    }

    function pickCard(i: number) {
      if (blocked || hidden[i]) return;
      if (current < 0 || current === i || !operator) {
        current = i;
        ctx.sounds.playFile("core/resource/sounds/scroll.wav");
        return render();
      }
      const a = values[current];
      const b = values[i];
      const r = apply(a, operator, b);
      if (r === null) {
        // Negative or fractional: the card goes back.
        ctx.sounds.playFile("core/resource/sounds/crash.wav");
        const card = cardsBox.children[i] as HTMLElement;
        card.classList.add("refused");
        operator = null;
        window.setTimeout(render, 500);
        return;
      }
      stack.push({ from: current, to: i, valFrom: a, valTo: b, text: `${a} ${operator === "-" ? "−" : operator} ${b} = ${r}` });
      hidden[current] = true;
      values[i] = r;
      current = i;
      operator = null;
      if (stack.length < 3) {
        ctx.sounds.playFile("core/resource/sounds/bleep.wav");
        return render();
      }
      blocked = true;
      render();
      if (r === 24) {
        sub++;
        score.set(sub, list.length);
        ctx.sounds.playFile("core/resource/sounds/completetask.wav");
        score.win(() => {
          if (sub >= list.length) ctx.bonus.good(() => ctx.nextLevel(), "sun");
          else start();
        });
      } else {
        ctx.sounds.playFile("core/resource/sounds/crash.wav");
        cancelError = flashError(cardsBox, () => {
          blocked = false;
          hint.hidden = false;
          render();
        });
      }
    }

    function pickOperator(o: Op) {
      if (blocked || current < 0) return;
      operator = operator === o ? null : o;
      render();
    }

    function pop() {
      const s = stack.pop();
      if (!s) return;
      values[s.to] = s.valTo;
      values[s.from] = s.valFrom;
      hidden[s.from] = false;
      current = s.from;
      operator = null;
      blocked = false;
    }

    undo.addEventListener("click", () => {
      if (!stack.length) return;
      ctx.sounds.playFile("core/resource/sounds/smudge.wav");
      pop();
      hint.hidden = true;
      render();
    });

    // Hint: undo everything, then show one more step of a solution.
    hint.hidden = true;
    hint.addEventListener("click", () => {
      while (stack.length) pop();
      hintCount = Math.min(3, hintCount + 1);
      blocked = false;
      render();
    });

    return {
      ready,
      get levelCount() {
        return levels.length;
      },
      setLevel,
      onKey(e) {
        const ops: Record<string, Op> = { "+": "+", "-": "-", "*": "×", x: "×", "/": "÷" };
        if (ops[e.key] && OPERATORS.indexOf(ops[e.key]) < level.operatorsCount) {
          pickOperator(ops[e.key]);
          return true;
        }
        if (/^[1-4]$/.test(e.key)) {
          pickCard(Number(e.key) - 1);
          return true;
        }
        if (e.key === "Backspace" || e.key === "Delete") {
          undo.click();
          return true;
        }
        return false;
      },
      destroy() {
        cancelError();
      },
    };
  },
};
