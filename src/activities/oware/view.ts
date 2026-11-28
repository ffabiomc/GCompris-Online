// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/oware/Oware.qml, Board.qml and Pit.qml
// (oware against Tux, oware_2players). The child's row is at the bottom;
// seeds go anticlockwise.

import "./oware.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { Oware, type MoveResult, type Side } from "./engine";

const STEP = 220;

export const owareEngine: Engine = {
  create(ctx: ActivityContext) {
    const twoPlayers = Boolean(ctx.info.options.twoPlayers);
    const res = (f: string) => ctx.asset(`activities/oware/resource/${f}`);
    const root = ctx.root;
    root.classList.add("oware");
    root.style.backgroundImage = `url("${ctx.asset("activities/chess/resource/background-wood.svg")}")`;

    const message = el("p", { className: "ow-message" });
    message.setAttribute("aria-live", "polite");
    // Left to right, both rows show indexes 5 … 0 (anticlockwise sowing).
    const order = [5, 4, 3, 2, 1, 0];
    const pitEls: Record<Side, HTMLButtonElement[]> = { 1: [], 2: [] };
    const row = (side: Side) => {
      const r = el("div", { className: `ow-row p${side}` });
      r.style.backgroundImage = `url("${res("boardSide.svg")}")`;
      for (const i of order) {
        const b = el("button", { type: "button", className: "ow-pit" });
        b.addEventListener("click", () => humanPlay(side, i));
        pitEls[side][i] = b;
        r.append(b);
      }
      return r;
    };
    const board = el("div", { className: "ow-board" }, row(2), row(1));
    const score = (n: Side) => {
      const c = el("span", { className: "ow-points", textContent: "0" });
      const e = el("div", { className: "ow-score" }, el("img", { src: ctx.asset(`core/resource/player_${n}.svg`), alt: "" }), c);
      return { e, c };
    };
    const s1 = score(1);
    const s2 = score(2);
    root.append(el("div", { className: "ow-scores" }, s2.e, message, s1.e), el("div", { className: "ow-area" }, board));

    let game: Oware;
    let shown: Record<Side, number[]>;
    let shownScore: Record<Side, number>;
    let first: Side = 2;
    let busy = false;
    let timers: number[] = [];
    let cursor = 0;

    function setLevel() {
      // As upstream, the first player alternates between games.
      first = first === 1 ? 2 : 1;
      newGame();
    }

    function newGame() {
      timers.forEach(clearTimeout);
      timers = [];
      game = new Oware(first);
      shown = { 1: [...game.pits[1]], 2: [...game.pits[2]] };
      shownScore = { 1: 0, 2: 0 };
      busy = false;
      message.textContent = "";
      render();
      if (!twoPlayers && game.turn === 2) tuxTurn();
    }

    function render(highlight?: { player: Side; index: number }) {
      for (const side of [1, 2] as Side[])
        for (let i = 0; i < 6; i++) {
          const b = pitEls[side][i];
          const n = shown[side][i];
          b.replaceChildren(
            el("span", { className: "ow-seeds" }, ...Array.from({ length: Math.min(n, 15) }, () => el("img", { src: res("seed.svg"), alt: "" }))),
            el("span", { className: "ow-count", textContent: String(n) }),
          );
          b.setAttribute("aria-label", String(n));
          const mine = !game.over && !busy && game.turn === side && (twoPlayers || side === 1);
          b.disabled = !mine;
          b.classList.toggle("lit", Boolean(highlight && highlight.player === side && highlight.index === i));
          b.classList.toggle("cursor", side === 1 && i === cursor && root.classList.contains("keyboard"));
        }
      s1.c.textContent = String(shownScore[1]);
      s2.c.textContent = String(shownScore[2]);
      s1.e.classList.toggle("turn", !game.over && game.turn === 1);
      s2.e.classList.toggle("turn", !game.over && game.turn === 2);
    }

    function humanPlay(side: Side, index: number) {
      if (busy || game.over || game.turn !== side || (!twoPlayers && side === 2)) return;
      play(index);
    }

    function play(index: number) {
      const side = game.turn;
      if (!game.isValid(side, index)) {
        message.textContent = ctx.t("owInvalid");
        ctx.sounds.play("bad");
        pitEls[side][index].classList.add("invalid");
        timers.push(window.setTimeout(() => pitEls[side][index].classList.remove("invalid"), 600));
        return;
      }
      message.textContent = "";
      const before = { 1: [...game.pits[1]], 2: [...game.pits[2]] };
      const r = game.play(index)!;
      animate(side, index, before, r);
    }

    /** Seeds are sown one by one, then captured pits empty into the score. */
    function animate(side: Side, index: number, before: Record<Side, number[]>, r: MoveResult) {
      busy = true;
      shown = before;
      shown[side][index] = 0;
      render({ player: side, index });
      let t = STEP;
      for (const p of r.sown) {
        timers.push(
          window.setTimeout(() => {
            shown[p.player][p.index]++;
            ctx.sounds.playFile("core/resource/sounds/scroll.wav");
            render(p);
          }, t),
        );
        t += STEP;
      }
      for (const p of r.captured) {
        timers.push(
          window.setTimeout(() => {
            shownScore[side] += shown[p.player][p.index];
            shown[p.player][p.index] = 0;
            ctx.sounds.playFile("core/resource/sounds/smudge.wav");
            render(p);
          }, t),
        );
        t += STEP * 2;
      }
      timers.push(
        window.setTimeout(() => {
          shown = { 1: [...game.pits[1]], 2: [...game.pits[2]] };
          shownScore = { ...game.score };
          busy = false;
          render();
          if (game.over) finish();
          else if (!twoPlayers && game.turn === 2) tuxTurn();
        }, t),
      );
    }

    function tuxTurn() {
      busy = true;
      render();
      timers.push(
        window.setTimeout(() => {
          busy = false;
          const moves = game.validMoves(2);
          play(moves[Math.floor(Math.random() * moves.length)]);
        }, 700),
      );
    }

    function finish() {
      busy = true;
      render();
      const w = game.winner;
      const next = () => {
        first = first === 1 ? 2 : 1;
        newGame();
      };
      if (w === 1) ctx.bonus.good(next, "smiley");
      else if (w === 2) (twoPlayers ? ctx.bonus.good : ctx.bonus.bad)(next, "tux");
      else ctx.bonus.good(next, "lion");
    }

    return {
      get levelCount() {
        return 1;
      },
      setLevel,
      onKey(e) {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          root.classList.add("keyboard");
          // On screen the indexes go 5 … 0 from left to right.
          cursor = Math.min(5, Math.max(0, cursor + (e.key === "ArrowLeft" ? 1 : -1)));
          render();
          return true;
        }
        if (e.key === "Enter" || e.key === " ") {
          root.classList.add("keyboard");
          humanPlay(1, cursor);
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
