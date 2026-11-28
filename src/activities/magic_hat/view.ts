// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/magic-hat-minus/MagicHat.qml, Hat.qml,
// StarsBar.qml and Star.qml: click the hat, watch the stars go under it
// (and some come out again, or join them), then light as many stars as there
// are under the hat.

import "./magichat.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { makeQuestion, verify, type HatLevel, type HatMode, type HatQuestion } from "./engine";

const FLY_MS = 900;

export const magicHatEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const mode = (ctx.info.options.mode as HatMode) ?? "minus";
    const levels = levelFiles.flatMap((f) => f.data as HatLevel[]);
    const res = (f: string) => ctx.asset(`activities/magic-hat-minus/resource/${f}`);
    const root = ctx.root;
    root.classList.add("magichat");
    root.style.backgroundImage = `url("${res("background.svg")}")`;

    const hatImg = el("img", { src: res("hat.svg"), alt: "" });
    const hat = el("button", { type: "button", className: "mh-hat" }, hatImg);
    const instruction = el("p", { className: "mh-instruction", textContent: ctx.t("mhStart") });
    const groups = [0, 1, 2].map((g) => el("div", { className: `mh-group g${g}` }));
    const sign = el("img", { className: "mh-sign", src: res(mode === "minus" ? "minus.svg" : "plus.svg"), alt: mode === "minus" ? "−" : "+" });
    const ops = el("div", { className: "mh-ops" }, groups[0], sign, groups[1], el("div", { className: "mh-line" }), groups[2]);
    const ok = el("button", { type: "button", className: "mh-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    root.append(el("div", { className: "mh-main" }, el("div", { className: "mh-left" }, hat), ops), instruction, ok);

    let q: HatQuestion;
    let level = 0;
    let state: "start" | "moving" | "guess" | "done" = "start";
    let lit = [0, 0, 0];
    let bars: HTMLElement[][][] = [];
    let timers: number[] = [];

    function setLevel(index: number) {
      level = index;
      question();
    }

    function question() {
      timers.forEach(clearTimeout);
      timers = [];
      root.querySelectorAll(".mh-flying").forEach((e) => e.remove());
      q = makeQuestion(levels[level], mode);
      state = "start";
      lit = [0, 0, 0];
      instruction.hidden = level > 0;
      hat.classList.remove("open");
      // Group 1 shows the stars to add from the start (plus), or none yet (minus).
      bars = [0, 1, 2].map((g) =>
        [0, 1, 2].map((row) => {
          const n = g === 0 ? q.stars[row] : g === 1 && mode === "plus" ? q.change[row] : 0;
          return renderRow(g, row, n);
        }),
      );
      update();
    }

    function color(row: number) {
      return q.useDifferentStars ? String(row + 1) : "1";
    }

    function renderRow(g: number, row: number, on: number): HTMLElement[] {
      const visible = g === 2 ? q.answerRows[row] : q.stars[row] > 0;
      const cells: HTMLElement[] = [];
      const rowEl = el("div", { className: "mh-row" });
      rowEl.hidden = !visible;
      if (q.coefficients) {
        const coef = g === 2 ? q.answerCoefficients[row] : q.questionCoefficients[row];
        rowEl.append(el("span", { className: "mh-coef", textContent: ctx.t("mhCoef").replace("%1", String(coef)) }));
      }
      for (let i = 0; i < 10; i++) {
        const img = el("img", { src: res(`star-${color(row)}${i < on ? "" : "-off"}.svg`), alt: "" });
        const cell = g === 2 ? el("button", { type: "button", className: "mh-star" }, img) : el("span", { className: "mh-star" }, img);
        if (g === 2) {
          cell.setAttribute("aria-pressed", "false");
          cell.addEventListener("click", () => toggle(row, i));
        }
        cell.dataset.on = i < on ? "1" : "";
        cells.push(cell);
        rowEl.append(cell);
      }
      groups[g].children[row]?.remove();
      groups[g].insertBefore(rowEl, groups[g].children[row] ?? null);
      return cells;
    }

    function setStar(cell: HTMLElement, row: number, on: boolean) {
      cell.dataset.on = on ? "1" : "";
      (cell.firstElementChild as HTMLImageElement).src = res(`star-${color(row)}${on ? "" : "-off"}.svg`);
      cell.setAttribute("aria-pressed", String(on));
    }

    function toggle(row: number, i: number) {
      if (state !== "guess") return;
      const cell = bars[2][row][i];
      const on = !cell.dataset.on;
      setStar(cell, row, on);
      lit[row] += on ? 1 : -1;
    }

    function update() {
      root.classList.toggle("guess", state === "guess");
      ok.disabled = state !== "guess";
      hat.disabled = state !== "start";
    }

    /** A star image flying from one element to another. */
    function fly(from: HTMLElement, to: HTMLElement, row: number, delay: number, then?: () => void) {
      timers.push(
        window.setTimeout(() => {
          const a = from.getBoundingClientRect();
          const b = to.getBoundingClientRect();
          const host = root.getBoundingClientRect();
          const s = el("img", { className: "mh-flying", src: res(`star-${color(row)}.svg`), alt: "" });
          Object.assign(s.style, { left: `${a.left - host.left}px`, top: `${a.top - host.top}px`, width: `${a.width}px`, height: `${a.height}px` });
          root.append(s);
          const dx = b.left + b.width / 2 - (a.left + a.width / 2);
          const dy = b.top + b.height / 2 - (a.top + a.height / 2);
          const anim = s.animate([{ translate: "0 0", rotate: "0deg" }, { translate: `${dx}px ${dy}px`, rotate: "360deg" }], { duration: FLY_MS, easing: "ease-out", fill: "forwards" });
          anim.onfinish = () => {
            s.remove();
            then?.();
          };
        }, delay),
      );
    }

    function after(ms: number, f: () => void) {
      timers.push(window.setTimeout(f, ms));
    }

    function start() {
      if (state !== "start") return;
      state = "moving";
      instruction.hidden = true;
      hat.classList.add("open");
      update();
      // 1. The stars of the first group go under the hat.
      for (let row = 0; row < 3; row++) for (let i = 0; i < q.stars[row]; i++) fly(bars[0][row][i], hat, row, i * 40);
      after(FLY_MS + 400, () => {
        // 2. Minus: some stars come out to the second group; plus: the second group joins.
        for (let row = 0; row < 3; row++)
          for (let i = 0; i < q.change[row]; i++) {
            if (mode === "minus") fly(hat, bars[1][row][i], row, i * 40, () => setStar(bars[1][row][i], row, true));
            else fly(bars[1][row][i], hat, row, i * 40);
          }
        after(FLY_MS + 400, () => {
          hat.classList.remove("open");
          state = "guess";
          update();
        });
      });
    }

    function check() {
      if (state !== "guess") return;
      state = "done";
      update();
      if (verify(q, lit)) ctx.bonus.good(() => ctx.nextLevel(), "flower");
      else
        ctx.bonus.bad(() => {
          state = "guess";
          update();
        }, "flower");
    }

    hat.addEventListener("click", start);
    ok.addEventListener("click", check);

    return {
      get levelCount() {
        return levels.length;
      },
      setLevel,
      onKey(e) {
        if (e.key === "Enter" || e.key === " ") {
          if (state === "start") start();
          else check();
          return true;
        }
        return false;
      },
      destroy() {
        timers.forEach(clearTimeout);
      },
    };
  },
};
