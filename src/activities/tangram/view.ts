// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/tangram/Tangram.qml and RotateMouseArea.qml
// (tangram and baby_tangram): drag the pieces onto the shadow. A selected
// piece shows a rotate handle (drag it around, or tap it for 45°) and, when
// it can be turned over, a flip button.

import "./tangram.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { initialPieces, snap, snapRotation, solved, type TanLevel, type UserPiece } from "./engine";

export const tangramEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.map((f) => (f.data as TanLevel[])[0]);
    const dir = (ctx.info.options.resource as string) ?? "activities/tangram/resource";
    const res = (f: string) => ctx.asset(`${dir}/${f}`);
    const root = ctx.root;
    root.classList.add("tangram");
    const area = el("div", { className: "tg-play" });
    const wrap = el("div", { className: "tg-wrap" }, area);
    root.append(wrap);

    let level: TanLevel;
    let user: UserPiece[] = [];
    let els: HTMLElement[] = [];
    let selected = -1;
    let done = false;
    let z = 0;

    const rotateBtn = el("button", { type: "button", className: "tg-handle tg-rotate" }, el("img", { src: ctx.asset("core/resource/bar_reload.svg"), alt: "" }));
    rotateBtn.setAttribute("aria-label", "⟳");
    const flipBtn = el("button", { type: "button", className: "tg-handle tg-flip" }, el("img", { src: ctx.asset("activities/tangram/resource/tangram/flip.svg"), alt: "" }));
    flipBtn.setAttribute("aria-label", "⇋");

    function setLevel(i: number) {
      level = levels[i];
      user = initialPieces(level);
      selected = -1;
      done = false;
      const targets = level.pieces.map((p, k) => {
        const t = el("img", { className: "tg-target", src: res(`m-${p.img}`), alt: "" });
        place(t, p.x, p.y, p.width, p.height, p.rotation, Boolean(p.flipping));
        t.style.zIndex = String(k);
        return t;
      });
      els = level.pieces.map((p, k) => {
        const e = el("div", { className: "tg-piece" }, el("img", { src: res(p.img), alt: "", draggable: false }));
        e.style.zIndex = String(100 + k);
        e.setAttribute("role", "button");
        e.setAttribute("tabindex", "0");
        e.setAttribute("aria-label", p.img.split("/").pop()!.replace(".svg", ""));
        drag(e, k);
        return e;
      });
      const bg = level.bg ? [el("img", { className: "tg-bg", src: res(level.bg), alt: "" })] : [];
      area.replaceChildren(...bg, ...targets, ...els, rotateBtn, flipBtn);
      render();
    }

    function place(e: HTMLElement, x: number, y: number, w: number, h: number, rot: number, mirror: boolean) {
      Object.assign(e.style, {
        left: `${x * 100}%`,
        top: `${y * 100}%`,
        width: `${w * 100}%`,
        height: `${h * 100}%`,
        transform: `translate(-50%, -50%) rotate(${rot}deg) scaleX(${mirror ? -1 : 1})`,
      });
    }

    function render() {
      level.pieces.forEach((p, k) => {
        const u = user[k];
        place(els[k], u.x, u.y, p.width, p.height, u.rotation, u.mirror);
        els[k].classList.toggle("selected", k === selected);
      });
      const p = level.pieces[selected];
      rotateBtn.hidden = !p || !p.moduloRotation || done;
      flipBtn.hidden = !p || !p.flippable || done;
      if (p) {
        const u = user[selected];
        // Handles next to the piece: rotate on its left, flip below it.
        Object.assign(rotateBtn.style, { left: `${(u.x - p.width / 2) * 100}%`, top: `${u.y * 100}%` });
        Object.assign(flipBtn.style, { left: `${u.x * 100}%`, top: `${(u.y + p.height / 2) * 100}%` });
      }
    }

    function changed() {
      render();
      if (!done && solved(level, user)) {
        done = true;
        selected = -1;
        render();
        ctx.bonus.good(() => ctx.nextLevel(), "flower");
      }
    }

    function select(k: number) {
      selected = k;
      els[k].style.zIndex = String(200 + ++z);
      render();
    }

    function drag(e: HTMLElement, k: number) {
      e.addEventListener("pointerdown", (ev) => {
        if (done) return;
        ev.preventDefault();
        select(k);
        const rect = area.getBoundingClientRect();
        const start = { x: user[k].x, y: user[k].y, px: ev.clientX, py: ev.clientY };
        const move = (m: PointerEvent) => {
          user[k].x = start.x + (m.clientX - start.px) / rect.width;
          user[k].y = start.y + (m.clientY - start.py) / rect.width;
          render();
        };
        const up = () => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
          window.removeEventListener("pointercancel", up);
          [user[k].x, user[k].y] = snap(level, user[k].x, user[k].y);
          changed();
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
        window.addEventListener("pointercancel", up);
      });
      e.addEventListener("dblclick", () => flip());
      e.addEventListener("focus", () => selected !== k && select(k));
    }

    function flip() {
      if (selected < 0 || done || !level.pieces[selected].flippable) return;
      user[selected].mirror = !user[selected].mirror;
      changed();
    }

    function rotate(deg: number) {
      if (selected < 0 || done || !level.pieces[selected].moduloRotation) return;
      user[selected].rotation = snapRotation(user[selected].rotation + deg);
      changed();
    }

    // Rotate handle: drag around the piece's centre, or tap for 45°.
    rotateBtn.addEventListener("pointerdown", (ev) => {
      if (selected < 0) return;
      ev.preventDefault();
      ev.stopPropagation();
      const k = selected;
      const rect = area.getBoundingClientRect();
      const cx = rect.left + user[k].x * rect.width;
      const cy = rect.top + user[k].y * rect.width;
      const angle = (x: number, y: number) => (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
      let prev = angle(ev.clientX, ev.clientY);
      let moved = 0;
      const move = (m: PointerEvent) => {
        const a = angle(m.clientX, m.clientY);
        let d = a - prev;
        if (d > 180) d -= 360;
        if (d < -180) d += 360;
        user[k].rotation += d;
        moved += Math.abs(d);
        prev = a;
        render();
      };
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        if (moved < 5) user[k].rotation += 45;
        user[k].rotation = snapRotation(user[k].rotation);
        changed();
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    });
    flipBtn.addEventListener("click", flip);
    area.addEventListener("pointerdown", (ev) => {
      if (ev.target === area || (ev.target as HTMLElement).classList.contains("tg-target") || (ev.target as HTMLElement).classList.contains("tg-bg")) {
        selected = -1;
        render();
      }
    });

    return {
      get levelCount() {
        return levels.length;
      },
      setLevel,
      onKey(e) {
        if (done) return false;
        if (e.key === "Tab") {
          select((selected + (e.shiftKey ? els.length - 1 : 1) + els.length) % els.length);
          els[selected].focus();
          return true;
        }
        if (selected < 0) return false;
        const step = 0.01;
        const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
        if (moves[e.key]) {
          const u = user[selected];
          [u.x, u.y] = snap(level, u.x + moves[e.key][0], u.y + moves[e.key][1]);
          changed();
          return true;
        }
        if (e.key === "r" || e.key === "R" || e.key === " ") {
          rotate(e.key === "R" ? -45 : 45);
          return true;
        }
        if (e.key === "f" || e.key === "F") {
          flip();
          return true;
        }
        return false;
      },
      destroy() {},
    };
  },
};
