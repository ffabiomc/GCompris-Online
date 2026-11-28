// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/tic_tac_toe/TicTacToe.qml (tic_tac_toe
// against Tux, tic_tac_toe_2players).

import "./tic_tac_toe.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { LEVELS, TicTacToe, tuxMove } from "./engine";

export const ticTacToeEngine: Engine = {
  create(ctx: ActivityContext) {
    const twoPlayers = Boolean(ctx.info.options.twoPlayers);
    const res = (f: string) => ctx.asset(`activities/tic_tac_toe/resource/${f}`);
    const root = ctx.root;
    root.classList.add("tictactoe");
    root.style.backgroundImage = `url("${res("background.svg")}")`;

    const board = el("div", { className: "tt-board" });
    board.style.backgroundImage = `url("${res("board.svg")}")`;
    const cells = Array.from({ length: 9 }, (_, i) => {
      const b = el("button", { type: "button", className: "tt-cell" });
      b.setAttribute("aria-label", String(i + 1));
      b.addEventListener("click", () => humanPlay(i));
      board.append(b);
      return b;
    });
    const score = (n: 1 | 2) => {
      const c = el("span", { className: "tt-wins", textContent: "0" });
      const e = el("div", { className: "tt-score" }, el("img", { src: ctx.asset(`core/resource/player_${n}.svg`), alt: "" }), el("img", { src: res(n === 1 ? "cross.svg" : "circle.svg"), alt: "" }), c);
      e.style.backgroundImage = `url("${res(`score_${n}.svg`)}")`;
      return { e, c };
    };
    const s1 = score(1);
    const s2 = score(2);
    root.append(el("div", { className: "tt-scores" }, s1.e, s2.e), el("div", { className: "tt-area" }, board));

    let game: TicTacToe;
    let level = 0;
    let starter: 1 | 2 = 1;
    const wins = [0, 0];
    let busy = false;
    let timer = 0;
    let cursor = 4;

    function setLevel(i: number) {
      level = i;
      starter = 1;
      newGame();
    }

    function newGame() {
      clearTimeout(timer);
      game = new TicTacToe(starter);
      busy = false;
      render();
      if (!twoPlayers && game.toPlay === 2) tuxTurn();
    }

    function render(last = -1) {
      cells.forEach((b, i) => {
        const v = game.cells[i];
        b.replaceChildren(...(v ? [el("img", { src: res(v === 1 ? "cross.svg" : "circle.svg"), alt: v === 1 ? "X" : "O" })] : []));
        b.classList.toggle("won", game.line.includes(i));
        b.classList.toggle("last", i === last);
        b.classList.toggle("cursor", i === cursor && root.classList.contains("keyboard"));
        b.disabled = v !== 0;
      });
      s1.c.textContent = String(wins[0]);
      s2.c.textContent = String(wins[1]);
      s1.e.classList.toggle("turn", !game.over && game.toPlay === 1);
      s2.e.classList.toggle("turn", !game.over && game.toPlay === 2);
    }

    function humanPlay(i: number) {
      if (busy || (!twoPlayers && game.toPlay === 2)) return;
      play(i);
    }

    function play(i: number) {
      if (!game.play(i)) return;
      ctx.sounds.playFile("core/resource/sounds/smudge.wav");
      render(i);
      if (game.over) return finish();
      if (!twoPlayers && game.toPlay === 2) tuxTurn();
    }

    function tuxTurn() {
      busy = true;
      timer = window.setTimeout(() => {
        busy = false;
        play(tuxMove(game, level));
      }, 600);
    }

    function finish() {
      busy = true;
      if (game.winner) wins[game.winner - 1]++;
      render();
      // As upstream's reset: whoever did not begin begins the next game.
      starter = starter === 1 ? 2 : 1;
      const next = () => newGame();
      if (game.winner === 1 || (twoPlayers && game.winner === 2)) ctx.bonus.good(next, "flower");
      else ctx.bonus.bad(next, "flower");
    }

    return {
      get levelCount() {
        return twoPlayers ? 1 : LEVELS;
      },
      setLevel,
      onKey(e) {
        const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 };
        if (moves[e.key] !== undefined) {
          root.classList.add("keyboard");
          const n = cursor + moves[e.key];
          if (n >= 0 && n < 9 && (Math.abs(moves[e.key]) === 3 || Math.floor(n / 3) === Math.floor(cursor / 3))) cursor = n;
          render();
          return true;
        }
        if (e.key === "Enter" || e.key === " ") {
          root.classList.add("keyboard");
          humanPlay(cursor);
          return true;
        }
        return false;
      },
      destroy() {
        clearTimeout(timer);
      },
    };
  },
};
