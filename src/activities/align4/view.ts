// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/align4_2players/Align42players.qml (align4
// against Tux, align4_2players): tap a column to drop a stone there.

import "./align4.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { Align4, COLUMNS, LEVELS, ROWS, tuxMove } from "./engine";

export const align4Engine: Engine = {
  create(ctx: ActivityContext) {
    const twoPlayers = Boolean(ctx.info.options.twoPlayers);
    const res = (f: string) => ctx.asset(`activities/align4_2players/resource/${f}`);
    const root = ctx.root;
    root.classList.add("align4");
    root.style.backgroundImage = `url("${res("background.svg")}")`;

    const board = el("div", { className: "a4-board" });
    const cells: HTMLElement[][] = [];
    const columns: HTMLButtonElement[] = [];
    for (let c = 0; c < COLUMNS; c++) {
      const col = el("button", { type: "button", className: "a4-column" });
      col.setAttribute("aria-label", String(c + 1));
      col.addEventListener("click", () => humanPlay(c));
      col.addEventListener("pointerenter", () => setCursor(c));
      columns.push(col);
      board.append(col);
    }
    for (let r = 0; r < ROWS; r++) {
      cells.push([]);
      for (let c = 0; c < COLUMNS; c++) {
        const cell = el("div", { className: "a4-cell" });
        cell.style.gridArea = `${r + 2} / ${c + 1}`;
        cells[r].push(cell);
        board.append(cell);
      }
    }
    const preview = el("img", { className: "a4-preview", alt: "" });
    board.append(preview);
    const wrap = el("div", { className: "a4-wrap" }, board);

    const scoreEl = (n: 1 | 2) => {
      const count = el("span", { className: "a4-count", textContent: "0" });
      const e = el("div", { className: `a4-score p${n}` }, el("img", { src: ctx.asset(`core/resource/player_${n}.svg`), alt: "" }), el("img", { className: "a4-stone", src: res(`stone_${n}.svg`), alt: "" }), count);
      e.style.backgroundImage = `url("${res(`score_${n}.svg`)}")`;
      return { e, count };
    };
    const s1 = scoreEl(1);
    const s2 = scoreEl(2);
    root.append(el("div", { className: "a4-scores" }, s1.e, s2.e), wrap);

    let game: Align4;
    let level = 0;
    let starter: 1 | 2 = 1;
    let wins = [0, 0];
    let cursor = 3;
    let timer = 0;
    let busy = false;

    function setLevel(index: number) {
      level = index;
      wins = [0, 0];
      starter = 1;
      newGame();
    }

    function newGame() {
      clearTimeout(timer);
      game = new Align4(starter);
      busy = false;
      render();
      if (!twoPlayers && game.toPlay === 2) tuxTurn();
    }

    function render(dropped?: [number, number]) {
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLUMNS; c++) {
          const p = game.board[r][c];
          const cell = cells[r][c];
          cell.replaceChildren();
          if (p) {
            const img = el("img", { src: res(`stone_${p}.svg`), alt: "" });
            if (dropped && dropped[0] === r && dropped[1] === c) {
              img.classList.add("falling");
              img.style.setProperty("--rows", String(r + 1));
            }
            cell.append(img);
          }
          cell.classList.toggle("crossed", game.line.some(([lr, lc]) => lr === r && lc === c));
        }
      s1.count.textContent = String(wins[0]);
      s2.count.textContent = String(wins[1]);
      s1.e.classList.toggle("turn", !game.over && game.toPlay === 1);
      s2.e.classList.toggle("turn", !game.over && game.toPlay === 2);
      preview.src = res(`stone_${game.toPlay}.svg`);
      preview.hidden = game.over || busy;
      setCursor(cursor);
    }

    function setCursor(c: number) {
      cursor = c;
      preview.style.gridColumn = String(c + 1);
    }

    function humanPlay(c: number) {
      if (busy || game.over || (!twoPlayers && game.toPlay === 2)) return;
      drop(c);
    }

    function drop(c: number) {
      const r = game.play(c);
      if (r < 0) return;
      ctx.sounds.playFile("activities/align4_2players/resource/slide.wav");
      render([r, c]);
      if (finish()) return;
      if (!twoPlayers && game.toPlay === 2) tuxTurn();
    }

    function tuxTurn() {
      busy = true;
      render();
      timer = window.setTimeout(() => {
        busy = false;
        const c = tuxMove(game, level);
        setCursor(c);
        drop(c);
      }, 800);
    }

    function finish(): boolean {
      if (!game.over) return false;
      busy = true;
      const w = game.winner;
      if (w) {
        wins[w - 1]++;
        // The loser starts the next game.
        starter = w === 1 ? 2 : 1;
      } else starter = starter === 1 ? 2 : 1;
      render();
      const next = () => newGame();
      if (w === 0 || (!twoPlayers && w === 2)) ctx.bonus.bad(next, "flower");
      else ctx.bonus.good(next, "flower");
      return true;
    }

    return {
      get levelCount() {
        return twoPlayers ? 1 : LEVELS;
      },
      setLevel,
      onKey(e) {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          setCursor((cursor + (e.key === "ArrowLeft" ? COLUMNS - 1 : 1)) % COLUMNS);
          columns[cursor].focus();
          return true;
        }
        if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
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
