// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/learn_decimals/Learn_decimals.qml,
// SingleBar.qml and MultipleBars.qml.
//
// Upstream drags an arrow along the bar to choose how many squares to take,
// then drags them to the answer area. Here a tap on a square chooses the
// squares, and they go to the answer area by dragging them or by tapping the
// area; a tap on an answer bar gives it back. Subtractions cross out squares.

import "./learn_decimals.css";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import { getLocale } from "../../core/i18n";
import { createNumPad } from "../../core/numpad";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { bars, QuestionMaker, SQUARES, subLevelOrder, toSquares, typedMatches, type DecimalsLevel, type DecimalsMode, type Question, type SubLevel } from "./engine";

const RES = "activities/learn_decimals/resource/";

export const learnDecimalsEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const mode = ctx.info.options.mode as DecimalsMode;
    const levels = levelFiles.flatMap((f) => f.data as DecimalsLevel[]);
    const tag = () => getLocale().split("@")[0].replace("_", "-");
    const decimalSep = () => (1.5).toLocaleString(tag()).replace(/\d/g, "") || ",";
    const fmt = (n: number) => (mode === "quantity" ? String(n) : n.toLocaleString(tag(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }));

    const root = ctx.root;
    root.classList.add("learn-decimals", `ld-mode-${mode}`);
    root.style.backgroundImage = `url("${ctx.asset("activities/learn_digits/hillside.svg")}")`;

    const question = el("p", { className: "dec-question" });
    question.setAttribute("aria-live", "polite");
    const score = createScore();
    score.element.classList.add("dec-score");
    const source = el("div", { className: "dec-source" });
    const answerArea = el("button", { type: "button", className: "dec-answer" });
    const ok = el("button", { type: "button", className: "dec-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const typing = el("p", { className: "dec-typing" });
    const numpad = createNumPad((v) => (typing.textContent = ctx.t("resultText").replace("%1", v || "_")), { decimal: decimalSep() });
    numpad.element.classList.add("dec-numpad");
    root.append(
      el("div", { className: "dec-top" }, question, score.element),
      el("div", { className: "dec-work" }, source, answerArea),
      typing,
      ok,
      numpad.element,
    );

    let level = 0;
    let subs: SubLevel[] = [];
    let subIndex = 0;
    let maker: QuestionMaker;
    let q: Question;
    let selected = 1; // squares chosen on the source bar
    let dropped = 0; // squares in the answer area
    let remaining: number[] = []; // subtraction: uncrossed squares in each bar
    let typingStage = false;
    let blocked = false;
    let cancelError = () => {};

    function cell(filled: boolean, crossed = false): HTMLElement {
      const c = el("span", { className: `dec-cell${filled ? " filled" : ""}${crossed ? " crossed" : ""}` });
      if (mode === "quantity") {
        if (filled) c.append(el("img", { src: ctx.asset("activities/babyshapes/resource/food/orange.svg"), alt: "" }));
      } else {
        c.style.backgroundImage = `url("${ctx.asset(RES + (filled ? "rectFill.svg" : "rectWhite.svg"))}")`;
        if (crossed) c.append(el("img", { src: ctx.asset(RES + "cross.svg"), alt: "" }));
      }
      return c;
    }

    function bar(count: number, className = ""): HTMLElement {
      const b = el("div", { className: `dec-bar ${className}` });
      for (let i = 0; i < SQUARES; i++) b.append(cell(i < count));
      return b;
    }

    // ------------------------------------------------------------ render

    function renderSource() {
      if (mode === "subtraction") {
        source.replaceChildren(
          ...remaining.map((left, bi) => {
            const full = barSizes()[bi];
            const b = el("div", { className: "dec-bar subtract" });
            for (let i = 0; i < full; i++) {
              const c = cell(true, i >= left);
              c.addEventListener("click", () => {
                if (blocked || typingStage) return;
                remaining[bi] = i >= left ? i + 1 : i;
                renderSource();
              });
              b.append(c);
            }
            return b;
          }),
        );
        return;
      }
      const b = el("div", { className: "dec-bar pick" });
      for (let i = 0; i < SQUARES; i++) {
        const c = cell(i < selected);
        c.addEventListener("pointerdown", (e) => startDrag(e, i));
        b.append(c);
      }
      const arrow = el("img", { className: "dec-arrow", src: ctx.asset(RES + "arrow.svg"), alt: "" });
      arrow.style.left = `${(selected / SQUARES) * 100}%`;
      b.append(arrow);
      source.replaceChildren(b);
    }

    function barSizes(): number[] {
      return bars(toSquares(q.first, mode));
    }

    function renderAnswer() {
      answerArea.replaceChildren(
        ...bars(dropped).map((n, i, all) => {
          const b = bar(n, "dropped");
          b.addEventListener("click", (e) => {
            e.stopPropagation();
            if (blocked || typingStage) return;
            dropped -= all[i];
            renderAnswer();
          });
          return b;
        }),
      );
      answerArea.classList.toggle("empty", dropped === 0);
    }

    function renderQuestion() {
      const key = { decimal: "decimalQuestion", quantity: "quantityQuestion", addition: "additionQuestion", subtraction: "subtractionQuestion" }[mode];
      question.textContent = ctx.t(key).replace("%1", fmt(q.first)).replace("%2", fmt(q.second));
    }

    function showTyping(on: boolean) {
      typingStage = on;
      root.classList.toggle("typing", on);
      numpad.enabled = on;
      numpad.maxDigits = 5;
      if (on) numpad.reset();
    }

    // ------------------------------------------------------------- levels

    function setLevel(index: number) {
      cancelError();
      level = index;
      subs = subLevelOrder(levels[level]);
      subIndex = 0;
      maker = new QuestionMaker(mode);
      score.set(0, subs.length);
      newQuestion();
    }

    function newQuestion() {
      q = maker.make(subs[subIndex]);
      selected = 1;
      dropped = 0;
      remaining = mode === "subtraction" ? barSizes() : [];
      blocked = false;
      showTyping(false);
      renderQuestion();
      renderSource();
      renderAnswer();
      answerArea.hidden = mode === "subtraction";
    }

    // ----------------------------------------------------------- dragging

    function addSelection() {
      if (blocked || typingStage) return;
      dropped += selected;
      renderAnswer();
    }
    answerArea.addEventListener("click", addSelection);

    function startDrag(e: PointerEvent, i: number) {
      if (blocked || typingStage) return;
      e.preventDefault();
      // A tap on a square chooses the squares up to it (the arrow upstream).
      selected = i + 1;
      renderSource();
      const pick = source.querySelector(".dec-bar.pick") as HTMLElement;
      const start = { x: e.clientX, y: e.clientY };
      let ghost: HTMLElement | null = null;
      const move = (ev: PointerEvent) => {
        if (!ghost && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 10) return;
        if (!ghost) {
          ghost = bar(selected, "ghost");
          ghost.style.width = `${pick.offsetWidth}px`;
          root.append(ghost);
          root.setPointerCapture?.(e.pointerId);
        }
        const r = root.getBoundingClientRect();
        ghost.style.left = `${ev.clientX - r.left - 20}px`;
        ghost.style.top = `${ev.clientY - r.top - ghost.offsetHeight / 2}px`;
        answerArea.classList.toggle("hover", inside(answerArea, ev));
      };
      const up = (ev: PointerEvent) => {
        root.removeEventListener("pointermove", move);
        root.removeEventListener("pointerup", up);
        root.removeEventListener("pointercancel", up);
        answerArea.classList.remove("hover");
        if (ghost) {
          ghost.remove();
          if (inside(answerArea, ev)) addSelection();
        }
      };
      root.addEventListener("pointermove", move);
      root.addEventListener("pointerup", up);
      root.addEventListener("pointercancel", up);
    }

    function inside(node: HTMLElement, e: PointerEvent) {
      const r = node.getBoundingClientRect();
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    }

    // ------------------------------------------------------------- check

    function shown(): number {
      const squares = mode === "subtraction" ? remaining.reduce((a, b) => a + b, 0) : dropped;
      return mode === "quantity" ? squares : squares / SQUARES;
    }

    function check() {
      if (blocked) return;
      if (typingStage) {
        if (!numpad.answer) return;
        if (typedMatches(numpad.answer, q.answer)) success();
        else fail();
        return;
      }
      if (Math.abs(shown() - q.answer) < 1e-9) {
        if (mode === "addition" || mode === "subtraction") {
          ctx.sounds.play("good");
          showTyping(true);
        } else success();
      } else fail();
    }

    function success() {
      blocked = true;
      ctx.sounds.play("good");
      subIndex++;
      score.set(subIndex, subs.length);
      const my = q;
      score.win(() => {
        if (my !== q) return;
        if (subIndex >= subs.length) ctx.bonus.good(() => ctx.nextLevel(), "flower");
        else newQuestion();
      });
    }

    function fail() {
      blocked = true;
      ctx.sounds.play("bad");
      cancelError = flashError(typingStage ? typing : mode === "subtraction" ? source : answerArea, () => (blocked = false));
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
        if (typingStage && !blocked) return numpad.key(e);
        if (!typingStage && mode !== "subtraction") {
          // Arrows move the selection like the arrow upstream; Space drops it.
          if (e.key === "ArrowRight" || e.key === "ArrowUp") selected = Math.min(SQUARES, selected + 1);
          else if (e.key === "ArrowLeft" || e.key === "ArrowDown") selected = Math.max(1, selected - 1);
          else if (e.key === " ") addSelection();
          else return false;
          renderSource();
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
