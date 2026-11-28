// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/peg_solitaire/PegSolitaire.qml, GridSlot.qml
// and Peg.qml: select a peg (or drag it) and drop it on a blue hole.

import "./peg_solitaire.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { BOARDS, Solitaire, type PegMove } from "./engine";

export const pegSolitaireEngine: Engine = {
  settings: () => [{ type: "toggle", key: "useDefaultHole", label: "psDefaultHole", default: 1 }],

  create(ctx: ActivityContext) {
    const root = ctx.root;
    root.classList.add("peg-solitaire");
    root.style.backgroundImage = `url("${ctx.asset("activities/chess/resource/background-wood.svg")}")`;

    const icon = (name: string) => {
      const b = el("button", { type: "button", className: "ps-tool" }, el("img", { src: ctx.asset(`activities/chess/resource/${name}.svg`), alt: "" }));
      b.setAttribute("aria-label", name);
      return b;
    };
    const undo = icon("undo");
    const redo = icon("redo");
    const description = el("p", { className: "ps-description" });
    const board = el("div", { className: "ps-board" });
    root.append(el("div", { className: "ps-area" }, el("div", { className: "ps-frame" }, el("div", { className: "ps-tools" }, undo, description, redo), board)));

    let level = 0;
    let game: Solitaire;
    let selected = -1;
    let cursor = -1;
    let blocked = false;
    let slots: HTMLElement[] = [];
    let pegs: (HTMLElement | null)[] = [];
    let dragging: { from: number; peg: HTMLElement; x0: number; y0: number; moved: boolean } | null = null;

    function setLevel(i: number) {
      level = i;
      const b = BOARDS[i];
      game = new Solitaire(b);
      selected = -1;
      cursor = -1;
      blocked = false;
      description.textContent = ctx.t(b.name);
      description.hidden = false;
      board.style.setProperty("--div", String(b.divider));
      slots = b.coords.map(([x, y], k) => {
        const s = el("div", { className: "ps-slot" }, el("span", { className: "ps-hole" }));
        s.style.gridColumn = String(x + 1);
        s.style.gridRow = String(y + 1);
        s.dataset.index = String(k);
        s.addEventListener("pointerdown", (e) => down(e, k));
        return s;
      });
      board.replaceChildren(...slots);
      pegs = b.coords.map((_, k) => {
        const p = el("img", { className: "ps-peg", src: ctx.asset("activities/bargame/resource/ball_1b.svg"), alt: "" });
        slots[k].append(p);
        return p;
      });
      if (ctx.settings.useDefaultHole ?? 1) game.removeFirst(b.defaultHole);
      render();
    }

    function render() {
      const targets = selected >= 0 ? game.targets(selected).map((m) => m.to) : [];
      slots.forEach((s, k) => {
        pegs[k]!.hidden = !game.pegs[k];
        s.classList.toggle("can-move", game.canMove(k));
        s.classList.toggle("selected", k === selected);
        s.classList.toggle("target", targets.includes(k));
        s.classList.toggle("cursor", k === cursor);
      });
      undo.disabled = blocked || !game.undoList.length;
      redo.disabled = blocked || !game.redoList.length;
    }

    function click(k: number) {
      if (blocked) return;
      description.hidden = true;
      if (!game.started) {
        game.removeFirst(k);
        ctx.sounds.playFile("core/resource/sounds/smudge.wav");
      } else if (game.canMove(k)) {
        selected = k === selected ? -1 : k;
        ctx.sounds.playFile("core/resource/sounds/scroll.wav");
      } else if (selected >= 0) {
        const m = game.targets(selected).find((t) => t.to === k);
        if (m) return move(m, true);
        selected = -1;
      }
      render();
    }

    /** Moves with the slide animation (GridSlot's moveAnim). */
    function move(m: PegMove, animate: boolean) {
      selected = -1;
      const go = () => {
        game.play(m);
        ctx.sounds.playFile("core/resource/sounds/smudge.wav");
        blocked = false;
        render();
        finish();
      };
      if (!animate) return go();
      blocked = true;
      const p = pegs[m.from]!;
      const a = slots[m.from].getBoundingClientRect();
      const b = slots[m.to].getBoundingClientRect();
      p.style.transition = "translate 300ms ease-in-out";
      p.style.translate = `${b.left - a.left}px ${b.top - a.top}px`;
      window.setTimeout(() => {
        p.style.transition = "";
        p.style.translate = "";
        go();
      }, 300);
    }

    function finish() {
      const s = game.state;
      if (s === "won") {
        blocked = true;
        render();
        ctx.bonus.good(() => ctx.nextLevel(), "flower");
      } else if (s === "lost") ctx.bonus.bad(() => {}, "flower");
    }

    // Dragging a movable peg (mouse or finger) onto a hole.
    function down(e: PointerEvent, k: number) {
      if (blocked || !game.started || !game.canMove(k)) return;
      e.preventDefault();
      dragging = { from: k, peg: pegs[k]!, x0: e.clientX, y0: e.clientY, moved: false };
    }
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - dragging.x0;
      const dy = e.clientY - dragging.y0;
      if (!dragging.moved && Math.hypot(dx, dy) > 5) {
        dragging.moved = true;
        description.hidden = true;
        selected = dragging.from;
        render();
      }
      if (!dragging.moved) return;
      dragging.peg.style.translate = `${dx}px ${dy}px`;
      dragging.peg.classList.add("dragging");
      const t = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.classList.contains("ps-slot")) as HTMLElement | undefined;
      slots.forEach((s) => s.classList.toggle("drop", s === t && s.classList.contains("target")));
    };
    const onUp = (e: PointerEvent) => {
      if (!dragging) return;
      const d = dragging;
      dragging = null;
      d.peg.style.translate = "";
      d.peg.classList.remove("dragging");
      slots.forEach((s) => s.classList.remove("drop"));
      if (!d.moved) return; // a click: handled by the click listener
      const t = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.classList.contains("ps-slot")) as HTMLElement | undefined;
      const m = t ? game.targets(d.from).find((x) => x.to === Number(t.dataset.index)) : undefined;
      if (m) move(m, false);
      else render();
      suppressClick = true;
    };
    let suppressClick = false;
    board.addEventListener("click", (e) => {
      if (suppressClick) {
        suppressClick = false;
        return;
      }
      const s = (e.target as HTMLElement).closest(".ps-slot") as HTMLElement | null;
      if (s) click(Number(s.dataset.index));
    });
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);

    undo.addEventListener("click", () => {
      if (blocked) return;
      selected = -1;
      game.undo();
      render();
    });
    redo.addEventListener("click", () => {
      if (blocked) return;
      selected = -1;
      game.redo();
      render();
      finish();
    });

    return {
      levelCount: BOARDS.length,
      setLevel,
      onSettingsChanged: () => setLevel(level),
      onKey(e) {
        const coords = game.board.coords;
        const dirs: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        if (dirs[e.key]) {
          if (cursor < 0) cursor = game.board.defaultHole;
          else {
            const [x, y] = coords[cursor];
            const [dx, dy] = dirs[e.key];
            for (let s = 1; s < 9; s++) {
              const n = game.at(x + dx * s, y + dy * s);
              if (n >= 0) {
                cursor = n;
                break;
              }
            }
          }
          render();
          return true;
        }
        if ((e.key === " " || e.key === "Enter") && cursor >= 0) {
          click(cursor);
          return true;
        }
        if (e.key === "Backspace" || (e.key === "z" && (e.ctrlKey || e.metaKey))) {
          undo.click();
          return true;
        }
        return false;
      },
      destroy() {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
      },
    };
  },
};
