// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/nine_men_morris/NineMenMorris.qml,
// DragPoint.qml and Piece.qml (nine_men_morris against Tux, with its
// tutorial, and nine_men_morris_2players). Whoever begins plays black.

import "./nine_men_morris.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { LEVELS, Morris, POINTS, type Move, type Player, tuxMove } from "./engine";

const TUTORIAL_STEPS = 5;

export const nineMenMorrisEngine: Engine = {
  create(ctx: ActivityContext) {
    const twoPlayers = Boolean(ctx.info.options.twoPlayers);
    const res = (f: string) => ctx.asset(`activities/nine_men_morris/resource/${f}`);
    const root = ctx.root;
    root.classList.add("morris");
    root.style.backgroundImage = `url("${ctx.asset("activities/tic_tac_toe/resource/background.svg")}")`;

    const message = el("p", { className: "nm-message" });
    message.setAttribute("aria-live", "polite");

    const board = el("div", { className: "nm-board" });
    board.style.backgroundImage = `url("${res("board.svg")}")`;
    const points = POINTS.map(([x, y], i) => {
      const b = el("button", { type: "button", className: "nm-point" });
      b.style.left = `${x * 100}%`;
      b.style.top = `${y * 100}%`;
      b.setAttribute("aria-label", String(i + 1));
      b.addEventListener("click", () => humanClick(i));
      board.append(b);
      return b;
    });
    const pieceEls: (HTMLElement | null)[] = Array(24).fill(null);

    const score = (n: Player) => {
      const wins = el("span", { className: "nm-wins", textContent: "0" });
      const piece = el("img", { alt: "" });
      const hand = el("span", { className: "nm-hand" });
      const e = el(
        "div",
        { className: "nm-score" },
        el("img", { src: ctx.asset(`core/resource/player_${n}.svg`), alt: "" }),
        piece,
        wins,
        hand,
      );
      e.style.backgroundImage = `url("${res(`score_${n}.svg`)}")`;
      return { e, wins, piece, hand };
    };
    const s1 = score(1);
    const s2 = score(2);
    const area = el("div", { className: "nm-area" }, board);
    root.append(el("div", { className: "nm-top" }, s1.e, message, s2.e), area);

    let game: Morris;
    let level = 0;
    let starter: Player = 1;
    const wins = [0, 0];
    let busy = false;
    let selected = -1;
    let cursor = 4;
    let timers: number[] = [];
    let tutorial: HTMLElement | null = null;

    const pieceImg = (p: Player) => res(p === starter ? "black_piece.svg" : "white_piece.svg");
    const human = () => twoPlayers || game.toPlay === 1;

    function setLevel(i: number) {
      level = i;
      starter = 1;
      newGame();
    }

    function newGame() {
      timers.forEach(clearTimeout);
      timers = [];
      game = new Morris(starter);
      busy = false;
      selected = -1;
      pieceEls.forEach((p) => p?.remove());
      pieceEls.fill(null);
      render();
      if (!twoPlayers && game.toPlay === 2 && !tutorial) tuxTurn();
    }

    /** Creates, moves (for a move from → to) and removes piece elements. */
    function sync(from = -1, to = -1) {
      if (from >= 0 && pieceEls[from]) {
        pieceEls[to] = pieceEls[from];
        pieceEls[from] = null;
        place(pieceEls[to]!, to);
      }
      game.board.forEach((c, i) => {
        const e = pieceEls[i];
        if (c && !e) {
          const n = el("img", { className: "nm-piece appear", src: pieceImg(c), alt: "" });
          place(n, i);
          board.append(n);
          pieceEls[i] = n;
        } else if (!c && e) {
          e.classList.add("gone");
          timers.push(window.setTimeout(() => e.remove(), 400));
          pieceEls[i] = null;
        }
      });
    }

    function place(e: HTMLElement, i: number) {
      e.style.left = `${POINTS[i][0] * 100}%`;
      e.style.top = `${POINTS[i][1] * 100}%`;
    }

    function render() {
      const mine = !busy && !game.over && human();
      const removable = mine && game.removing ? game.removable() : [];
      const targets = mine && !game.removing ? (game.placing() ? game.empties() : selected >= 0 ? game.targets(selected) : []) : [];
      const movable = mine && !game.removing && !game.placing() ? game.movable() : [];
      const keyboard = root.classList.contains("keyboard");
      points.forEach((b, i) => {
        b.classList.toggle("available", targets.includes(i));
        b.classList.toggle("cursor", keyboard && i === cursor);
        b.disabled = !(targets.includes(i) || removable.includes(i) || movable.includes(i));
      });
      pieceEls.forEach((e, i) => {
        if (!e) return;
        e.classList.toggle("removable", removable.includes(i));
        e.classList.toggle("selected", i === selected);
        e.classList.toggle("movable", movable.includes(i) && i !== selected);
      });
      for (const [p, s] of [[1, s1], [2, s2]] as const) {
        s.wins.textContent = String(wins[p - 1]);
        s.piece.src = pieceImg(p);
        s.hand.textContent = game.hand[p] ? `× ${game.hand[p]}` : "";
        s.e.classList.toggle("turn", !game.over && game.toPlay === p);
      }
      if (!game.over)
        message.textContent = ctx.t(game.removing ? "nmRemove" : game.placing() ? "nmPlace" : "nmMove");
    }

    function humanClick(i: number) {
      if (busy || game.over || !human()) return;
      if (game.removing) {
        if (!game.removable().includes(i)) return;
        game.remove(i);
        ctx.sounds.playFile("core/resource/sounds/smudge.wav");
        return afterTurn();
      }
      if (game.placing()) {
        if (game.board[i] !== 0) return;
        game.place(i);
        ctx.sounds.playFile("core/resource/sounds/scroll.wav");
        sync();
        return game.removing ? render() : afterTurn();
      }
      if (game.board[i] === game.toPlay) {
        selected = game.targets(i).length ? i : -1;
        return render();
      }
      if (selected >= 0 && game.targets(selected).includes(i)) {
        const from = selected;
        selected = -1;
        game.move(from, i);
        ctx.sounds.playFile("core/resource/sounds/scroll.wav");
        sync(from, i);
        return game.removing ? render() : afterTurn();
      }
    }

    function afterTurn() {
      sync();
      render();
      if (game.over) return finish();
      if (!twoPlayers && game.toPlay === 2) tuxTurn();
    }

    function tuxTurn() {
      busy = true;
      render();
      timers.push(
        window.setTimeout(() => {
          const m: Move = tuxMove(game, level);
          const g = game.clone();
          const mill = m.from < 0 ? g.place(m.to) : g.move(m.from, m.to);
          // Show the placement or move, then the removal.
          if (m.from < 0) game.place(m.to);
          else game.move(m.from, m.to);
          ctx.sounds.playFile("core/resource/sounds/scroll.wav");
          sync(m.from, m.to);
          render();
          if (!mill) return done();
          timers.push(
            window.setTimeout(() => {
              game.remove(m.remove);
              ctx.sounds.playFile("core/resource/sounds/smudge.wav");
              done();
            }, 700),
          );
        }, 700),
      );
      function done() {
        busy = false;
        afterTurn();
      }
    }

    function finish() {
      busy = true;
      const w = game.winner as Player;
      wins[w - 1]++;
      render();
      if (twoPlayers) message.textContent = ctx.t(w === 1 ? "nmWon1" : "nmWon2");
      else message.textContent = ctx.t(w === 1 ? "nmWon" : "nmTry");
      // As upstream's reset: whoever did not begin begins the next game.
      starter = starter === 1 ? 2 : 1;
      const next = () => newGame();
      if (w === 1 || twoPlayers) ctx.bonus.good(next, "flower");
      else ctx.bonus.bad(next, "tux");
    }

    function showTutorial() {
      let step = 1;
      const img = el("img", { alt: "" });
      const text = el("p", { className: "nm-tutorial-text" });
      const prev = el("button", { type: "button", className: "nm-tutorial-button", textContent: ctx.t("tutPrevious") });
      const next = el("button", { type: "button", className: "nm-tutorial-button", textContent: ctx.t("tutNext") });
      const skip = el("button", { type: "button", className: "nm-tutorial-button", textContent: ctx.t("tutSkip") });
      const show = () => {
        img.src = res(`tutorial${step}.svg`);
        text.textContent = ctx.t(`nmTutorial${step}`);
        prev.hidden = step === 1;
        next.hidden = step === TUTORIAL_STEPS;
      };
      prev.addEventListener("click", () => {
        step--;
        show();
      });
      next.addEventListener("click", () => {
        step++;
        show();
      });
      skip.addEventListener("click", close);
      tutorial = el(
        "div",
        { className: "nm-tutorial" },
        text,
        el("div", { className: "nm-tutorial-buttons" }, prev, next, skip),
        el("div", { className: "nm-tutorial-image" }, img),
      );
      root.append(tutorial);
      show();
    }

    function close() {
      tutorial?.remove();
      tutorial = null;
      if (!twoPlayers && game.toPlay === 2 && !busy) tuxTurn();
    }

    /** Nearest point from the cursor in an arrow's direction. */
    function step(dx: number, dy: number) {
      const [cx, cy] = POINTS[cursor];
      let best = -1;
      let bestD = Infinity;
      POINTS.forEach(([x, y], i) => {
        const along = (x - cx) * dx + (y - cy) * dy;
        if (along <= 0.01) return;
        const across = Math.abs((x - cx) * dy) + Math.abs((y - cy) * dx);
        const d = along + across * 3;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      if (best >= 0) cursor = best;
    }

    if (!twoPlayers) showTutorial();

    return {
      get levelCount() {
        return twoPlayers ? 1 : LEVELS;
      },
      setLevel,
      onKey(e) {
        if (tutorial) {
          if (e.key === "Enter" || e.key === "Escape") {
            close();
            return true;
          }
          return false;
        }
        const dirs: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        if (dirs[e.key]) {
          root.classList.add("keyboard");
          step(...dirs[e.key]);
          render();
          return true;
        }
        if (e.key === "Enter" || e.key === " ") {
          root.classList.add("keyboard");
          humanClick(cursor);
          if (!game.over) render();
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
