// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/guesscount/Guesscount.qml, OperationRow.qml
// and the tile rows (built-in mode). Tap a number or an operator to put it
// in the next free box (drag works too); tap a filled box to take it back.

import "./guesscount.css";
import { el, shuffle } from "../../core/core";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { buildLevels, calculate, solvable, type GuessLevel, type Op, type Question } from "./engine";

const SYMBOL: Record<Op, string> = { "+": "+", "-": "−", "*": "×", "/": "÷" };

export const guesscountEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = buildLevels(levelFiles.flatMap((f) => f.data as never[]));
    const root = ctx.root;
    root.classList.add("guesscount");
    root.style.backgroundImage = `url("${ctx.asset("activities/guesscount/resource/backgroundW01.svg")}")`;

    const title = el("p", { className: "gc-title" });
    const operatorTiles = el("div", { className: "gc-tiles operators" });
    const operandTiles = el("div", { className: "gc-tiles operands" });
    const rowsBox = el("div", { className: "gc-rows" });
    const warning = el("p", { className: "gc-warning" });
    warning.setAttribute("aria-live", "polite");
    const score = createScore();
    root.append(
      title,
      el("div", { className: "gc-palette" }, el("span", { className: "gc-label", textContent: ctx.t("gcOperators") }), operatorTiles),
      el("div", { className: "gc-palette" }, el("span", { className: "gc-label", textContent: ctx.t("gcNumbers") }), operandTiles),
      rowsBox,
      warning,
      score.element,
    );

    let level: GuessLevel;
    let questions: Question[] = [];
    let sub = 0;
    let operands: number[] = [];
    let target = 0;
    // Per row: left operand index (row 0 only), operator, right operand index.
    let left: number | null = null;
    let ops: (Op | null)[] = [];
    let rights: (number | null)[] = [];
    let results: (number | null)[] = [];
    let solved = false;

    function setLevel(i: number) {
      level = levels[i];
      // Upstream data has a few questions that cannot be solved: skip them.
      const ok = level.questions.filter((q) => solvable(q, level.operators, level.operators.length));
      questions = shuffle([...ok]).slice(0, level.count);
      sub = 0;
      operatorTiles.replaceChildren(
        ...level.operators.map((o) => {
          const b = el("button", { type: "button", className: "gc-tile op", textContent: SYMBOL[o] });
          b.addEventListener("click", () => putOperator(o));
          dragSource(b, { op: o });
          return b;
        }),
      );
      start();
    }

    function start() {
      const [nums, result] = questions[sub];
      operands = shuffle([...nums]);
      target = result;
      const n = level.operators.length;
      left = null;
      ops = Array(n).fill(null);
      rights = Array(n).fill(null);
      results = Array(n).fill(null);
      solved = false;
      warning.textContent = "";
      title.textContent = ctx.t("gcTitle").replace("%1", String(target));
      score.set(sub, questions.length);
      render();
    }

    const used = () => new Set([left, ...rights].filter((x): x is number => x !== null));

    function compute() {
      warning.textContent = "";
      for (let r = 0; r < ops.length; r++) {
        results[r] = null;
        const a = r === 0 ? (left === null ? null : operands[left]) : results[r - 1];
        const o = ops[r];
        const b = rights[r] === null ? null : operands[rights[r]!];
        if (a === null || o === null || b === null) continue;
        const c = calculate(a, o, b);
        if ("value" in c) results[r] = c.value;
        else warning.textContent = ctx.t(c.error === "negative" ? "gcNotPositive" : "gcNotInteger");
      }
      const last = results[results.length - 1];
      if (!solved && last === target) {
        solved = true;
        sub++;
        score.set(sub, questions.length);
        ctx.sounds.playFile("core/resource/sounds/completetask.wav");
        score.win(() => {
          if (sub >= questions.length) ctx.bonus.good(() => ctx.nextLevel(), "smiley");
          else start();
        });
      }
    }

    function render() {
      const u = used();
      operandTiles.replaceChildren(
        ...operands.map((v, i) => {
          const b = el("button", { type: "button", className: "gc-tile num", textContent: String(v) });
          b.disabled = solved || u.has(i);
          b.addEventListener("click", () => putOperand(i));
          dragSource(b, { operand: i });
          return b;
        }),
      );
      rowsBox.replaceChildren(
        ...ops.map((o, r) => {
          const box = (text: string, filled: boolean, onClear: () => void, kind: string, extra = "") => {
            const b = el("button", { type: "button", className: `gc-box ${kind} ${extra}`, textContent: text });
            b.classList.toggle("filled", filled);
            b.disabled = solved || !filled;
            b.dataset.row = String(r);
            b.dataset.kind = kind;
            b.addEventListener("click", () => {
              onClear();
              compute();
              render();
            });
            return b;
          };
          const first =
            r === 0
              ? box(left === null ? "" : String(operands[left]), left !== null, () => (left = null), "left")
              : el("span", { className: "gc-box prev", textContent: results[r - 1] === null ? "" : String(results[r - 1]) });
          return el(
            "div",
            { className: "gc-row" },
            first,
            box(o ? SYMBOL[o] : "", o !== null, () => (ops[r] = null), "op"),
            box(rights[r] === null ? "" : String(operands[rights[r]!]), rights[r] !== null, () => (rights[r] = null), "right"),
            el("span", { className: "gc-eq", textContent: "=" }),
            el("span", { className: "gc-box result", textContent: results[r] === null ? "" : String(results[r]) }),
          );
        }),
      );
    }

    function putOperand(i: number, row?: number, kind?: string) {
      if (solved || used().has(i)) return;
      if (kind === "left" || (kind === undefined && left === null)) left = i;
      else if (row !== undefined && kind === "right") rights[row] = i;
      else {
        const r = rights.indexOf(null);
        if (r < 0) return;
        rights[r] = i;
      }
      ctx.sounds.playFile("core/resource/sounds/scroll.wav");
      compute();
      render();
    }

    function putOperator(o: Op, row?: number) {
      if (solved) return;
      const r = row ?? ops.indexOf(null);
      if (r < 0) return;
      ops[r] = o;
      ctx.sounds.playFile("core/resource/sounds/scroll.wav");
      compute();
      render();
    }

    /** Drag a tile onto a box (the tap is handled by click). */
    function dragSource(t: HTMLElement, what: { op?: Op; operand?: number }) {
      t.addEventListener("pointerdown", (e) => {
        if (solved) return;
        const x0 = e.clientX;
        const y0 = e.clientY;
        let ghost: HTMLElement | null = null;
        const move = (m: PointerEvent) => {
          if (!ghost && Math.hypot(m.clientX - x0, m.clientY - y0) > 6) {
            ghost = t.cloneNode(true) as HTMLElement;
            ghost.classList.add("gc-ghost");
            document.body.append(ghost);
          }
          if (ghost) {
            ghost.style.left = `${m.clientX}px`;
            ghost.style.top = `${m.clientY}px`;
          }
        };
        const up = (u: PointerEvent) => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
          if (!ghost) return;
          ghost.remove();
          t.addEventListener("click", (c) => c.stopImmediatePropagation(), { capture: true, once: true });
          const box = document.elementFromPoint(u.clientX, u.clientY)?.closest(".gc-box") as HTMLElement | null;
          if (!box || !rowsBox.contains(box)) return;
          const row = Number(box.dataset.row);
          const kind = box.dataset.kind;
          if (what.op && kind === "op") putOperator(what.op, row);
          if (what.operand !== undefined && (kind === "left" || kind === "right")) putOperand(what.operand, row, kind);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
      });
    }

    return {
      levelCount: levels.length,
      setLevel,
      onKey(e) {
        const op = ({ "+": "+", "-": "-", "*": "*", "x": "*", "/": "/" } as Record<string, Op>)[e.key];
        if (op && level.operators.includes(op)) {
          putOperator(op);
          return true;
        }
        if (/^[0-9]$/.test(e.key)) {
          const i = operands.findIndex((v, k) => String(v).startsWith(e.key) && !used().has(k));
          if (i >= 0) putOperand(i);
          return true;
        }
        if (e.key === "Backspace") {
          for (let r = ops.length - 1; r >= 0; r--) {
            if (rights[r] !== null) {
              rights[r] = null;
              break;
            }
            if (ops[r] !== null) {
              ops[r] = null;
              break;
            }
            if (r === 0 && left !== null) left = null;
          }
          compute();
          render();
          return true;
        }
        return false;
      },
      destroy() {},
    };
  },
};
