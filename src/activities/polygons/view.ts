// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/polygons/Polygons.qml: place points on the
// grid, close the shape on its first or last point, drag a point to move
// it, double click (or double tap) to delete it. Tutorial mode asks for a
// polygon at each level after an introduction; free mode only draws.

import "./polygons.css";
import { el } from "../../core/core";
import { showTutorial } from "../../core/tutorial";
import type { ActivityContext, Engine } from "../../core/types";
import { LEVELS, Shape } from "./engine";

const TUTORIAL = 1;
const FREE = 2;

export const polygonsEngine: Engine = {
  settings: () => [
    {
      type: "choice",
      key: "mode",
      label: "pgC2",
      default: TUTORIAL,
      choices: [
        { value: TUTORIAL, label: "pgC0" },
        { value: FREE, label: "pgC1" },
      ],
    },
  ],
  create(ctx: ActivityContext) {
    const root = ctx.root;
    root.classList.add("polygons");
    const tutorialMode = () => (ctx.settings.mode ?? TUTORIAL) === TUTORIAL;

    const instruction = el("p", { className: "pg-instruction" });
    const canvas = el("canvas", { className: "pg-canvas" });
    const dots = el("div", { className: "pg-dots" });
    const cursor = el("div", { className: "pg-cursor" }, el("span"));
    const board = el("div", { className: "pg-board" }, canvas, dots, cursor);
    const box = el("div", { className: "pg-box" }, board);
    const tool = (icon: string, label: string) => {
      const b = el("button", { type: "button", className: "pg-tool" }, el("img", { src: ctx.asset(`core/resource/${icon}`), alt: "" }));
      b.setAttribute("aria-label", label);
      return b;
    };
    const reload = tool("bar_reload.svg", "reload");
    const ok = tool("bar_ok.svg", ctx.t("ok"));
    root.append(instruction, box, el("div", { className: "pg-tools" }, reload, ok));
    const g = canvas.getContext("2d")!;

    let level = 0;
    let shape = new Shape();
    let step = 40;
    let blocked = false;
    let keyboard = false;
    let kx = 0;
    let ky = 0;
    let selected = -1;
    let intro: ReturnType<typeof showTutorial> | null = null;

    function layout() {
      const size = Math.min(box.clientWidth, box.clientHeight);
      step = Math.max(10, Math.floor(size / 10));
      const px = step * 10;
      board.style.width = board.style.height = `${px}px`;
      board.style.setProperty("--step", `${step}px`);
      const dpr = window.devicePixelRatio || 1;
      canvas.width = canvas.height = px * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      render();
    }
    const ro = new ResizeObserver(layout);
    ro.observe(box);

    function render() {
      const px = step * 10;
      g.clearRect(0, 0, px, px);
      g.strokeStyle = "#b3b3b3";
      g.lineWidth = 1;
      g.beginPath();
      for (let i = 1; i < 10; i++) {
        g.moveTo(0, step * i + 0.5);
        g.lineTo(px, step * i + 0.5);
        g.moveTo(step * i + 0.5, 0);
        g.lineTo(step * i + 0.5, px);
      }
      g.stroke();
      const p = shape.points;
      if (p.length) {
        g.beginPath();
        g.moveTo(p[0].x * step, p[0].y * step);
        for (const q of p.slice(1)) g.lineTo(q.x * step, q.y * step);
        g.strokeStyle = "#10721d";
        g.lineWidth = Math.max(3, step * 0.08);
        g.lineJoin = "round";
        g.stroke();
      }
      dots.replaceChildren(
        ...p.map((q, i) => {
          const d = el("span", { className: "pg-dot" });
          const last = i === p.length - 1 && !shape.closed;
          d.classList.toggle("last", last);
          d.hidden = i === 0 && shape.closed;
          d.style.left = `${q.x * step}px`;
          d.style.top = `${q.y * step}px`;
          return d;
        }),
      );
      cursor.hidden = !keyboard;
      cursor.classList.toggle("selected", selected !== -1);
      cursor.style.left = `${kx * step}px`;
      cursor.style.top = `${ky * step}px`;
      ok.hidden = !(tutorialMode() && shape.closed);
      ok.disabled = blocked;
    }

    function setLevel(i: number) {
      level = i;
      shape = new Shape();
      keyboard = false;
      selected = -1;
      kx = ky = 0;
      blocked = false;
      intro?.close();
      intro = null;
      const tutorial = tutorialMode();
      instruction.hidden = !tutorial;
      if (tutorial) {
        const l = LEVELS[i];
        instruction.textContent = ctx.t(l.instruction);
        const image = () => el("img", { className: "pg-intro-image", src: ctx.asset(`activities/polygons/resource/${l.image}.svg`), alt: "" });
        intro = showTutorial(ctx, l.intro.map((k) => ({ text: ctx.t(k), content: image })), () => (intro = null), true);
      }
      layout();
    }

    // Pointer: tap the grid to add a point, the first / last point to close,
    // drag a point to move it, double tap a point to delete it.
    let press: { id: number; index: number; moved: boolean } | null = null;
    let lastTap = { index: -1, time: 0 };
    const gridPos = (e: PointerEvent) => {
      const r = board.getBoundingClientRect();
      return { x: Math.min(10, Math.max(0, Math.round((e.clientX - r.left) / step))), y: Math.min(10, Math.max(0, Math.round((e.clientY - r.top) / step))), fx: (e.clientX - r.left) / step, fy: (e.clientY - r.top) / step };
    };
    const pointAt = (fx: number, fy: number) => {
      // The points are drawn as circles of one grid step; the last ones are on top.
      for (let i = shape.points.length - 1; i >= 0; i--) {
        if (i === 0 && shape.closed) continue;
        const p = shape.points[i];
        if (Math.hypot(p.x - fx, p.y - fy) <= 0.5) return i;
      }
      return -1;
    };
    board.addEventListener("pointerdown", (e) => {
      if (blocked || intro || press) return;
      e.preventDefault();
      board.setPointerCapture(e.pointerId);
      keyboard = false;
      selected = -1;
      const { fx, fy } = gridPos(e);
      press = { id: e.pointerId, index: pointAt(fx, fy), moved: false };
    });
    board.addEventListener("pointermove", (e) => {
      if (!press || e.pointerId !== press.id || press.index < 0) return;
      const { x, y } = gridPos(e);
      const p = shape.points[press.index];
      if (p.x === x && p.y === y) return;
      press.moved = true;
      shape.move(press.index, x, y);
      render();
    });
    const release = (e: PointerEvent) => {
      if (!press || e.pointerId !== press.id) return;
      const { index, moved } = press;
      press = null;
      const { x, y } = gridPos(e);
      [kx, ky] = index >= 0 ? [shape.points[index].x, shape.points[index].y] : [x, y];
      if (moved || e.type === "pointercancel") {
        render();
        return;
      }
      const now = performance.now();
      if (index >= 0 && lastTap.index === index && now - lastTap.time < 400) {
        shape.remove(index);
        lastTap = { index: -1, time: 0 };
      } else if (index >= 0) {
        lastTap = { index, time: now };
        if (!shape.closed && shape.points.length > 2 && (index === 0 || index === shape.points.length - 1)) shape.close();
      } else if (!shape.closed) {
        shape.add(x, y);
        lastTap = { index: shape.points.length - 1, time: now };
      }
      render();
    };
    board.addEventListener("pointerup", release);
    board.addEventListener("pointercancel", release);

    function check() {
      if (blocked || !shape.closed || !tutorialMode()) return;
      blocked = true;
      render();
      if (LEVELS[level].validate(shape)) ctx.bonus.good(() => ctx.nextLevel(), "lion");
      else
        ctx.bonus.bad(() => {
          blocked = false;
          render();
        }, "lion");
    }
    ok.addEventListener("click", check);
    reload.addEventListener("click", () => {
      shape = new Shape();
      keyboard = false;
      selected = -1;
      render();
    });

    /** keyboardCreatePoint */
    function keyboardPoint() {
      if (shape.closed) return;
      const i = shape.indexAt(kx, ky);
      if (i === -1) shape.add(kx, ky);
      else if (shape.points.length > 2 && (i === 0 || i === shape.points.length - 1)) shape.close();
    }

    return {
      get levelCount() {
        return tutorialMode() ? LEVELS.length : 1;
      },
      setLevel,
      onSettingsChanged() {
        setLevel(tutorialMode() ? level : 0);
      },
      onKey(e) {
        if (intro) return intro.key(e);
        if (blocked) return false;
        if (e.key === "Enter") {
          if (tutorialMode() && shape.closed) check();
          else if (keyboard) keyboardPoint();
          else keyboard = true;
          render();
          return true;
        }
        if (!keyboard) {
          if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " ", "Tab", "Delete"].includes(e.key)) return false;
          keyboard = true;
          render();
          return true;
        }
        const moveTo = (x: number, y: number) => {
          kx = (x + 11) % 11;
          ky = (y + 11) % 11;
          if (selected !== -1) shape.move(selected, kx, ky);
        };
        if (e.key === "ArrowLeft") moveTo(kx - 1, ky);
        else if (e.key === "ArrowRight") moveTo(kx + 1, ky);
        else if (e.key === "ArrowUp") moveTo(kx, ky - 1);
        else if (e.key === "ArrowDown") moveTo(kx, ky + 1);
        else if (e.key === " ") selected = selected !== -1 ? -1 : shape.indexAt(kx, ky);
        else if (e.key === "Tab") {
          if (!shape.points.length) return true;
          selected++;
          if (selected >= shape.points.length) selected = shape.closed ? 1 : 0;
          ({ x: kx, y: ky } = shape.points[selected]);
        } else if (e.key === "Delete" && selected !== -1) {
          shape.remove(selected);
          selected = -1;
        } else return false;
        render();
        return true;
      },
      destroy() {
        ro.disconnect();
      },
    };
  },
};
