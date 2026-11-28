// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/chess/Chess.qml (chess, chess_partyend,
// chess_2players): click a piece to see where it can go, then a target.

import "./chess.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { ChessGame, INITIAL, type Square } from "./engine";

interface ChessOptions {
  twoPlayers?: boolean;
  difficultyByLevel?: boolean;
  drawIsWin?: boolean;
  showTaken?: boolean;
  /** One start position per level (default: 5 levels from the initial one). */
  fen?: string[];
}

const FILES = "abcdefgh";

export const chessEngine: Engine = {
  create(ctx: ActivityContext) {
    const o = ctx.info.options as ChessOptions;
    const twoPlayers = Boolean(o.twoPlayers);
    const difficultyByLevel = o.difficultyByLevel ?? true;
    const drawIsWin = o.drawIsWin ?? true;
    const fens = o.fen ?? (twoPlayers ? [INITIAL] : Array(5).fill(INITIAL));
    const res = (f: string) => ctx.asset(`activities/chess/resource/${f}`);

    const root = ctx.root;
    root.classList.add("chess");
    root.style.backgroundImage = `url("${res("background-wood.svg")}")`;

    const board = el("div", { className: "ch-board" });
    board.setAttribute("role", "grid");
    const squares: HTMLButtonElement[] = [];
    for (let i = 0; i < 64; i++) {
      const b = el("button", { type: "button", className: "ch-square" });
      b.classList.add((Math.floor(i / 8) + (i % 8)) % 2 === 0 ? "dark" : "light");
      b.addEventListener("click", () => clickSquare(i));
      squares.push(b);
    }
    const message = el("p", { className: "ch-message" });
    message.setAttribute("aria-live", "polite");
    const button = (img: string, label: string) => {
      const b = el("button", { type: "button", className: "ch-button" }, el("img", { src: res(img), alt: "" }));
      b.setAttribute("aria-label", label);
      return b;
    };
    const undo = button("undo.svg", "↶");
    const redo = button("redo.svg", "↷");
    const takenButton = button("captured.svg", "×");
    const turn = button("turn.svg", "⟳");
    takenButton.hidden = !(o.showTaken ?? true);
    turn.hidden = !twoPlayers;
    const takenWhite = el("div", { className: "ch-taken" });
    const takenBlack = el("div", { className: "ch-taken" });
    const takenPanel = el("div", { className: "ch-taken-panel" }, takenWhite, takenBlack);
    takenPanel.hidden = true;
    const confirm = el("div", { className: "ch-confirm" });
    confirm.hidden = true;
    root.append(
      el("div", { className: "ch-layout" }, el("div", { className: "ch-board-wrap" }, board), el("div", { className: "ch-side" }, message, el("div", { className: "ch-controls" }, undo, redo, takenButton, turn), takenPanel)),
      confirm,
    );

    let game: ChessGame;
    let level = 0;
    let from: Square | null = null;
    let targets: Square[] = [];
    let busy = false;
    let flipped = false;
    let cursor: Square = 12; // e2
    let timer = 0;

    function setLevel(index: number) {
      clearTimeout(timer);
      level = index;
      game = new ChessGame(fens[index] ?? INITIAL, twoPlayers);
      from = null;
      targets = [];
      busy = false;
      flipped = false;
      render();
    }

    function statusText(): string {
      const s = game.status;
      switch (s.kind) {
        case "mate":
          return ctx.t(s.whiteWins ? "chWhiteMates" : "chBlackMates");
        case "draw":
          return ctx.t("chDraw");
        case "check":
          return ctx.t(s.byWhite ? "chWhiteChecks" : "chBlackChecks");
        case "invalid":
          return ctx.t("chInvalid");
        default:
          return ctx.t(s.black ? "chBlackTurn" : "chWhiteTurn");
      }
    }

    function render(moved?: [Square, Square]) {
      const pieces = game.pieces();
      // Rank 8 on top (or rank 1 when the board is turned).
      const order: Square[] = [];
      for (let r = 7; r >= 0; r--) for (let f = 0; f < 8; f++) order.push(flipped ? (7 - r) * 8 + (7 - f) : r * 8 + f);
      board.replaceChildren(
        ...order.map((i) => {
          const b = squares[i];
          const p = pieces.get(i);
          const name = `${FILES[i % 8]}${Math.floor(i / 8) + 1}`;
          b.replaceChildren();
          if (p) b.append(el("img", { src: res(`${p}.svg`), alt: "", draggable: false }));
          b.setAttribute("aria-label", p ? `${name} ${p}` : name);
          b.classList.toggle("selected", from === i);
          b.classList.toggle("target", targets.includes(i));
          b.classList.toggle("capture", targets.includes(i) && Boolean(p));
          b.classList.toggle("moved", Boolean(moved && moved.includes(i)));
          b.classList.toggle("cursor", cursor === i && root.classList.contains("keyboard"));
          // Coordinates on the bottom row and the left column.
          const row = Math.floor(i / 8);
          const col = i % 8;
          if (row === (flipped ? 7 : 0)) b.append(el("span", { className: "ch-file", textContent: FILES[col] }));
          if (col === (flipped ? 7 : 0)) b.append(el("span", { className: "ch-rank", textContent: String(row + 1) }));
          return b;
        }),
      );
      message.textContent = statusText();
      message.classList.toggle("warning", game.status.kind === "invalid");
      undo.disabled = busy || !game.canUndo;
      redo.disabled = busy || game.redoStack.length === 0;
      const taken = game.captured();
      takenWhite.replaceChildren(...taken.white.map((p) => el("img", { src: res(`${p}.svg`), alt: p })));
      takenBlack.replaceChildren(...taken.black.map((p) => el("img", { src: res(`${p}.svg`), alt: p })));
    }

    function ownPiece(i: Square): boolean {
      const p = game.pieces().get(i);
      return Boolean(p) && (p![0] === "b") === game.blackToPlay && (twoPlayers || !game.blackToPlay);
    }

    function clickSquare(i: Square) {
      cursor = i;
      if (busy || game.over) return;
      if (from !== null && targets.includes(i)) return play(from, i);
      if (ownPiece(i) && from !== i) {
        from = i;
        targets = game.targets(i);
      } else {
        from = null;
        targets = [];
      }
      render();
    }

    function play(a: Square, b: Square) {
      const mv = game.move(a, b);
      from = null;
      targets = [];
      if (!mv.ok) {
        ctx.sounds.play("bad");
        render();
        return;
      }
      ctx.sounds.playFile("core/resource/sounds/smudge.wav");
      render([a, b]);
      if (finish()) return;
      if (!twoPlayers) {
        busy = true;
        render([a, b]);
        timer = window.setTimeout(() => {
          const m = game.computerMove({ difficultyByLevel, level, levelCount: fens.length });
          busy = false;
          ctx.sounds.playFile("core/resource/sounds/smudge.wav");
          render(m);
          finish();
        }, 400);
      }
    }

    /** Game over: bonus (updateMessage upstream). */
    function finish(): boolean {
      const s = game.status;
      if (s.kind === "mate") {
        busy = true;
        if (twoPlayers) ctx.bonus.good(() => ctx.nextLevel(), "flower");
        // Upstream also shows a "good" bonus when Tux wins; here losing replays the level.
        else if (s.whiteWins) ctx.bonus.good(() => ctx.nextLevel(), "gnu");
        else ctx.bonus.bad(() => setLevel(level), "tux");
        return true;
      }
      if (s.kind === "draw") {
        busy = true;
        if (drawIsWin) ctx.bonus.good(() => ctx.nextLevel(), "flower");
        else ctx.bonus.bad(() => setLevel(level), "flower");
        return true;
      }
      return false;
    }

    // Undo: one click takes back a move; holding it 3 s offers to undo all.
    let hold = 0;
    undo.addEventListener("pointerdown", () => {
      hold = window.setTimeout(() => {
        hold = -1;
        askUndoAll();
      }, 3000);
    });
    const cancelHold = () => {
      if (hold > 0) clearTimeout(hold);
    };
    undo.addEventListener("pointerup", cancelHold);
    undo.addEventListener("pointerleave", cancelHold);
    undo.addEventListener("click", () => {
      if (hold === -1) {
        hold = 0;
        return;
      }
      if (busy) return;
      game.undo();
      from = null;
      targets = [];
      render();
    });
    redo.addEventListener("click", () => {
      if (busy) return;
      game.redo();
      render();
      finish();
    });
    takenButton.addEventListener("click", () => (takenPanel.hidden = !takenPanel.hidden));
    turn.addEventListener("click", () => {
      flipped = !flipped;
      render();
    });

    function askUndoAll() {
      const yes = el("button", { type: "button", textContent: ctx.t("chYes") });
      const no = el("button", { type: "button", textContent: ctx.t("chNo") });
      confirm.replaceChildren(el("p", { textContent: ctx.t("chUndoAll") }), el("div", {}, yes, no));
      confirm.hidden = false;
      no.focus();
      yes.addEventListener("click", () => {
        confirm.hidden = true;
        game.undoAll();
        render();
      });
      no.addEventListener("click", () => (confirm.hidden = true));
    }

    return {
      get levelCount() {
        return fens.length;
      },
      setLevel,
      onKey(e: KeyboardEvent) {
        if (!confirm.hidden) {
          if (e.key === "Escape") {
            confirm.hidden = true;
            return true;
          }
          return false;
        }
        const moves: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
        if (moves[e.key]) {
          root.classList.add("keyboard");
          const [dx, dy] = moves[e.key].map((v) => (flipped ? -v : v));
          const f = Math.min(7, Math.max(0, (cursor % 8) + dx));
          const r = Math.min(7, Math.max(0, Math.floor(cursor / 8) + dy));
          cursor = r * 8 + f;
          render();
          return true;
        }
        if (e.key === "Enter" || e.key === " ") {
          root.classList.add("keyboard");
          clickSquare(cursor);
          return true;
        }
        if (e.key === "Backspace") {
          undo.click();
          return true;
        }
        return false;
      },
      destroy() {
        clearTimeout(timer);
        clearTimeout(hold);
      },
    };
  },
};
