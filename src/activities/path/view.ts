// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/path_encoding/GridPath.qml, MapView.qml,
// Block.qml, MoveBar.qml, MoveButtons.qml and Tux.qml.

import "./path.css";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { PathGame, rotationOf, type Dir, type Movement, type PathMap, type Pos } from "./engine";

const RES = "activities/path_encoding/resource/";
const OBSTACLES: Record<string, string> = { R: "rock", T: "tree", B: "bush", G: "grass", W: "water", E: "flag" };
/** arrow.svg points right. */
const ARROW_ROTATION: Record<Dir, number> = { RIGHT: 0, DOWN: 90, LEFT: 180, UP: 270 };

export const pathEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const mode = ctx.info.options.mode as "encode" | "decode";
    const movement = ctx.info.options.movement as Movement;
    const levels = levelFiles.flatMap((f) => f.data as { path: PathMap }[]);

    const root = ctx.root;
    root.classList.add("path-activity", `path-${mode}`);

    const map = el("div", { className: "pa-map" });
    const tux = el("img", { className: "pa-tux", src: ctx.asset("activities/path_encoding/tux_top_south.svg"), alt: "" });
    const cursor = el("div", { className: "pa-cursor" });
    const movesBar = el("div", { className: "pa-moves" });
    movesBar.setAttribute("aria-live", "polite");
    const buttons = el("div", { className: "pa-buttons" });
    const errors = el("p", { className: "pa-errors" });
    root.append(el("div", { className: "pa-layout" }, el("div", { className: "pa-map-wrap" }, map), el("div", { className: "pa-side" }, movesBar, buttons, errors)));

    let game: PathGame;
    let cells: HTMLElement[] = [];
    let blocked = false;
    let cursorPos: Pos = [0, 0];
    let cancelError = () => {};

    const arrowImg = (d: Dir) => {
      const img = el("img", { src: ctx.asset(RES + "arrow.svg"), alt: "" });
      img.style.rotate = `${ARROW_ROTATION[d]}deg`;
      return img;
    };

    // Move buttons (encode): the four arrows.
    for (const d of ["UP", "LEFT", "RIGHT", "DOWN"] as Dir[]) {
      const b = el("button", { type: "button", className: `pa-btn pa-${d.toLowerCase()}` }, arrowImg(d));
      b.setAttribute("aria-label", d);
      b.addEventListener("click", () => encodeMove(d, b));
      buttons.append(b);
    }

    function index([x, y]: Pos) {
      return y * game.cols + x;
    }

    function placeTux() {
      const [x, y] = game.pos;
      tux.style.left = `${(x / game.cols) * 100}%`;
      tux.style.top = `${(y / game.rows) * 100}%`;
      tux.style.rotate = `${rotationOf(game.facing)}deg`;
    }

    function placeCursor() {
      cursor.style.left = `${(cursorPos[0] / game.cols) * 100}%`;
      cursor.style.top = `${(cursorPos[1] / game.rows) * 100}%`;
    }

    function renderMoves() {
      const moves = mode === "decode" ? game.moves : encoded;
      movesBar.replaceChildren(
        ...moves.map((d, i) => {
          const m = el("span", { className: "pa-move" }, arrowImg(d));
          if (mode === "decode") {
            m.classList.toggle("done", i < game.decodeIndex);
            m.classList.toggle("active", i === game.decodeIndex);
          }
          return m;
        }),
      );
      movesBar.querySelector(".active")?.scrollIntoView({ block: "nearest" });
      errors.textContent = ctx.t("errors").replace("%1", String(game.errors));
    }

    let encoded: Dir[] = [];

    function setLevel(i: number) {
      cancelError();
      game = new PathGame(levels[i].path, movement);
      encoded = [];
      blocked = false;
      map.style.gridTemplateColumns = `repeat(${game.cols}, 1fr)`;
      map.style.gridTemplateRows = `repeat(${game.rows}, 1fr)`;
      map.style.setProperty("--cols", String(game.cols));
      map.style.setProperty("--rows", String(game.rows));
      cells = [];
      map.replaceChildren();
      for (let y = 0; y < game.rows; y++) {
        for (let x = 0; x < game.cols; x++) {
          const c = game.cell([x, y]);
          const node = el("button", { type: "button", className: "pa-cell" });
          node.tabIndex = -1;
          // Encode shows the path; decode reveals it step by step (and the start).
          if (c === "S" || (mode === "encode" && (c === "*" || c === "E"))) node.classList.add("path");
          if (c === "I") node.classList.add("invisible");
          if (OBSTACLES[c]) node.append(el("img", { src: ctx.asset(RES + OBSTACLES[c] + ".svg"), alt: "" }));
          node.addEventListener("click", () => decodeClick([x, y]));
          cells.push(node);
          map.append(node);
        }
      }
      tux.style.width = `${100 / game.cols}%`;
      tux.style.height = `${100 / game.rows}%`;
      cursor.style.width = tux.style.width;
      cursor.style.height = tux.style.height;
      map.append(tux, cursor);
      cursorPos = [...game.start];
      placeTux();
      placeCursor();
      cursor.hidden = true;
      renderMoves();
    }

    function arrived() {
      ctx.sounds.play("good");
      placeTux();
      renderMoves();
      if (game.done) {
        blocked = true;
        ctx.bonus.good(() => ctx.nextLevel(), "tux");
      }
    }

    function encodeMove(d: Dir, button?: HTMLElement) {
      if (mode !== "encode" || blocked) return;
      if (game.move(d)) {
        encoded.push(d);
        arrived();
      } else {
        ctx.sounds.play("bad");
        renderMoves();
        if (button) {
          blocked = true;
          cancelError = flashError(button, () => (blocked = false));
        }
      }
    }

    function decodeClick(p: Pos) {
      if (mode !== "decode" || blocked) return;
      cursorPos = p;
      placeCursor();
      if (game.clickCell(p)) {
        cells[index(p)].classList.add("path");
        arrived();
      } else {
        ctx.sounds.play("bad");
        renderMoves();
        blocked = true;
        cursor.hidden = false;
        cancelError = flashError(cursor, () => {
          blocked = false;
          cursor.hidden = true;
        });
      }
    }

    return {
      get levelCount() {
        return levels.length;
      },
      setLevel,
      onKey(e) {
        const dirs: Record<string, Dir> = { ArrowUp: "UP", ArrowDown: "DOWN", ArrowLeft: "LEFT", ArrowRight: "RIGHT" };
        if (mode === "encode") {
          if (!(e.key in dirs)) return false;
          const d = dirs[e.key];
          encodeMove(d, buttons.querySelector(`.pa-${d.toLowerCase()}`) as HTMLElement);
          return true;
        }
        // Decode: arrows move a cursor on the map, Space/Enter chooses the cell.
        if (e.key in dirs) {
          const [x, y] = cursorPos;
          const [nx, ny] = { UP: [x, y - 1], DOWN: [x, y + 1], LEFT: [x - 1, y], RIGHT: [x + 1, y] }[dirs[e.key]];
          cursorPos = [Math.max(0, Math.min(game.cols - 1, nx)), Math.max(0, Math.min(game.rows - 1, ny))];
          cursor.hidden = false;
          placeCursor();
          return true;
        }
        if (e.key === " " || e.key === "Enter") {
          decodeClick(cursorPos);
          return true;
        }
        return false;
      },
      destroy() {
        cancelError();
      },
    };
  },
};
