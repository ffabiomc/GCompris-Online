// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/programmingMaze/ProgrammingMaze.qml and its
// code areas: build a program from the instructions (move forward, turn
// left, turn right, and on later levels a procedure or a loop) to lead Tux
// to the fish, then run it. In a code area, a tap selects an instruction
// to replace it with the next one chosen (as upstream); a selected one also
// shows a button to delete it. Instructions can be dragged to reorder them,
// or out of their area to delete them, as upstream.

import "./programmingMaze.css";
import { el } from "../../core/core";
import { showTutorial } from "../../core/tutorial";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { CALL_PROCEDURE, EXECUTE_LOOPS, gridSize, MAX_LOOPS, MIN_LOOPS, run, type Instruction, type MazeLevel, type Step } from "./engine";

type Area = "main" | "sub";

export const programmingMazeEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as MazeLevel[]);
    const icon = (name: string) => ctx.asset(`activities/programmingMaze/resource/${name}.svg`);
    const root = ctx.root;
    root.classList.add("programming-maze");
    root.style.backgroundImage = `url("${icon("background-pm")}")`;
    const { cols, rows } = gridSize(levels);

    // ------------------------------------------------------------- maze
    const tiles = el("div", { className: "pm-tiles" });
    const fish = el("img", { className: "pm-fish", src: ctx.asset("activities/reversecount/resource/fish-blue.svg"), alt: "" });
    const tux = el("img", { className: "pm-tux", src: ctx.asset("activities/maze/resource/tux_top_south.svg"), alt: "" });
    const board = el("div", { className: "pm-board" }, tiles, fish, tux);
    board.style.setProperty("--cols", String(cols));
    board.style.setProperty("--rows", String(rows));
    const maze = el("div", { className: "pm-maze" }, board);

    // ---------------------------------------------------- instruction area
    const palette = el("div", { className: "pm-palette" });
    const constraint = el("div", { className: "pm-constraint" });
    const runButton = el("button", { type: "button", className: "pm-run" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    runButton.setAttribute("aria-label", "OK");
    const reloadButton = el("button", { type: "button", className: "pm-run small" }, el("img", { src: ctx.asset("core/resource/bar_reload.svg"), alt: "" }));
    reloadButton.setAttribute("aria-label", "↻");
    const left = el(
      "div",
      { className: "pm-left" },
      maze,
      el("div", { className: "pm-header static", textContent: ctx.t("pmChoose") }),
      palette,
      el("div", { className: "pm-row" }, constraint, reloadButton, runButton),
    );

    // ---------------------------------------------------------- code areas
    const mainHeader = el("button", { type: "button", className: "pm-header", textContent: ctx.t("pmMain") });
    const mainArea = el("div", { className: "pm-code" });
    const subLabel = el("span");
    const subIcon = el("img", { alt: "" });
    const subHeader = el("button", { type: "button", className: "pm-header" }, subLabel, subIcon);
    const loopValue = el("span", { className: "pm-loop-value" });
    const minus = el("button", { type: "button", className: "pm-loop-button", textContent: "−" });
    const plus = el("button", { type: "button", className: "pm-loop-button", textContent: "+" });
    const loopRow = el("div", { className: "pm-loop" }, minus, loopValue, plus);
    const subArea = el("div", { className: "pm-code" });
    const subBox = el("div", { className: "pm-sub" }, subHeader, loopRow, subArea);
    const right = el("div", { className: "pm-right" }, mainHeader, mainArea, subBox);
    root.append(left, right);

    let level = 0;
    let def: MazeLevel;
    let code: Record<Area, Instruction[]> = { main: [], sub: [] };
    let active: Area = "main";
    let editing: { area: Area; index: number } | null = null;
    let loops = MIN_LOOPS;
    let running = false;
    let dead = false;
    let timers: number[] = [];
    let tuxAngle = 270;
    let tutorial: ReturnType<typeof showTutorial> | null = null;
    let shownProcedure = false;
    let shownLoop = false;
    let shownMain = false;

    const hasProc = () => def.instructions.includes(CALL_PROCEDURE);
    const hasLoop = () => def.instructions.includes(EXECUTE_LOOPS);
    const count = () => code.main.length + code.sub.length;

    // ------------------------------------------------------------ rendering
    function placeTux(x: number, y: number, angle: number, ms: number) {
      tux.style.transitionDuration = `${ms}ms`;
      tux.style.left = `${(x / cols) * 100}%`;
      tux.style.top = `${(y / rows) * 100}%`;
      tux.style.rotate = `${angle}deg`;
      tuxAngle = angle;
      board.dataset.tux = `${x},${y},${((angle % 360) + 360) % 360}`;
    }

    function renderMaze() {
      tiles.replaceChildren(
        ...def.map.map((t) => {
          const e = el("img", { className: "pm-tile", src: ctx.asset("activities/reversecount/resource/ice-block.svg"), alt: "" });
          e.style.left = `${(t.x / cols) * 100}%`;
          e.style.top = `${(t.y / rows) * 100}%`;
          return e;
        }),
      );
      fish.style.left = `${(def.fish.x / cols) * 100}%`;
      fish.style.top = `${(def.fish.y / rows) * 100}%`;
    }

    function renderPalette() {
      palette.replaceChildren(
        ...def.instructions.map((name) => {
          const b = el("button", { type: "button", className: "pm-instruction" }, el("img", { src: icon(name), alt: "" }));
          b.setAttribute("aria-label", name);
          b.addEventListener("click", () => choose(name, b));
          return b;
        }),
      );
    }

    function renderCode() {
      for (const area of ["main", "sub"] as Area[]) {
        const box = area === "main" ? mainArea : subArea;
        box.replaceChildren(
          ...code[area].map((name, i) => {
            const cell = el("div", { className: "pm-cell" }, el("img", { src: icon(name), alt: "" }));
            cell.dataset.index = String(i);
            if (editing && editing.area === area && editing.index === i) {
              cell.classList.add("editing");
              const del = el("button", { type: "button", className: "pm-delete", textContent: "✕" });
              del.setAttribute("aria-label", "✕");
              del.addEventListener("pointerdown", (e) => e.stopPropagation());
              del.addEventListener("click", (e) => {
                e.stopPropagation();
                remove(area, i);
              });
              cell.append(del);
            }
            cell.addEventListener("pointerdown", (e) => startDrag(e, area, i, cell));
            return cell;
          }),
        );
        box.dataset.code = code[area].join(",");
      }
      mainHeader.classList.toggle("active", active === "main");
      subHeader.classList.toggle("active", active === "sub");
      mainArea.classList.toggle("active", active === "main");
      subArea.classList.toggle("active", active === "sub");
      loopValue.textContent = String(loops);
      constraint.textContent = ctx.t("pmConstraint").replace("%1", String(def.maxNumberOfInstructions));
      palette.classList.toggle("full", count() >= def.maxNumberOfInstructions && !editing);
    }

    function highlight(step: Step | null) {
      for (const c of root.querySelectorAll(".pm-cell.current")) c.classList.remove("current");
      if (!step) return;
      mainArea.children[step.mainIndex]?.classList.add("current");
      if (step.area === "sub") subArea.children[step.index]?.classList.add("current");
    }

    // -------------------------------------------------------------- editing
    function choose(name: Instruction, button: HTMLElement) {
      if (running || tutorial) return;
      button.classList.remove("clicked");
      void button.offsetWidth;
      button.classList.add("clicked");
      const sub = name === CALL_PROCEDURE || name === EXECUTE_LOOPS;
      if (editing) {
        if (editing.area === "sub" && sub) return;
        code[editing.area][editing.index] = name;
        editing = null;
      } else {
        if (count() >= def.maxNumberOfInstructions) return;
        if (active === "sub" && sub) return;
        code[active].push(name);
      }
      renderCode();
    }

    function remove(area: Area, i: number) {
      code[area].splice(i, 1);
      editing = null;
      renderCode();
    }

    let drag: { id: number; area: Area; index: number; ghost: HTMLElement | null; sx: number; sy: number; cell: HTMLElement } | null = null;
    function startDrag(e: PointerEvent, area: Area, index: number, cell: HTMLElement) {
      if (running || tutorial || drag) return;
      e.preventDefault();
      drag = { id: e.pointerId, area, index, ghost: null, sx: e.clientX, sy: e.clientY, cell };
    }
    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.ghost) {
        if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 8) return;
        const r = drag.cell.getBoundingClientRect();
        drag.ghost = el("img", { className: "pm-ghost", src: icon(code[drag.area][drag.index]), alt: "" });
        drag.ghost.style.width = `${r.width}px`;
        document.body.append(drag.ghost);
        drag.cell.classList.add("dragging");
      }
      drag.ghost.style.transform = `translate(${e.clientX - drag.ghost.offsetWidth / 2}px, ${e.clientY - drag.ghost.offsetHeight / 2}px)`;
    };
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      if (!d.ghost) {
        // a tap: select for editing, or deselect
        editing = editing && editing.area === d.area && editing.index === d.index ? null : { area: d.area, index: d.index };
        active = d.area;
        renderCode();
        return;
      }
      d.ghost.remove();
      const box = d.area === "main" ? mainArea : subArea;
      const r = box.getBoundingClientRect();
      editing = null;
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) remove(d.area, d.index);
      else {
        // the cell under the pointer, or the end of the list
        const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>(".pm-cell");
        const list = code[d.area];
        const [item] = list.splice(d.index, 1);
        let to = target && box.contains(target) ? Number(target.dataset.index) : list.length;
        if (to > list.length) to = list.length;
        list.splice(to, 0, item);
        renderCode();
      }
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);

    mainHeader.addEventListener("click", () => {
      if (running) return;
      active = "main";
      renderCode();
    });
    subHeader.addEventListener("click", () => {
      if (running) return;
      active = "sub";
      renderCode();
    });
    const setLoops = (d: number) => {
      if (running) return;
      loops = loops + d > MAX_LOOPS ? MIN_LOOPS : loops + d < MIN_LOOPS ? MAX_LOOPS : loops + d;
      renderCode();
    };
    minus.addEventListener("click", () => setLoops(-1));
    plus.addEventListener("click", () => setLoops(1));

    // --------------------------------------------------------------- running
    function clearTimers() {
      timers.forEach(clearTimeout);
      timers = [];
    }

    function resetTux() {
      clearTimers();
      running = false;
      dead = false;
      placeTux(def.map[0].x, def.map[0].y, 270, 0);
      highlight(null);
      root.classList.remove("running");
    }

    function runCode() {
      if (running || tutorial) return;
      if (dead) {
        resetTux();
        return;
      }
      if (!code.main.length) return;
      editing = null;
      renderCode();
      running = true;
      root.classList.add("running");
      const trace = run(def, code.main, code.sub, loops);
      let t = 0;
      let angle = tuxAngle;
      for (const s of trace.steps) {
        const ms = s.kind === "move" ? 2000 : 1000;
        // turn the shortest way, as RotationAnimation.Shortest
        angle += ((((s.angle - angle) % 360) + 540) % 360) - 180;
        const a = angle;
        timers.push(
          window.setTimeout(() => {
            highlight(s);
            placeTux(s.x, s.y, a, ms * 0.9);
          }, t),
        );
        t += ms;
      }
      timers.push(
        window.setTimeout(() => {
          highlight(null);
          if (trace.result === "win") ctx.bonus.good(() => ctx.nextLevel(), "tux");
          else {
            dead = true;
            ctx.sounds.playFile("core/resource/sounds/brick.wav");
            ctx.bonus.bad(() => resetTux(), "tux");
          }
        }, t),
      );
    }
    runButton.addEventListener("click", runCode);
    reloadButton.addEventListener("click", () => {
      if (tutorial) return;
      resetTux();
      code = { main: [], sub: [] };
      editing = null;
      loops = MIN_LOOPS;
      renderCode();
    });

    // -------------------------------------------------------------- levels
    function tutorialFor(): { text: string; rich: boolean }[] | null {
      const t = (k: string) => ctx.t(k);
      if (hasLoop()) {
        if (shownLoop) return null;
        shownLoop = true;
        return [{ text: `<b>${t("pmT4a")}</b><br>${t("pmT4b")}<ul><li>${t("pmT4c")}</li></ul>`, rich: true }];
      }
      if (hasProc()) {
        if (shownProcedure) return null;
        shownProcedure = true;
        return [{ text: `<b>${t("pmT3a")}</b><br>${t("pmT3b")}<ul><li>${t("pmT3c")}</li></ul>`, rich: true }];
      }
      if (shownMain) return null;
      shownMain = true;
      return [
        { text: `<b>${t("pmT1a")}</b><br>${t("pmT1b")}<ul><li>${t("pmT1c")}</li><li>${t("pmT1d")}</li><li>${t("pmT1e")}</li></ul>`, rich: true },
        { text: `<b>${t("pmT2a")}</b><br>${t("pmT2b")}<ul><li>${t("pmT2c")}</li><li>${t("pmT2d")}</li></ul>`, rich: true },
      ];
    }

    function startLevel() {
      def = levels[level];
      code = { main: [], sub: [] };
      editing = null;
      active = "main";
      loops = MIN_LOOPS;
      subBox.hidden = !hasProc() && !hasLoop();
      loopRow.hidden = !hasLoop();
      subLabel.textContent = `${ctx.t(hasProc() ? "pmProcedure" : "pmLoop")} `;
      subIcon.src = icon(hasProc() ? CALL_PROCEDURE : EXECUTE_LOOPS);
      renderMaze();
      renderPalette();
      renderCode();
      resetTux();
      tutorial?.close();
      tutorial = null;
      const steps = tutorialFor();
      if (steps) tutorial = showTutorial(ctx, steps, () => (tutorial = null), true);
    }

    return {
      levelCount: levels.length,
      setLevel(n: number) {
        level = n;
        startLevel();
      },
      onKey(e: KeyboardEvent) {
        if (tutorial) return tutorial.key(e);
        if (e.key === "Enter") {
          runCode();
          return true;
        }
        if ((e.key === "Delete" || e.key === "Backspace") && editing && !running) {
          remove(editing.area, editing.index);
          return true;
        }
        if (e.key === "Tab" && !subBox.hidden && !running) {
          active = active === "main" ? "sub" : "main";
          renderCode();
          return true;
        }
        if (!loopRow.hidden && active === "sub" && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
          setLoops(e.key === "ArrowUp" ? 1 : -1);
          return true;
        }
        return false;
      },
      destroy() {
        clearTimers();
        tutorial?.close();
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
      },
    };
  },
};
