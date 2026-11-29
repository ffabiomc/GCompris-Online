// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/followline/Followline.qml: drag the red
// lock along the hose-pipe from the fireman to the fire, without leaving
// the hose (the lock slides back while the pointer is off it).

import "./followline.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { BACK_INTERVAL, buildLine, Hose, LEVEL_COUNT } from "./engine";

export const followlineEngine: Engine = {
  create(ctx: ActivityContext) {
    const res = (f: string) => ctx.asset(`activities/followline/resource/${f}`);
    const root = ctx.root;
    root.classList.add("followline");
    root.style.backgroundImage = `url("${res("background.svg")}")`;

    const fireman = el("img", { className: "fl-fireman", src: res("fireman.svg"), alt: "" });
    const flame = el("img", { className: "fl-flame", src: res("fire_flame.svg"), alt: "" });
    const fire = el("div", { className: "fl-fire" }, el("img", { src: res("fire.svg"), alt: "" }), flame);
    const water = el("img", { className: "fl-water", src: res("water_spot.svg"), alt: "" });
    const line = el("div", { className: "fl-line" });
    root.append(fireman, line, fire, water);

    let level = 0;
    let hose = new Hose(0);
    let parts: HTMLElement[] = [];
    let backTimer = 0;
    let winTimer = 0;
    let blocked = false;
    let size = "";

    function paint() {
      parts.forEach((p, i) => {
        p.classList.toggle("done", i < hose.lock);
        p.classList.toggle("lock", i === hose.lock);
      });
      root.dataset.lock = String(hose.lock);
    }

    function layout(force = false) {
      const W = root.clientWidth;
      const H = root.clientHeight;
      if (!W || !H) return;
      const key = `${W}x${H}`;
      if (!force && key === size) return;
      size = key;
      const ratio = Math.min(1.6, Math.max(0.5, Math.min(W / 800, H / 520) * 1.25));
      const fw = 182 * ratio;
      const fh = fw * (232.9 / 182.25);
      const firew = 90 * ratio;
      const fireh = firew * (175.07 / 126.09);
      const ftop = Math.max(0, (H - fh) / 2 - fh / 10);
      Object.assign(fireman.style, { width: `${fw}px`, top: `${ftop}px` });
      Object.assign(fire.style, { width: `${firew}px`, height: `${fireh}px` });
      Object.assign(water.style, { width: `${148 * ratio}px`, bottom: `${fireh / 2}px` });
      const lw = W - fw - firew;
      const lh = Math.max(10, H - fireh - ftop);
      Object.assign(line.style, { left: `${fw}px`, top: `${ftop}px`, width: `${lw}px`, height: `${lh}px` });
      start(lw, lh, ratio);
    }

    function start(w: number, h: number, ratio: number) {
      clearInterval(backTimer);
      line.replaceChildren();
      const data = buildLine(level, w, h, ratio);
      parts = data.map((p, i) => {
        const part = el(
          "div",
          { className: "fl-part" },
          el("div", { className: "fl-edge top" }),
          el("div", { className: "fl-body" }),
          el("div", { className: "fl-edge bottom" }),
        );
        part.dataset.index = String(i);
        Object.assign(part.style, {
          left: `${p.x}px`,
          top: `${p.y}px`,
          width: `${p.width}px`,
          height: `${p.height}px`,
          rotate: `${p.rotation}deg`,
          zIndex: String(i),
        });
        return part;
      });
      line.append(...parts);
      hose = new Hose(parts.length - 1);
      root.dataset.last = String(hose.last);
      paint();
    }

    function setLevel(n: number) {
      level = n;
      blocked = false;
      clearTimeout(winTimer);
      root.classList.remove("won");
      layout(true);
    }

    function win() {
      blocked = true;
      clearInterval(backTimer);
      root.classList.add("won");
      ctx.sounds.playFile("core/resource/sounds/water.wav");
      winTimer = window.setTimeout(() => ctx.nextLevel(), 2000);
    }

    let lastSound = 0;
    function move(e: PointerEvent) {
      if (blocked) return;
      // parts overlap: grab with the lowest part under the pointer, advance
      // with the highest one
      const hits = document
        .elementsFromPoint(e.clientX, e.clientY)
        .filter((h) => h.classList.contains("fl-body"))
        .map((h) => Number((h.parentElement as HTMLElement).dataset.index));
      if (!hits.length) {
        hose.leave();
        if (hose.lock > 0 && !backTimer) {
          backTimer = window.setInterval(() => {
            if (!hose.slideBack()) {
              clearInterval(backTimer);
              backTimer = 0;
            }
            paint();
          }, BACK_INTERVAL);
        }
        return;
      }
      const r = hose.enter(hose.movedOut ? Math.min(...hits) : Math.max(...hits));
      if (r === "grab") {
        clearInterval(backTimer);
        backTimer = 0;
      } else if (r === "win") {
        paint();
        win();
      } else if (r === "advance") {
        const now = performance.now();
        if (now - lastSound > 400) {
          lastSound = now;
          ctx.sounds.playFile("core/resource/sounds/darken.wav");
        }
        paint();
      }
    }

    root.addEventListener("pointermove", move);
    root.addEventListener("pointerdown", (e) => {
      if ((e.target as HTMLElement).closest(".bar")) return;
      move(e);
    });
    const release = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      hose.leave();
      move(new PointerEvent("pointermove", { clientX: -1, clientY: -1 }));
    };
    root.addEventListener("pointerup", release);
    root.addEventListener("pointercancel", release);
    root.addEventListener("pointerleave", () => {
      if (!blocked) move(new PointerEvent("pointermove", { clientX: -1, clientY: -1 }));
    });

    const ro = new ResizeObserver(() => layout());
    ro.observe(root);

    return {
      levelCount: LEVEL_COUNT,
      setLevel,
      destroy() {
        ro.disconnect();
        clearInterval(backTimer);
        clearTimeout(winTimer);
      },
    };
  },
};
