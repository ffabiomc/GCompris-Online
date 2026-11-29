// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/football/Football.qml: press the ball and
// drag behind it to aim; the longer the line, the stronger the kick. Tux
// keeps the goal, bigger at each level. In portrait the field is turned a
// quarter, as upstream, and the pointer is mapped back into it.

import "./football.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { Ball, LEVELS, TICK, TUX_RATIO, tuxHeight, tuxY, type Box } from "./engine";

export const footballEngine: Engine = {
  create(ctx: ActivityContext) {
    const res = (f: string) => ctx.asset(`activities/football/resource/${f}`);
    const root = ctx.root;
    root.classList.add("football");
    const ballEl = el("img", { className: "fb-ball", src: res("ball.svg"), alt: "" });
    const tuxEl = el("img", { className: "fb-tux", src: res("tux_top.svg"), alt: "" });
    const line = el("div", { className: "fb-line" });
    const border = el("div", { className: "fb-border" }, line, tuxEl, ballEl, el("div", { className: "fb-goal" }));
    const field = el("div", { className: "fb-field" }, border);
    field.style.backgroundImage = `url("${res("background.svg")}")`;
    const area = el("div", { className: "fb-area" }, field);
    root.append(area);

    let level = 0;
    let W = 0;
    let H = 0;
    let vertical = false;
    let ball = new Ball(0, 0, 0);
    let tux: Box = { x: 0, y: 0, w: 0, h: 0 };
    let tuxClock = 0;
    let tuxMoving = false;
    let won = false;
    let raf = 0;
    let lastTime = 0;
    let acc = 0;
    let aiming: { id: number; x: number; y: number } | null = null;

    function layout() {
      const aw = area.clientWidth;
      const ah = area.clientHeight;
      if (!aw || !ah) return false;
      vertical = ah > aw;
      const fw = vertical ? ah : aw;
      const fh = vertical ? aw : ah;
      Object.assign(field.style, {
        width: `${fw}px`,
        height: `${fh}px`,
        transform: `translate(-50%, -50%)${vertical ? " rotate(90deg)" : ""}`,
      });
      W = fw * 0.86;
      H = fh * 0.75;
      Object.assign(border.style, { width: `${W}px`, height: `${H}px` });
      return true;
    }

    function reset() {
      if (!layout()) return;
      const size = Math.min(50 * Math.max(1, Math.min(W, H) / 400), H * 0.2);
      ball = new Ball(W * 0.3 - size / 2, (H - size) / 2, size);
      ballEl.style.width = ballEl.style.height = `${size}px`;
      const th = tuxHeight(size, H, level);
      tux = { w: th * TUX_RATIO, h: th, x: W - th * TUX_RATIO, y: (H - th) / 2 };
      Object.assign(tuxEl.style, { width: `${tux.w}px`, height: `${tux.h}px` });
      tuxClock = 0;
      tuxMoving = !won;
      aiming = null;
      line.hidden = true;
      draw();
    }

    function draw() {
      ballEl.style.transform = `translate(${ball.x}px, ${ball.y}px)`;
      tuxEl.style.transform = `translate(${tux.x}px, ${tux.y}px)`;
      border.dataset.state = JSON.stringify({ x: ball.x, y: ball.y, s: ball.size, W, H, tux });
      if (aiming) {
        const cx = ball.x + ball.size / 2;
        const cy = ball.y + ball.size / 2;
        const dx = aiming.x - cx;
        const dy = aiming.y - cy;
        Object.assign(line.style, {
          width: `${Math.hypot(dx, dy)}px`,
          transform: `translate(${cx}px, ${cy}px) rotate(${Math.atan2(dy, dx)}rad)`,
        });
      }
    }

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(200, now - (lastTime || now));
      lastTime = now;
      if (tuxMoving) {
        tuxClock += dt;
        tux.y = tuxY(tuxClock, H, tux.h);
      }
      if (ball.moving) {
        acc += dt;
        while (acc >= TICK && ball.moving) {
          acc -= TICK;
          const r = ball.step(W, H, tux);
          if (r === "bounce") ctx.sounds.playFile("core/resource/sounds/brick.wav");
          else if (r === "goal") {
            won = true;
            tuxMoving = false;
            ctx.bonus.good(() => ctx.nextLevel(), "smiley");
          }
        }
      } else acc = 0;
      draw();
    }

    /** A client point in the border's own (unrotated) coordinates. */
    function toBorder(e: PointerEvent) {
      const r = border.getBoundingClientRect();
      if (!vertical) return { x: e.clientX - r.left, y: e.clientY - r.top };
      // turned 90° clockwise: the field's x runs down the screen, its y runs left
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      return { x: W / 2 + (e.clientY - cy), y: H / 2 - (e.clientX - cx) };
    }

    ballEl.addEventListener("pointerdown", (e) => {
      if (won || aiming) return;
      e.preventDefault();
      ballEl.setPointerCapture(e.pointerId);
      aiming = { id: e.pointerId, ...toBorder(e) };
      line.hidden = false;
      draw();
    });
    ballEl.addEventListener("pointermove", (e) => {
      if (!aiming || e.pointerId !== aiming.id) return;
      Object.assign(aiming, toBorder(e));
    });
    const release = (e: PointerEvent) => {
      if (!aiming || e.pointerId !== aiming.id) return;
      Object.assign(aiming, toBorder(e));
      ball.kick(aiming.x - (ball.x + ball.size / 2), aiming.y - (ball.y + ball.size / 2));
      aiming = null;
      line.hidden = true;
      ctx.sounds.playFile("core/resource/sounds/brick.wav");
    };
    ballEl.addEventListener("pointerup", release);
    ballEl.addEventListener("pointercancel", (e) => {
      if (aiming && e.pointerId === aiming.id) {
        aiming = null;
        line.hidden = true;
      }
    });
    ballEl.addEventListener("dragstart", (e) => e.preventDefault());

    let size = "";
    let resizeTimer = 0;
    const ro = new ResizeObserver(() => {
      const k = `${area.clientWidth}x${area.clientHeight}`;
      if (k === size) return;
      const first = !size;
      size = k;
      clearTimeout(resizeTimer);
      if (first) reset();
      else resizeTimer = window.setTimeout(reset, 100);
    });
    ro.observe(area);
    raf = requestAnimationFrame(frame);

    return {
      levelCount: LEVELS,
      setLevel(n: number) {
        level = n;
        won = false;
        reset();
      },
      destroy() {
        cancelAnimationFrame(raf);
        clearTimeout(resizeTimer);
        ro.disconnect();
      },
    };
  },
};
