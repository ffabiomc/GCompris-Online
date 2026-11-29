// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/balancebox/Balancebox.qml: tilt the box
// to roll the ball to the door, avoiding the holes and pressing the
// numbered contacts in order. The box tilts with the arrow keys (held), a
// finger slid in a direction (as upstream's touch area), or the device's
// tilt sensor, taking the position held at the start of a level as level.
// Upstream's level editor and user level sets are not ported.

import "./balancebox.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { Board, keyTilt, STEP_MS, type LevelDef } from "./engine";

type Dir = "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown";

export const balanceboxEngine: Engine = {
  create(ctx: ActivityContext) {
    const res = (f: string) => ctx.asset(`activities/balancebox/resource/${f}`);
    const root = ctx.root;
    root.classList.add("balancebox");
    root.style.backgroundImage = `url("${ctx.asset("activities/maze/resource/maze_bg.svg")}")`;
    const box = el("div", { className: "bb-box" });
    const area = el("div", { className: "bb-area" }, box);
    root.append(area);

    let levels: LevelDef[] = [];
    let level = 0;
    let board: Board | null = null;
    let ballEl: HTMLImageElement | null = null;
    let doorEl: HTMLImageElement | null = null;
    let contactEls: HTMLElement[] = [];
    let tilt = { x: 0, y: 0 };
    let held: Dir | null = null;
    let raf = 0;
    let last = 0;
    let tiltAcc = 0;
    let done = false;
    let length = 0;

    const ready = fetch(res("levels-default.json"))
      .then((r) => r.json())
      .then((d: LevelDef[]) => {
        levels = d;
      });

    function build() {
      if (!levels.length) return;
      const r = area.getBoundingClientRect();
      length = Math.floor(Math.min(r.width, r.height));
      if (!length) return;
      board = new Board(levels[level], length);
      done = false;
      tilt = { x: 0, y: 0 };
      sensorZero = null;
      Object.assign(box.style, { width: `${length}px`, height: `${length}px` });
      const place = (e: HTMLElement, x: number, y: number, w: number, h: number) => Object.assign(e.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
      const parts: HTMLElement[] = [];
      for (const w of board.walls) {
        const e = el("div", { className: "bb-wall" });
        place(e, w.x, w.y, w.w, w.h);
        parts.push(e);
      }
      for (const h of board.holes) {
        const e = el("img", { className: "bb-item", src: res("hole.svg"), alt: "" });
        place(e, h.x, h.y, h.w, h.h);
        parts.push(e);
      }
      contactEls = board.contacts.map((c) => {
        const e = el("div", { className: "bb-contact" }, el("span", { textContent: String(c.label) }));
        e.style.backgroundImage = `url("${res("button-normal.svg")}")`;
        place(e, c.x, c.y, c.w, c.h);
        e.style.fontSize = `${c.w / 2}px`;
        return e;
      });
      parts.push(...contactEls);
      if (board.goal) {
        const g = board.goal;
        doorEl = el("img", { className: "bb-item bb-door", src: res(board.goalUnlocked ? "door.svg" : "door_closed.svg"), alt: "" });
        place(doorEl, g.x - g.w * 0.05, g.y - g.h * 0.05, g.w * 1.1, g.h * 1.1);
        parts.push(doorEl);
      }
      ballEl = el("img", { className: "bb-ball", src: res("ball.svg"), alt: "" });
      ballEl.style.width = ballEl.style.height = `${board.ballSize}px`;
      parts.push(ballEl);
      box.replaceChildren(...parts);
      draw();
    }

    function draw() {
      if (!board || !ballEl) return;
      ballEl.style.transform = `translate(${board.ball.x}px, ${board.ball.y}px)${board.finished ? " scale(0.4)" : ""}`;
      // shadow offset by the tilt, as upstream
      const sx = Math.max(-board.wall, Math.min(board.wall, tilt.y));
      const sy = Math.max(-board.wall, Math.min(board.wall, tilt.x));
      ballEl.style.filter = `drop-shadow(${sx}px ${sy}px 2px rgba(0, 0, 0, 0.45))`;
      if (!sensorActive) box.style.transform = `perspective(${length * 3}px) rotateX(${-tilt.x}deg) rotateY(${tilt.y}deg)`;
      root.dataset.state = JSON.stringify({ x: Math.round(board.ball.x), y: Math.round(board.ball.y), finished: board.finished, last: board.lastContact, tilt });
    }

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(100, now - (last || now));
      last = now;
      if (!board || done) return;
      // keyboardTimer: 0.5° every 20 ms
      if (!sensorActive) {
        tiltAcc += dt;
        while (tiltAcc >= STEP_MS) {
          tiltAcc -= STEP_MS;
          tilt = keyTilt(tilt, held);
        }
      }
      for (const ev of board.step(dt, tilt.x, tilt.y)) {
        if (ev === "contact") ctx.sounds.playFile("core/resource/sounds/scroll.wav");
        else if (ev === "unlocked") {
          ctx.sounds.playFile("core/resource/sounds/win.wav");
          if (doorEl) doorEl.src = res("door.svg");
        } else if (ev === "won" || ev === "lost") {
          done = true;
          ballEl?.classList.add("falling");
          if (ev === "won") ctx.bonus.good(() => ctx.nextLevel(), "flower");
          else ctx.bonus.bad(() => build(), "flower");
        }
      }
      board.contacts.forEach((c, i) => (contactEls[i].style.backgroundImage = `url("${res(c.pressed ? "button-pressed.svg" : "button-normal.svg")}")`));
      draw();
    }

    // ----------------------------------------------------------- inputs
    const keyup = (e: KeyboardEvent) => {
      if (e.key === held) held = null;
    };
    window.addEventListener("keyup", keyup);

    let swipe: { id: number; x: number; y: number } | null = null;
    root.addEventListener("pointerdown", (e) => {
      askSensor();
      swipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    root.addEventListener("pointermove", (e) => {
      if (!swipe || e.pointerId !== swipe.id) return;
      const dx = e.clientX - swipe.x;
      const dy = e.clientY - swipe.y;
      const off = 30;
      if (Math.abs(dx) > off && Math.abs(dx) > Math.abs(dy)) held = dx > 0 ? "ArrowRight" : "ArrowLeft";
      else if (Math.abs(dy) > off && Math.abs(dy) > Math.abs(dx)) held = dy > 0 ? "ArrowDown" : "ArrowUp";
      else return;
      swipe.x = e.clientX;
      swipe.y = e.clientY;
    });
    const release = (e: PointerEvent) => {
      if (swipe && e.pointerId === swipe.id) {
        swipe = null;
        held = null;
      }
    };
    root.addEventListener("pointerup", release);
    root.addEventListener("pointercancel", release);

    // the tilt sensor, relative to how the device was held at the level start
    let sensorActive = false;
    let sensorZero: { b: number; g: number } | null = null;
    const coarse = matchMedia("(pointer: coarse)").matches;
    const orientation = (e: DeviceOrientationEvent) => {
      if (!coarse || e.beta === null || e.gamma === null || !board || done) return;
      if (!sensorZero) sensorZero = { b: e.beta, g: e.gamma };
      const b = e.beta - sensorZero.b;
      const g = e.gamma - sensorZero.g;
      const angle = screen.orientation?.angle ?? 0;
      const [x, y] = angle === 90 ? [-g, b] : angle === 270 ? [g, -b] : angle === 180 ? [-b, -g] : [b, g];
      tilt = { x: Math.max(-90, Math.min(90, x)), y: Math.max(-90, Math.min(90, y)) };
      if (!sensorActive) {
        sensorActive = true;
        box.style.transform = "";
      }
    };
    let asked = false;
    function askSensor() {
      if (asked || !coarse) return;
      asked = true;
      const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
      if (typeof D.requestPermission === "function") void D.requestPermission().catch(() => undefined);
    }
    window.addEventListener("deviceorientation", orientation);

    let size = "";
    const ro = new ResizeObserver(() => {
      const r = area.getBoundingClientRect();
      const k = `${Math.round(r.width)}x${Math.round(r.height)}`;
      if (k === size) return;
      size = k;
      build();
    });
    ro.observe(area);
    raf = requestAnimationFrame(frame);

    return {
      ready,
      get levelCount() {
        return levels.length;
      },
      setLevel(n: number) {
        level = n;
        build();
      },
      onKey(e: KeyboardEvent) {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "ArrowDown") {
          held = e.key;
          return true;
        }
        return false;
      },
      destroy() {
        cancelAnimationFrame(raf);
        ro.disconnect();
        window.removeEventListener("keyup", keyup);
        window.removeEventListener("deviceorientation", orientation);
      },
    };
  },
};
