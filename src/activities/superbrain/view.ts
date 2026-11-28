// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/superbrain/Superbrain.qml and
// SearchItem.qml. The current guess is at the bottom; click a piece to open
// the chooser (clicking again cycles, right click goes back). Previous guesses
// stack above with black (well placed) and white (misplaced) pegs; double-click
// a previous piece to keep its colour in the next guesses.

import "./superbrain.css";
import { el } from "../../core/core";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine } from "../../core/types";
import { COLORS, LEVELS, SUBLEVELS, SYMBOLS, Status, evaluate, makeSolution } from "./engine";

interface Row {
  guess: number[];
  statuses: Status[];
  correct: number;
  misplaced: number;
}

export const superbrainEngine: Engine = {
  settings: () => [
    {
      type: "choice",
      key: "mode",
      label: "mode",
      default: 1,
      choices: [
        { value: 1, label: "sbColors" },
        { value: 2, label: "sbShapes" },
      ],
    },
  ],

  create(ctx: ActivityContext) {
    const root = ctx.root;
    root.classList.add("superbrain");
    root.style.backgroundImage = `url("${ctx.asset("activities/family/resource/background.svg")}")`;

    const legend = el("div", { className: "sb-legend" });
    const history = el("div", { className: "sb-history" });
    const current = el("div", { className: "sb-current" });
    const ok = el("button", { type: "button", className: "sb-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const chooser = el("div", { className: "sb-chooser" });
    chooser.hidden = true;
    const tooltip = el("p", { className: "sb-tooltip" });
    tooltip.hidden = true;
    const score = createScore();
    root.append(
      legend,
      el("div", { className: "sb-board" }, history, el("div", { className: "sb-current-row" }, current, ok)),
      score.element,
      chooser,
      tooltip,
    );

    let levelIndex = 0;
    let sub = 0;
    let solution: number[] = [];
    let rows: Row[] = [];
    let guess: number[] = [];
    let acked: (number | undefined)[] = [];
    let chooserFor = -1;
    let blocked = false;
    let timer = 0;
    let cursor = 0;

    const level = () => LEVELS[levelIndex];
    const piece = (c: number, extra = "") => {
      const p = el("span", { className: `sb-piece ${extra}` });
      if (Number(ctx.settings.mode ?? 1) === 2) p.append(el("img", { src: ctx.asset(`activities/graph-coloring/resource/shapes/${SYMBOLS[c]}.svg`), alt: "" }));
      else p.style.background = COLORS[c];
      return p;
    };

    function setLevel(i: number) {
      levelIndex = i;
      sub = 0;
      start();
    }

    function start() {
      clearTimeout(timer);
      solution = makeSolution(level());
      rows = [];
      acked = Array(level().numberOfPieces).fill(undefined);
      newGuess();
      blocked = false;
      score.set(sub, SUBLEVELS);
      legend.replaceChildren(...Array.from({ length: level().numberOfColors }, (_, c) => piece(c)));
      render();
    }

    function newGuess() {
      guess = acked.map((a) => a ?? 0);
    }

    function render() {
      root.style.setProperty("--pieces", String(level().numberOfPieces));
      history.replaceChildren(
        ...rows.map((r, ri) => {
          const pieces = r.guess.map((c, i) => {
            const st = level().help ? r.statuses[i] : Status.UNKNOWN;
            const cell = el("span", { className: `sb-cell s${st}` }, piece(c, acked[i] === c ? "acked" : ""));
            cell.addEventListener("dblclick", () => ack(i, c));
            if (st !== Status.UNKNOWN) cell.addEventListener("click", () => showTooltip(cell, st));
            cell.dataset.row = String(ri);
            return cell;
          });
          const pegs = el(
            "span",
            { className: "sb-pegs" },
            el("span", { className: "sb-peg-row" }, ...Array.from({ length: r.correct }, () => el("i", { className: "peg correct" }))),
            el("span", { className: "sb-peg-row" }, ...Array.from({ length: r.misplaced }, () => el("i", { className: "peg misplaced" }))),
          );
          return el("div", { className: "sb-row" }, el("span", { className: "sb-pieces" }, ...pieces), pegs);
        }),
      );
      history.scrollTop = history.scrollHeight;
      current.replaceChildren(
        ...guess.map((c, i) => {
          const b = el("button", { type: "button", className: "sb-cell sb-slot" }, piece(c, acked[i] !== undefined ? "acked" : ""));
          b.classList.toggle("cursor", i === cursor && root.classList.contains("keyboard"));
          b.disabled = blocked;
          b.addEventListener("click", () => slotClick(i, b, 1));
          b.addEventListener("contextmenu", (e) => {
            e.preventDefault();
            slotClick(i, b, -1);
          });
          return b;
        }),
      );
      ok.disabled = blocked;
    }

    function ack(i: number, c: number) {
      acked[i] = acked[i] === c ? undefined : c;
      if (acked[i] !== undefined) guess[i] = c;
      render();
    }

    function slotClick(i: number, b: HTMLElement, dir: number) {
      if (blocked) return;
      if (chooserFor === i && !chooser.hidden) {
        guess[i] = (guess[i] + dir + level().numberOfColors) % level().numberOfColors;
        render();
        openChooser(i, current.children[i] as HTMLElement);
        return;
      }
      openChooser(i, b);
    }

    function openChooser(i: number, anchor: HTMLElement) {
      chooserFor = i;
      chooser.replaceChildren(
        ...Array.from({ length: level().numberOfColors }, (_, c) => {
          const b = el("button", { type: "button", className: "sb-choice" }, piece(c));
          b.classList.toggle("selected", c === guess[i]);
          b.addEventListener("click", () => {
            guess[i] = c;
            chooser.hidden = true;
            render();
          });
          return b;
        }),
      );
      chooser.hidden = false;
      const r = anchor.getBoundingClientRect();
      const host = root.getBoundingClientRect();
      const w = chooser.offsetWidth;
      chooser.style.left = `${Math.min(Math.max(0, r.left - host.left + r.width / 2 - w / 2), host.width - w)}px`;
      chooser.style.top = `${r.top - host.top - chooser.offsetHeight - 10}px`;
      clearTimeout(timer);
      timer = window.setTimeout(() => (chooser.hidden = true), 5000);
    }

    function showTooltip(cell: HTMLElement, st: Status) {
      tooltip.textContent = ctx.t(st === Status.CORRECT ? "sbCorrect" : "sbMisplaced");
      tooltip.hidden = false;
      const r = cell.getBoundingClientRect();
      const host = root.getBoundingClientRect();
      tooltip.style.left = `${Math.max(4, Math.min(r.left - host.left, host.width - tooltip.offsetWidth - 4))}px`;
      tooltip.style.top = `${r.bottom - host.top + 6}px`;
      clearTimeout(timer);
      timer = window.setTimeout(() => (tooltip.hidden = true), 2000);
    }

    function check() {
      if (blocked) return;
      chooser.hidden = true;
      const r = evaluate(solution, guess);
      rows.push({ guess: [...guess], ...r });
      if (r.correct === guess.length) {
        blocked = true;
        sub++;
        score.set(sub, SUBLEVELS);
        ctx.sounds.playFile("core/resource/sounds/completetask.wav");
        render();
        score.win(() => {
          if (sub >= SUBLEVELS) ctx.bonus.good(() => ctx.nextLevel(), "smiley");
          else start();
        });
        return;
      }
      newGuess();
      render();
    }

    ok.addEventListener("click", check);
    root.addEventListener("click", (e) => {
      const t = e.target as HTMLElement;
      if (!chooser.contains(t) && !current.contains(t)) chooser.hidden = true;
    });

    return {
      levelCount: LEVELS.length,
      setLevel,
      onSettingsChanged: () => {
        legend.replaceChildren(...Array.from({ length: level().numberOfColors }, (_, c) => piece(c)));
        render();
      },
      onKey(e) {
        if (blocked) return false;
        const n = level().numberOfPieces;
        const keys: Record<string, () => void> = {
          ArrowLeft: () => (cursor = (cursor - 1 + n) % n),
          ArrowRight: () => (cursor = (cursor + 1) % n),
          ArrowUp: () => (guess[cursor] = (guess[cursor] + 1) % level().numberOfColors),
          ArrowDown: () => (guess[cursor] = (guess[cursor] - 1 + level().numberOfColors) % level().numberOfColors),
          Enter: check,
        };
        if (!keys[e.key]) return false;
        root.classList.add("keyboard");
        keys[e.key]();
        if (!blocked) render();
        return true;
      },
      destroy() {
        clearTimeout(timer);
      },
    };
  },
};
