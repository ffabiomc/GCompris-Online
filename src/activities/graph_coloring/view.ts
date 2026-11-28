// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/graph-coloring/GraphColoring.qml and
// Node.qml: click a node to choose its colour (or shape) in the chooser;
// linked nodes of the same colour turn red.

import "./graph_coloring.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { GRAPHS, LEVELS } from "./data";
import { COLORS, SYMBOLS, errors, solved } from "./engine";

const SVG = "http://www.w3.org/2000/svg";

export const graphColoringEngine: Engine = {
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
    root.classList.add("graph-coloring");
    root.style.backgroundImage = `url("${ctx.asset("activities/tic_tac_toe/resource/background.svg")}")`;

    const lines = document.createElementNS(SVG, "svg");
    lines.classList.add("gc2-edges");
    lines.setAttribute("viewBox", "0 0 100 100");
    lines.setAttribute("preserveAspectRatio", "none");
    const board = el("div", { className: "gc2-board" });
    const chooser = el("div", { className: "gc2-chooser" });
    chooser.hidden = true;
    board.append(lines);
    root.append(el("div", { className: "gc2-area" }, board), chooser);

    let level = 0;
    let colors: number[] = [];
    let count = 3;
    let nodes: HTMLButtonElement[] = [];
    let edges: SVGLineElement[] = [];
    let blocked = false;
    let cursor = -1;
    let chooserFor = -1;
    let chooserCursor = 0;

    const graph = () => GRAPHS[LEVELS[level].graph];
    const shapes = () => Number(ctx.settings.mode ?? 1) === 2;

    function paint(target: HTMLElement, c: number) {
      target.replaceChildren();
      target.style.background = "";
      if (c < 0) return;
      if (shapes()) target.append(el("img", { src: ctx.asset(`activities/graph-coloring/resource/shapes/${SYMBOLS[c]}.svg`), alt: "" }));
      else target.style.background = COLORS[c];
    }

    function setLevel(i: number) {
      level = i;
      const g = graph();
      count = g.minColor + LEVELS[i].extraColor;
      colors = g.nodePositions.map(() => -1);
      blocked = false;
      cursor = -1;
      closeChooser();
      // Node positions in 0…1, inside a margin so nodes stay inside.
      const at = ([x, y]: [number, number]) => [8 + x * 84, 8 + y * 84];
      edges = g.edgeList.map(([a, b]) => {
        const l = document.createElementNS(SVG, "line");
        const [x1, y1] = at(g.nodePositions[a]);
        const [x2, y2] = at(g.nodePositions[b]);
        l.setAttribute("x1", String(x1));
        l.setAttribute("y1", String(y1));
        l.setAttribute("x2", String(x2));
        l.setAttribute("y2", String(y2));
        return l;
      });
      lines.replaceChildren(...edges);
      board.querySelectorAll(".gc2-node").forEach((n) => n.remove());
      nodes = g.nodePositions.map((p, k) => {
        const [x, y] = at(p);
        const b = el("button", { type: "button", className: "gc2-node" }, el("span", { className: "gc2-fill" }));
        b.style.left = `${x}%`;
        b.style.top = `${y}%`;
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          openChooser(k);
        });
        board.append(b);
        return b;
      });
      render();
    }

    function render() {
      const err = errors(graph(), colors);
      nodes.forEach((b, k) => {
        paint(b.firstElementChild as HTMLElement, colors[k]);
        b.classList.toggle("error", err.nodes.has(k));
        b.classList.toggle("cursor", k === cursor);
        b.disabled = blocked;
      });
      edges.forEach((l, k) => l.classList.toggle("error", err.edges.has(k)));
    }

    function openChooser(k: number) {
      if (blocked) return;
      chooserFor = k;
      chooserCursor = Math.max(0, colors[k]);
      chooser.replaceChildren(
        ...Array.from({ length: count }, (_, c) => {
          const b = el("button", { type: "button", className: "gc2-choice" }, el("span", { className: "gc2-fill" }));
          paint(b.firstElementChild as HTMLElement, c);
          b.classList.toggle("selected", c === colors[k]);
          b.addEventListener("click", (e) => {
            e.stopPropagation();
            choose(c);
          });
          return b;
        }),
      );
      chooser.hidden = false;
      const r = nodes[k].getBoundingClientRect();
      const host = root.getBoundingClientRect();
      const w = chooser.offsetWidth;
      const h = chooser.offsetHeight;
      chooser.style.left = `${Math.min(Math.max(4, r.right - host.left + 6), host.width - w - 4)}px`;
      chooser.style.top = `${Math.min(Math.max(4, r.top - host.top), host.height - h - 4)}px`;
      highlightChoice();
    }

    function highlightChoice() {
      [...chooser.children].forEach((b, c) => b.classList.toggle("cursor", root.classList.contains("keyboard") && c === chooserCursor));
    }

    function closeChooser() {
      chooser.hidden = true;
      chooserFor = -1;
    }

    function choose(c: number) {
      const k = chooserFor;
      closeChooser();
      if (k < 0) return;
      colors[k] = c;
      ctx.sounds.playFile("core/resource/sounds/smudge.wav");
      render();
      if (solved(graph(), colors)) {
        blocked = true;
        render();
        ctx.bonus.good(() => ctx.nextLevel(), "lion");
      }
    }

    root.addEventListener("click", () => closeChooser());

    return {
      levelCount: LEVELS.length,
      setLevel,
      onSettingsChanged: render,
      onKey(e) {
        if (blocked) return false;
        root.classList.add("keyboard");
        if (chooserFor >= 0) {
          if (e.key === "ArrowRight" || e.key === "ArrowDown") chooserCursor = (chooserCursor + 1) % count;
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") chooserCursor = (chooserCursor - 1 + count) % count;
          else if (e.key === " " || e.key === "Enter") {
            choose(chooserCursor);
            return true;
          } else if (e.key === "Escape") {
            closeChooser();
            return true;
          } else return false;
          highlightChoice();
          return true;
        }
        if (e.key === "ArrowRight" || e.key === "ArrowDown") cursor = (cursor + 1) % nodes.length;
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") cursor = (cursor - 1 + nodes.length) % nodes.length;
        else if ((e.key === " " || e.key === "Enter") && cursor >= 0) {
          openChooser(cursor);
          return true;
        } else return false;
        render();
        return true;
      },
      destroy() {},
    };
  },
};
