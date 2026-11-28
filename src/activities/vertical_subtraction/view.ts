// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/vertical_subtraction/VerticalSubtraction.qml.
// Digits are written with a small pad (or the keyboard); borrowed tens and
// carries are set with the small marks next to each digit.

import "./vertical.css";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import {
  carryChoices,
  carryVisible,
  checkDropped,
  checkResult,
  createBoard,
  tensChoices,
  tensVisible,
  type Board,
  type Digit,
  type Method,
  type Operation,
  type VerticalLevel,
} from "./engine";

export const verticalEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const operation = (ctx.info.options.operation as Operation) ?? "subtraction";
    const method = (ctx.info.options.method as Method) ?? "regrouping";
    const levels = levelFiles.flatMap((f) => f.data as VerticalLevel[]);

    const root = ctx.root;
    root.classList.add("vertical");
    root.style.backgroundImage = `url("${ctx.asset("activities/vertical_subtraction/background-wood.svg")}")`;
    const caption = el("p", { className: "vs-caption" });
    caption.setAttribute("aria-live", "polite");
    const grid = el("div", { className: "vs-grid" });
    const area = el("div", { className: "vs-area" }, grid);
    const ready = el("button", { type: "button", className: "vs-ready", textContent: ctx.t("vsReady") });
    const ok = el("button", { type: "button", className: "vs-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const controls = el("div", { className: "vs-controls" }, ready, ok);
    const score = createScore();
    score.element.classList.add("vs-score");
    const pad = el("div", { className: "vs-pad" });
    const negative = el("button", { type: "button", className: "vs-negative", textContent: ctx.t("vsNegative") });
    negative.hidden = true;
    root.append(caption, el("div", { className: "vs-main" }, area, controls), score.element, pad, negative);

    let level: VerticalLevel;
    let board: Board;
    let sub = 0;
    let locked = true;
    let solving = false;
    let selected: { digit: Digit; line: number } | null = null;
    let cancelError = () => {};
    const cells = new Map<Digit, HTMLButtonElement>();

    // Cell size: the whole operation fits the area.
    const resize = new ResizeObserver(() => fit());
    resize.observe(area);
    function fit() {
      if (!board) return;
      const cols = board.digitCount + 1;
      // Cells are 1.15 × 1 cell, plus the board's padding and rule.
      const rows = board.lines.length + 1 + 0.5;
      const size = Math.min(area.clientWidth / (cols * 1.15 + 0.6), area.clientHeight / rows, 130);
      grid.style.setProperty("--cell", `${Math.max(size, 24)}px`);
    }

    function setCaption() {
      if (board.doItYourself && !solving)
        caption.textContent = ctx.t(operation === "addition" ? "vsOwnAddition" : "vsOwnSubtraction");
      else if (solving || board.alreadyLaid) caption.textContent = ctx.t("vsSolve").replace("%1", board.operationString);
      else caption.textContent = `${ctx.t("vsWrite")} ${board.operationString}`;
    }

    function newOperation() {
      cancelError();
      closePad();
      board = createBoard(level, operation, method);
      solving = board.alreadyLaid;
      locked = false;
      negative.hidden = true;
      render();
      setCaption();
      fit();
      // Start where the child writes: the units of the first line or of the result.
      select(solving ? board.resultLine.digits[0] : board.lines[0].digits[0], solving ? -1 : 0);
    }

    function render() {
      cells.clear();
      const rows: HTMLElement[] = [];
      board.lines.forEach((line, i) => rows.push(row(line.digits, i === 0 ? "" : line.operator, i)));
      rows.push(el("div", { className: "vs-rule" }));
      rows.push(row(board.resultLine.digits, "", -1));
      grid.replaceChildren(...rows);
      ready.hidden = solving;
      ok.hidden = !solving;
      grid.classList.toggle("solving", solving);
    }

    function row(digits: Digit[], operator: string, line: number): HTMLElement {
      const r = el("div", { className: "vs-row" }, el("span", { className: "vs-op", textContent: operator }));
      for (const d of [...digits].reverse()) r.append(cell(d, line));
      if (line === -1) r.classList.add("vs-result");
      return r;
    }

    function cell(d: Digit, line: number): HTMLElement {
      const writable = line === -1 ? solving : d.droppable && !d.restricted;
      const main = el("button", { type: "button", className: "vs-digit", textContent: d.value > -1 ? String(d.value) : "" });
      main.disabled = !writable;
      main.classList.toggle("restricted", d.restricted && line !== -1);
      if (writable) {
        cells.set(d, main);
        main.addEventListener("click", () => {
          select(d, line);
          openPad(main, ["7", "8", "9", "4", "5", "6", "1", "2", "3", "", "0", " "], (v) => setDigit(d, v), 3);
        });
      }
      const wrap = el("div", { className: "vs-cell" }, main);
      if (solving && (tensVisible(board, d) || carryVisible(board, d))) wrap.classList.add("marked");
      if (solving && tensVisible(board, d)) {
        const b = mark("vs-tens", d.tens ? String(d.tens) : "", d.tens !== 0);
        b.addEventListener("click", () =>
          openPad(b, tensChoices().map((n) => (n ? String(n) : "")), (v) => {
            d.tens = Number(v || 0);
            refresh();
          }),
        );
        wrap.append(b);
      }
      if (solving && carryVisible(board, d)) {
        const text = d.carry ? (d.carry > 0 ? `+${d.carry}` : String(d.carry)) : "";
        const b = mark("vs-carry", text, d.carry !== 0);
        b.addEventListener("click", () =>
          openPad(b, carryChoices(board, d).map((n) => (n > 0 ? `+${n}` : n ? String(n) : "")), (v) => {
            d.carry = Number(v || 0);
            refresh();
          }),
        );
        wrap.append(b);
      }
      return wrap;
    }

    function mark(cls: string, text: string, set: boolean) {
      const b = el("button", { type: "button", className: `vs-mark ${cls}`, textContent: text });
      b.classList.toggle("set", set);
      return b;
    }

    function refresh() {
      const keep = selected;
      render();
      fit();
      if (keep) select(keep.digit, keep.line);
    }

    function select(d: Digit | undefined, line: number) {
      for (const c of cells.values()) c.classList.remove("selected");
      if (!d || !cells.has(d)) {
        selected = null;
        return;
      }
      selected = { digit: d, line };
      cells.get(d)!.classList.add("selected");
    }

    function setDigit(d: Digit, v: string) {
      if (locked) return;
      d.value = v.trim() === "" ? -1 : Number(v);
      const cellEl = cells.get(d);
      if (cellEl) cellEl.textContent = d.value > -1 ? String(d.value) : "";
    }

    /** Keyboard: writes in the selected digit, then moves one column left. */
    function typeDigit(v: string) {
      if (!selected || locked) return;
      const { digit, line } = selected;
      setDigit(digit, v);
      const digits = line === -1 ? board.resultLine.digits : board.lines[line].digits;
      const next = digits[digits.indexOf(digit) + 1];
      if (next && cells.has(next)) select(next, line);
    }

    function move(dx: number, dy: number) {
      if (!selected) return;
      const lines = [...board.lines.map((l) => l.digits), board.resultLine.digits];
      let li = selected.line === -1 ? lines.length - 1 : selected.line;
      let col = lines[li].indexOf(selected.digit) - dx;
      for (let step = 0; step < lines.length; step++) {
        li = Math.min(Math.max(li + dy, 0), lines.length - 1);
        col = Math.min(Math.max(col, 0), board.digitCount - 1);
        const d = lines[li][col];
        if (cells.has(d)) return select(d, li === lines.length - 1 ? -1 : li);
        if (!dy) {
          col -= dx;
          if (col < 0 || col >= board.digitCount) return;
        }
      }
    }

    // ---- popup pads (numPad and miniPad upstream)
    let padChoice: ((v: string) => void) | null = null;
    function openPad(anchor: HTMLElement, labels: string[], choose: (v: string) => void, columns = 1) {
      if (locked) return;
      padChoice = choose;
      pad.style.setProperty("--cols", String(columns));
      pad.replaceChildren(
        ...labels.map((l) => {
          const b = el("button", { type: "button", textContent: l === " " ? "⌫" : l });
          if (l === "" && columns === 3) b.style.visibility = "hidden";
          b.addEventListener("click", () => {
            choose(l);
            closePad();
          });
          return b;
        }),
      );
      pad.classList.add("open");
      const r = anchor.getBoundingClientRect();
      const host = root.getBoundingClientRect();
      const w = pad.offsetWidth;
      const h = pad.offsetHeight;
      const x = Math.min(Math.max(r.left + r.width / 2 - w / 2 - host.left, 4), host.width - w - 4);
      const y = Math.min(Math.max(r.top + r.height / 2 - h / 2 - host.top, 4), host.height - h - 4);
      pad.style.left = `${x}px`;
      pad.style.top = `${y}px`;
      (pad.firstElementChild as HTMLElement | null)?.focus();
    }
    function closePad() {
      pad.classList.remove("open");
      padChoice = null;
    }
    root.addEventListener("pointerdown", (e) => {
      if (padChoice && !pad.contains(e.target as Node)) closePad();
    });

    function onReady() {
      if (locked || solving) return;
      closePad();
      const r = checkDropped(board);
      if (r === "ok") {
        solving = true;
        render();
        setCaption();
        fit();
        select(board.resultLine.digits[0], -1);
        return;
      }
      ctx.sounds.play("bad");
      locked = true;
      if (r === "negative") {
        negative.hidden = false;
        negative.focus();
      } else cancelError = flashError(grid, () => (locked = false));
    }

    function onOk() {
      if (locked || !solving) return;
      closePad();
      locked = true;
      if (checkResult(board)) {
        sub++;
        score.set(sub, level.nbSubLevel);
        ctx.sounds.play("good");
        score.win(() => {
          if (sub >= level.nbSubLevel) ctx.bonus.good(() => ctx.nextLevel(), "flower");
          else newOperation();
        });
      } else {
        ctx.sounds.play("bad");
        cancelError = flashError(grid, () => (locked = false));
      }
    }

    ready.addEventListener("click", onReady);
    ok.addEventListener("click", onOk);
    negative.addEventListener("click", () => {
      negative.hidden = true;
      locked = false;
    });

    return {
      get levelCount() {
        return levels.length;
      },
      setLevel(index: number) {
        level = levels[index];
        sub = 0;
        score.set(0, level.nbSubLevel);
        newOperation();
      },
      onKey(e) {
        if (!negative.hidden && (e.key === "Enter" || e.key === "Escape")) {
          negative.click();
          return true;
        }
        if (e.key === "Escape" && padChoice) {
          closePad();
          return true;
        }
        if (e.key === "Enter") {
          if (padChoice) return false; // let the focused pad key act
          if (solving) onOk();
          else onReady();
          return true;
        }
        if (/^[0-9]$/.test(e.key)) {
          closePad();
          typeDigit(e.key);
          return true;
        }
        if (e.key === "Backspace" || e.key === "Delete") {
          if (selected) setDigit(selected.digit, " ");
          return true;
        }
        const arrows: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        if (arrows[e.key] && !padChoice) {
          move(...arrows[e.key]);
          return true;
        }
        return false;
      },
      destroy() {
        cancelError();
        resize.disconnect();
      },
    };
  },
};
