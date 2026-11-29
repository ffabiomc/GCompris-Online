// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/penalty/Penalty.qml, GoalZone.qml and
// Progress.qml. The arrow keys (← ↑ →) also click the sides of the goal.

import "./penalty.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { DURATIONS, Shot, type Side } from "./engine";

export const penaltyEngine: Engine = {
  create(ctx: ActivityContext) {
    const res = (f: string) => ctx.asset(`activities/penalty/resource/${f}`);
    const root = ctx.root;
    root.classList.add("penalty");
    root.style.backgroundImage = `url("${res("penalty_bg.svg")}")`;

    const field = el("div", { className: "pn-field" });
    const line = el("div", { className: "pn-line" });
    const goal = el("img", { className: "pn-goal", src: res("goal.svg"), alt: "" });
    const player = el("img", { className: "pn-player", src: res("penalty_player.svg"), alt: "" });
    const spot = el("div", { className: "pn-spot" });
    const ball = el("img", { className: "pn-ball", src: res("penalty_ball.svg"), alt: "" });
    const icon = el("img", { className: "pn-icon", src: res("click_icon.svg"), alt: "" });
    const text = el("p", { className: "pn-instruction" });
    const probe = el("div", { className: "pn-probe" });
    const sides: Side[] = ["LEFT", "TOP", "RIGHT"];
    const zones = new Map<Side, { zone: HTMLElement; bar: HTMLElement; fill: HTMLElement; ratio: number; raf: number }>();
    for (const side of sides) {
      const fill = el("div", { className: "pn-fill" });
      const bar = el("div", { className: `pn-bar pn-bar-${side.toLowerCase()}` }, fill);
      const zone = el("button", { type: "button", className: "pn-zone" }, bar);
      zone.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        click(side);
      });
      zones.set(side, { zone, bar, fill, ratio: 0, raf: 0 });
    }
    root.append(probe, field, line, goal, player, ...[...zones.values()].map((z) => z.zone), icon, spot, ball, text);

    let duration = DURATIONS[0];
    let shot = new Shot();
    let toReturn = false;
    let failTimer = 0;
    let anim: Animation | null = null;
    let ballAt = { x: 0, y: 0, s: 1 };
    const boxes: Record<string, { x: number; y: number; w: number; h: number }> = {};

    function place(e: HTMLElement, b: { x: number; y: number; w: number; h: number }) {
      Object.assign(e.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
    }

    function layout() {
      const W = root.clientWidth;
      const H = root.clientHeight;
      if (!W || !H) return;
      const m = Math.max(8, Math.min(W, H) * 0.02);
      const textBottom = text.offsetTop + text.offsetHeight;
      const bottom = H - probe.offsetHeight;
      const gh = Math.max(40, Math.min(H * 0.5 - textBottom - m, (W - 2 * m) * 0.5));
      const g = { x: (W - 2 * gh) / 2, y: H / 2 - gh, w: 2 * gh, h: gh };
      place(goal, g);
      place(field, { x: 0, y: g.y + gh * 0.75, w: W, h: H - g.y - gh * 0.75 });
      place(line, { x: 0, y: g.y + gh * (1 - 0.034), w: W, h: gh * 0.034 });
      const ph = gh * 0.6;
      const pw = (ph * 277.35) / 287.86;
      const p = { x: (W - pw) / 2, y: g.y + gh - ph * 0.8, w: pw, h: ph };
      place(player, p);
      const top = g.y + gh * 0.06;
      boxes.LEFT = { x: g.x + g.w * 0.025, y: top, w: p.x - g.x - g.w * 0.025, h: g.y + gh - top };
      boxes.RIGHT = { x: p.x + pw, y: top, w: g.x + g.w * 0.975 - p.x - pw, h: g.y + gh - top };
      boxes.TOP = { x: p.x, y: top, w: pw, h: p.y - top };
      for (const side of sides) place(zones.get(side)!.zone, boxes[side]);
      const bw = Math.min(100, ph * 0.5);
      const sw = bw * 0.5;
      const sy = bottom - sw * 0.7;
      place(spot, { x: (W - sw) / 2, y: sy, w: sw, h: sw * 0.7 });
      boxes.INITIAL = { x: (W - bw) / 2, y: sy - bw + sw * 0.7 * 0.7, w: bw, h: bw };
      boxes.FAIL = { x: p.x + (pw - bw) / 2, y: p.y + ph / 2, w: bw, h: bw };
      ball.style.width = ball.style.height = `${bw}px`;
      if (!anim) moveBall(shot.state, false);
    }

    /** Where the ball goes for a state (centered in the zone, smaller). */
    function target(state: string) {
      const b = boxes[state];
      const bw = boxes.INITIAL.w;
      if (state === "INITIAL" || state === "FAIL") return { x: b.x, y: b.y, s: state === "FAIL" ? 0.6 : 1 };
      return { x: b.x + (b.w - bw) / 2, y: b.y + (b.h - bw) / 2, s: 0.6 };
    }

    function moveBall(state: string, animate: boolean, done?: () => void) {
      const to = target(state);
      const frame = (p: { x: number; y: number; s: number }) => ({ transform: `translate(${p.x}px, ${p.y}px) scale(${p.s})` });
      anim?.cancel();
      anim = null;
      if (animate) {
        anim = ball.animate([frame(ballAt), frame(to)], { duration: state === "FAIL" ? 1000 : 500, easing: "cubic-bezier(0.25, 0.46, 0.45, 0.94)", fill: "forwards" });
        anim.onfinish = () => {
          anim = null;
          Object.assign(ball.style, frame(to));
          done?.();
        };
      } else Object.assign(ball.style, frame(to));
      ballAt = to;
    }

    function setRatio(side: Side, r: number) {
      const z = zones.get(side)!;
      z.ratio = r;
      z.bar.hidden = r <= 0;
      z.fill.style[side === "TOP" ? "height" : "width"] = `${r * 100}%`;
      z.fill.classList.toggle("full", r >= 1);
    }

    function resetBars() {
      for (const side of sides) {
        cancelAnimationFrame(zones.get(side)!.raf);
        setRatio(side, 0);
      }
    }

    function runBar(side: Side) {
      const z = zones.get(side)!;
      const t0 = performance.now();
      const step = (t: number) => {
        if (!shot.running) return;
        const r = Math.min(1, (t - t0) / duration);
        setRatio(side, r);
        if (r < 1) z.raf = requestAnimationFrame(step);
        else failTimer = window.setTimeout(() => shot.timeout() && kick("FAIL"), 1500);
      };
      z.raf = requestAnimationFrame(step);
    }

    function kick(state: "FAIL" | Side) {
      text.textContent = "";
      moveBall(state, true, () => {
        if (state === "FAIL")
          ctx.bonus.bad(() => {
            resetBars();
            toReturn = true;
            text.textContent = ctx.t("penaltyReset");
          }, "smiley");
        else ctx.bonus.good(() => ctx.nextLevel(), "smiley");
      });
    }

    function click(side: Side) {
      if (toReturn || anim) return;
      const result = shot.click(side, zones.get(side)!.ratio);
      if (result === "start") {
        ctx.sounds.playFile("core/resource/sounds/flip.wav");
        runBar(side);
      } else if (result) {
        ctx.sounds.playFile("core/resource/sounds/brick.wav");
        clearTimeout(failTimer);
        kick(shot.state as Side | "FAIL");
      }
    }

    function reset() {
      clearTimeout(failTimer);
      shot = new Shot();
      toReturn = false;
      resetBars();
      text.textContent = "";
      moveBall("INITIAL", true, () => (text.textContent = ctx.t("penaltyInstruction")));
    }

    ball.addEventListener("click", () => toReturn && reset());

    const ro = new ResizeObserver(layout);
    ro.observe(root);

    return {
      levelCount: DURATIONS.length,
      setLevel(i) {
        duration = DURATIONS[i];
        clearTimeout(failTimer);
        shot = new Shot();
        toReturn = false;
        resetBars();
        text.textContent = ctx.t("penaltyInstruction");
        anim?.cancel();
        anim = null;
        layout();
      },
      onKey(e) {
        const side = ({ ArrowLeft: "LEFT", ArrowUp: "TOP", ArrowRight: "RIGHT" } as Record<string, Side>)[e.key];
        if (side) click(side);
        else if ((e.key === " " || e.key === "Enter") && toReturn) reset();
        else return false;
        return true;
      },
      destroy() {
        ro.disconnect();
        clearTimeout(failTimer);
        resetBars();
        anim?.cancel();
      },
    };
  },
};
