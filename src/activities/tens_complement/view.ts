// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream Tens_complement_find.qml, Tens_complement_use.qml and
// Tens_complement_swap.qml (tens_complement_find, _use, _swap, _calculate).

import "./tens_complement.css";
import { el } from "../../core/core";
import { createNumPad, type NumPad } from "../../core/numpad";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import {
  complete,
  findQuestion,
  findSubLevels,
  rowCorrect,
  swap,
  swapQuestion,
  useQuestion,
  useSubLevels,
  type FindLevel,
  type Question,
  type SwapLevel,
  type TensMode,
  type UseLevel,
} from "./engine";

export const tensComplementEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const mode = (ctx.info.options.mode as TensMode) ?? "find";
    const levels = levelFiles.flatMap((f) => f.data as unknown[]);
    const swapping = mode === "swap" || mode === "calculate";
    const root = ctx.root;
    root.classList.add("tens", mode);
    root.style.backgroundImage = `url("${ctx.asset("activities/chess/resource/background-wood.svg")}")`;

    const pool = el("div", { className: "tc-pool" });
    pool.hidden = swapping;
    const rowsEl = el("div", { className: "tc-rows" });
    const ok = el("button", { type: "button", className: "tc-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const score = createScore();
    score.element.classList.add("tc-score");
    root.append(el("div", { className: "tc-main" }, pool, rowsEl), ok, score.element);

    let q: Question;
    let level = 0;
    let sub = 0;
    let subCount = 1;
    let used: boolean[] = [];
    /** Pool card of each filled slot ("row-col" → card index). */
    let placed = new Map<string, number>();
    let selectedCard = -1;
    let selectedNum: [number, number] | null = null;
    let inputRow = -1;
    let marks: (boolean | null)[] = [];
    let blocked = false;
    let numpad: NumPad | null = null;

    if (mode === "calculate") {
      numpad = createNumPad((v) => {
        if (inputRow < 0) return;
        q.rows[inputRow][q.rows[inputRow].length - 1].value = v;
        marks[inputRow] = null;
        render();
      });
      numpad.maxDigits = 3;
      root.append(numpad.element);
    }

    function setLevel(i: number) {
      level = i;
      sub = 0;
      const l = levels[i];
      subCount = mode === "find" ? findSubLevels(l as FindLevel) : mode === "use" ? useSubLevels(l as UseLevel) : 1;
      score.element.hidden = swapping;
      score.set(0, subCount);
      question();
    }

    function question() {
      const l = levels[level];
      q = mode === "find" ? findQuestion(l as FindLevel, sub) : mode === "use" ? useQuestion(l as UseLevel, sub) : swapQuestion(l as SwapLevel, mode);
      used = q.cards.map(() => false);
      placed = new Map();
      selectedCard = -1;
      selectedNum = null;
      inputRow = mode === "calculate" ? 0 : -1;
      marks = q.rows.map(() => null);
      blocked = false;
      numpad?.reset();
      render();
    }

    function render() {
      pool.replaceChildren(
        ...q.cards.map((c, k) => {
          const b = el("button", { type: "button", className: "tc-card", textContent: String(c) });
          b.classList.toggle("selected", k === selectedCard);
          b.style.visibility = used[k] ? "hidden" : "";
          b.addEventListener("click", () => {
            if (blocked) return;
            selectedCard = selectedCard === k ? -1 : k;
            render();
          });
          return b;
        }),
      );
      rowsEl.replaceChildren(
        ...q.rows.map((row, i) => {
          const line = el("div", { className: "tc-line" });
          row.forEach((t, j) => line.append(token(t, i, j)));
          const mark = el("span", { className: "tc-mark", textContent: marks[i] === null ? "" : marks[i] ? "✔" : "✘" });
          mark.classList.toggle("good", marks[i] === true);
          line.append(mark);
          const given = q.given[i] ? el("div", { className: "tc-line given" }, ...q.given[i].map((t) => el("span", { className: `tc-token ${t.kind}`, textContent: t.value }))) : null;
          return el("div", { className: "tc-equation" }, ...(given ? [given] : []), line);
        }),
      );
      ok.hidden = !complete(q) || blocked;
    }

    function token(t: Question["rows"][number][number], i: number, j: number): HTMLElement {
      if (t.kind === "sym") return el("span", { className: "tc-token sym", textContent: t.value });
      if (t.kind === "slot") {
        const b = el("button", { type: "button", className: "tc-token slot", textContent: t.value || "?" });
        b.classList.toggle("filled", t.value !== "");
        b.addEventListener("click", () => clickSlot(i, j));
        return b;
      }
      if (t.kind === "input") {
        const b = el("button", { type: "button", className: "tc-token slot input", textContent: t.value || "?" });
        b.classList.toggle("selected", i === inputRow);
        b.classList.toggle("filled", t.value !== "");
        b.addEventListener("click", () => {
          if (blocked) return;
          inputRow = i;
          numpad?.reset();
          render();
        });
        return b;
      }
      if (!swapping || j === q.rows[i].length - 1) return el("span", { className: "tc-token num", textContent: t.value });
      const b = el("button", { type: "button", className: "tc-token num swappable", textContent: t.value });
      b.classList.toggle("selected", selectedNum?.[0] === i && selectedNum?.[1] === j);
      b.addEventListener("click", () => clickNum(i, j));
      return b;
    }

    function clickSlot(i: number, j: number) {
      if (blocked) return;
      const key = `${i}-${j}`;
      const t = q.rows[i][j];
      // A filled slot gives its card back.
      if (placed.has(key)) {
        used[placed.get(key)!] = false;
        placed.delete(key);
        t.value = "";
      }
      if (selectedCard >= 0) {
        t.value = String(q.cards[selectedCard]);
        used[selectedCard] = true;
        placed.set(key, selectedCard);
        selectedCard = -1;
        ctx.sounds.playFile("core/resource/sounds/audioclick.wav");
      }
      marks[i] = null;
      render();
    }

    function clickNum(i: number, j: number) {
      if (blocked) return;
      if (!selectedNum || selectedNum[0] !== i) selectedNum = [i, j];
      else if (selectedNum[1] === j) selectedNum = null;
      else {
        swap(q.rows[i], selectedNum[1], j);
        selectedNum = null;
        marks[i] = null;
        ctx.sounds.playFile("core/resource/sounds/scroll.wav");
      }
      render();
    }

    function check() {
      if (blocked || !complete(q)) return;
      marks = q.rows.map((r) => rowCorrect(mode, r));
      const good = marks.every(Boolean);
      if (!good) {
        ctx.sounds.play("bad");
        render();
        return;
      }
      blocked = true;
      ctx.sounds.play("good");
      render();
      if (swapping) {
        ctx.bonus.good(() => ctx.nextLevel(), "flower");
        return;
      }
      sub++;
      score.set(sub, subCount);
      score.win(() => {
        if (sub >= subCount) ctx.bonus.good(() => ctx.nextLevel(), "flower");
        else question();
      });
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
        if (numpad && !blocked && numpad.key(e)) return true;
        // Typing a number picks a card with it.
        if (!swapping && /^[0-9]$/.test(e.key)) {
          const k = q.cards.findIndex((c, idx) => !used[idx] && String(c) === e.key);
          if (k >= 0) {
            selectedCard = k;
            render();
          }
          return true;
        }
        return false;
      },
      destroy() {},
    };
  },
};
