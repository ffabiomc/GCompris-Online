// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/baby_mouse/Baby_mouse.qml: the duck follows
// the mouse (or the finger dragged anywhere, or the arrows held down, or the
// arrow keys); a click on a small duck makes it spin and sing, a click in the
// area leaves an orange dot.

import "./baby_mouse.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { arrowScales, clamp, DUCKS, TOLERANCE, type Scales } from "./engine";

type Dir = keyof Scales;

export const babyMouseEngine: Engine = {
  create(ctx: ActivityContext) {
    const colors = (f: string) => ctx.asset(`activities/colors/resource/${f}`);
    const root = ctx.root;
    root.classList.add("baby-mouse");
    root.style.backgroundImage = `url("${colors("background.svg")}")`;

    const ducks = DUCKS.map((d) => {
      const img = el("img", { className: "bm-duck", src: colors(`${d.image}.svg`), alt: "" });
      return { img, sound: d.sound };
    });
    const mainDuck = el("img", { className: "bm-main-duck", src: colors("blue_duck.svg"), alt: "" });
    const dot = el("div", { className: "bm-dot" });
    dot.hidden = true;
    const area = el("div", { className: "bm-area" }, mainDuck);
    const arrows = {} as Record<Dir, HTMLElement>;
    const rotations: Record<Dir, number> = { up: -90, right: 0, down: 90, left: 180 };
    for (const d of Object.keys(rotations) as Dir[]) {
      arrows[d] = el("img", { className: `bm-arrow bm-${d}`, src: ctx.asset("activities/baby_mouse/resource/arrow.svg"), alt: "" });
      arrows[d].style.rotate = `${rotations[d]}deg`;
    }
    const arrowsBox = el("div", { className: "bm-arrows" }, ...Object.values(arrows));
    root.append(el("div", { className: "bm-ducks" }, ...ducks.map((d) => d.img)), arrowsBox, area, dot);

    let x = 0;
    let y = 0;
    let resetTimer = 0;
    let holdTimer = 0;
    let press: { id: number; x: number; y: number; lastX: number; lastY: number; arrow: boolean } | null = null;
    let hover: { x: number; y: number } | null = null;

    const limits = () => ({ w: area.clientWidth - mainDuck.offsetWidth, h: area.clientHeight - mainDuck.offsetHeight });
    function place() {
      mainDuck.style.translate = `${x}px ${y}px`;
    }
    function center() {
      const l = limits();
      x = clamp(area.clientWidth / 2, l.w);
      y = clamp(area.clientHeight / 2, l.h);
      place();
      dot.hidden = true;
    }
    function showScales(s: Scales) {
      for (const d of Object.keys(arrows) as Dir[]) arrows[d].style.scale = String(s[d]);
    }
    function move(dx: number, dy: number) {
      const l = limits();
      const nx = clamp(x + dx, l.w);
      const ny = clamp(y + dy, l.h);
      showScales(arrowScales(nx - x, ny - y));
      x = nx;
      y = ny;
      place();
      clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => showScales(arrowScales(0, 0)), 200);
    }
    const step: Record<Dir, [number, number]> = { up: [0, -5], down: [0, 5], left: [-5, 0], right: [5, 0] };

    root.addEventListener("pointerdown", (e) => {
      if (press || (e.target as HTMLElement).closest(".bar")) return;
      const arrow = (Object.keys(arrows) as Dir[]).find((d) => e.target === arrows[d]);
      press = { id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, arrow: Boolean(arrow) };
      root.setPointerCapture(e.pointerId);
      if (arrow) {
        const [dx, dy] = step[arrow];
        const tick = () => move(dx, dy);
        tick();
        holdTimer = window.setInterval(tick, 10);
      }
    });
    root.addEventListener("pointermove", (e) => {
      if (press && e.pointerId === press.id) {
        if (!press.arrow) move(e.clientX - press.lastX, e.clientY - press.lastY);
        press.lastX = e.clientX;
        press.lastY = e.clientY;
        hover = null;
        return;
      }
      // The mouse moves the duck while it is over the area (mouseMovement).
      if (e.pointerType !== "mouse") return;
      const r = area.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (inside && hover) move(e.clientX - hover.x, e.clientY - hover.y);
      hover = inside ? { x: e.clientX, y: e.clientY } : null;
    });
    const release = (e: PointerEvent) => {
      if (!press || e.pointerId !== press.id) return;
      clearInterval(holdTimer);
      const click = Math.abs(e.clientX - press.x) <= TOLERANCE && Math.abs(e.clientY - press.y) <= TOLERANCE;
      press = null;
      showScales(arrowScales(0, 0));
      if (!click || e.type === "pointercancel") return;
      const hit = document.elementFromPoint(e.clientX, e.clientY);
      const duck = ducks.find((d) => d.img === hit);
      if (duck) spin(duck);
      else if (hit && area.contains(hit)) {
        const r = root.getBoundingClientRect();
        dot.style.translate = `${e.clientX - r.left}px ${e.clientY - r.top}px`;
        dot.hidden = false;
        ctx.sounds.playFile("core/resource/sounds/scroll.wav");
      }
    };
    root.addEventListener("pointerup", release);
    root.addEventListener("pointercancel", release);

    function spin(duck: { img: HTMLElement; sound: string }) {
      ctx.sounds.playFile(`core/resource/sounds/${duck.sound}.wav`);
      duck.img.animate([{ rotate: "0deg" }, { rotate: "360deg" }], { duration: 600, easing: "ease-in-out" });
      const box = duck.img.getBoundingClientRect();
      const r = root.getBoundingClientRect();
      for (let i = 0; i < 20; i++) {
        const star = el("span", { className: "bm-star", textContent: "★" });
        star.style.left = `${box.left - r.left + box.width / 2}px`;
        star.style.top = `${box.top - r.top + box.height / 2}px`;
        root.append(star);
        const a = Math.random() * Math.PI * 2;
        const d = box.width * (0.4 + Math.random() * 0.6);
        star.animate([{ translate: "-50% -50%", opacity: 1 }, { translate: `calc(-50% + ${Math.cos(a) * d}px) calc(-50% + ${Math.sin(a) * d}px)`, opacity: 0 }], { duration: 700 + Math.random() * 400, easing: "ease-out" }).onfinish = () => star.remove();
      }
    }

    const ro = new ResizeObserver(center);
    ro.observe(area);

    return {
      levelCount: 1,
      setLevel: center,
      onKey(e) {
        const d = ({ ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" } as Record<string, Dir>)[e.key];
        if (!d) return false;
        move(step[d][0] * 4, step[d][1] * 4);
        return true;
      },
      destroy() {
        ro.disconnect();
        clearInterval(holdTimer);
        clearTimeout(resetTimer);
      },
    };
  },
};
