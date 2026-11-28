// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/checkers/Checkers.qml (checkers against Tux,
// checkers_2players): tap a piece to see where it can go, then the target.

import "./checkers.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { cellOf, Checkers, LEVELS, squareOf } from "./engine";

const IMG: Record<string, string> = { w: "w.svg", W: "wk.svg", b: "b.svg", B: "bk.svg" };

export const checkersEngine: Engine = {
  create(ctx: ActivityContext) {
    const twoPlayers = Boolean(ctx.info.options.twoPlayers);
    const res = (f: string) => ctx.asset(`activities/checkers/resource/${f}`);
    const root = ctx.root;
    root.classList.add("checkers");
    root.style.backgroundImage = `url("${ctx.asset("activities/chess/resource/background-wood.svg")}")`;

    const board = el("div", { className: "ck-board" });
    const squares: HTMLButtonElement[] = [];
    for (let r = 0; r < 10; r++)
      for (let c = 0; c < 10; c++) {
        const s = squareOf(r, c);
        const b = el("button", { type: "button", className: `ck-square ${s ? "dark" : "light"}` });
        b.style.backgroundImage = `url("${res(s ? "checkers-black.svg" : "checkers-white.svg")}")`;
        b.disabled = !s;
        if (s) b.addEventListener("click", () => clickSquare(s));
        squares.push(b);
        board.append(b);
      }
    const message = el("p", { className: "ck-message" });
    message.setAttribute("aria-live", "polite");
    const button = (img: string, label: string) => {
      const b = el("button", { type: "button", className: "ck-button" }, el("img", { src: ctx.asset(`activities/chess/resource/${img}`), alt: "" }));
      b.setAttribute("aria-label", label);
      return b;
    };
    const undo = button("undo.svg", "↶");
    const redo = button("redo.svg", "↷");
    const turn = button("turn.svg", "⟳");
    turn.hidden = !twoPlayers;
    root.append(el("div", { className: "ck-layout" }, el("div", { className: "ck-board-wrap" }, board), el("div", { className: "ck-side" }, message, el("div", { className: "ck-controls" }, undo, redo, turn))));

    let game: Checkers;
    let level = 0;
    let from = 0;
    let busy = false;
    let flipped = false;
    let timer = 0;
    let moved: number[] = [];

    function setLevel(i: number) {
      clearTimeout(timer);
      level = i;
      game = new Checkers(twoPlayers);
      from = 0;
      busy = false;
      flipped = false;
      moved = [];
      render();
    }

    function render() {
      const pieces = game.pieces();
      const targets = from ? game.movesFrom(from) : [];
      const targetSet = new Set(targets.map((m) => m.to));
      const jumped = new Set(targets.flatMap((m) => m.takes ?? []));
      board.classList.toggle("flipped", flipped);
      for (let s = 1; s <= 50; s++) {
        const [r, c] = cellOf(s);
        const b = squares[r * 10 + c];
        b.replaceChildren();
        const p = pieces[s];
        if (p) b.append(el("img", { src: res(IMG[p]), alt: "" }));
        b.setAttribute("aria-label", `${s}${p ? ` ${p}` : ""}`);
        b.classList.toggle("selected", from === s);
        b.classList.toggle("target", targetSet.has(s));
        b.classList.toggle("jumped", jumped.has(s));
        b.classList.toggle("moved", moved.includes(s));
      }
      message.textContent = game.over
        ? ctx.t(game.whiteWins ? "ckWhiteWins" : "ckBlackWins")
        : ctx.t(game.blackToPlay ? "chBlackTurn" : "chWhiteTurn");
      undo.disabled = busy || !game.canUndo;
      redo.disabled = busy || game.redoStack.length === 0;
    }

    function own(s: number): boolean {
      const p = game.pieces()[s];
      if (!p) return false;
      const black = p.toLowerCase() === "b";
      return black === game.blackToPlay && (twoPlayers || !black);
    }

    function clickSquare(s: number) {
      if (busy || game.over) return;
      if (from && game.movesFrom(from).some((m) => m.to === s)) {
        const m = game.move(from, s);
        from = 0;
        if (m) {
          moved = [m.from, m.to];
          ctx.sounds.playFile("core/resource/sounds/smudge.wav");
          afterMove();
        }
        return;
      }
      from = own(s) && from !== s ? s : 0;
      render();
    }

    function afterMove() {
      render();
      if (finish()) return;
      if (!twoPlayers && game.blackToPlay) {
        busy = true;
        render();
        timer = window.setTimeout(() => {
          const m = game.computerMove({ difficultyByLevel: true, level });
          busy = false;
          if (m) {
            moved = [m.from, m.to];
            ctx.sounds.playFile("core/resource/sounds/smudge.wav");
          }
          render();
          finish();
        }, 500);
      }
    }

    function finish(): boolean {
      if (!game.over) return false;
      busy = true;
      render();
      if (twoPlayers) ctx.bonus.good(() => setLevel(level), "flower");
      // Upstream shows a good bonus even when Tux wins; here the level restarts.
      else if (game.whiteWins) ctx.bonus.good(() => ctx.nextLevel(), "gnu");
      else ctx.bonus.bad(() => setLevel(level), "tux");
      return true;
    }

    undo.addEventListener("click", () => {
      if (busy) return;
      game.undo();
      from = 0;
      moved = [];
      render();
    });
    redo.addEventListener("click", () => {
      if (busy) return;
      game.redo();
      moved = [];
      render();
      finish();
    });
    turn.addEventListener("click", () => {
      flipped = !flipped;
      render();
    });

    return {
      get levelCount() {
        return twoPlayers ? 1 : LEVELS;
      },
      setLevel,
      destroy() {
        clearTimeout(timer);
      },
    };
  },
};
