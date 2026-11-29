// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/mining/Mining.qml: find the sparkle in the
// rock wall, zoom in around it (mouse wheel, or two fingers apart on a touch
// screen) until the gold nugget shows, catch it, then zoom out to find the
// next one. The first level explains each step.

import "./mining.css";
import { el } from "../../core/core";
import type { ActivityContext, Engine } from "../../core/types";
import { createLevel, LEVELS, MAX_SCALE, SUBLEVELS, toScreen, zoomStep, type MineItem, type TutoState, type View } from "./engine";

export const miningEngine: Engine = {
  create(ctx: ActivityContext) {
    const res = (f: string) => ctx.asset(`activities/mining/resource/${f}`);
    const root = ctx.root;
    root.classList.add("mining");

    const grid = el("div", { className: "mn-grid" });
    const wall = el(
      "div",
      { className: "mn-wall" },
      el("img", { className: "mn-border left", src: res("vertical_border.svg"), alt: "" }),
      el("img", { className: "mn-border right", src: res("vertical_border.svg"), alt: "" }),
      el("img", { className: "mn-border top", src: res("horizontal_border.svg"), alt: "" }),
      grid,
    );
    wall.style.backgroundImage = `url("${res("rockwall.svg")}")`;
    const count = el("span", { className: "mn-count" });
    const carriage = el("div", { className: "mn-carriage" }, el("img", { src: res("gold_carriage.svg"), alt: "" }), count);
    const tutoText = el("p");
    const tuto = el("div", { className: "mn-tuto" }, tutoText);
    root.append(wall, carriage, tuto);

    let level = 0;
    let collected = 0;
    let gotIt = false;
    let view: View = { scale: 1, ox: 0, oy: 0 };
    let nugget: HTMLElement | null = null;
    let tutoState: TutoState = "Started";
    let tutoTimer = 0;
    let done = false;

    function setTuto(s: TutoState | null) {
      if (!s) return;
      if (level !== 0) s = "Stopped";
      if (s === tutoState && tuto.dataset.state) return;
      tutoState = s;
      tuto.dataset.state = s;
      tuto.classList.add("fade");
      clearTimeout(tutoTimer);
      tutoTimer = window.setTimeout(() => {
        tutoText.textContent = s === "Stopped" ? "" : ctx.t(`mn${s}`);
        tuto.hidden = s === "Stopped";
        tuto.classList.remove("fade");
        layout();
      }, 200);
    }

    function applyView() {
      wall.style.transform = `translate(${view.ox}px, ${view.oy}px) scale(${view.scale})`;
      const max = view.scale === MAX_SCALE;
      root.classList.toggle("max", max);
      root.classList.toggle("got", gotIt);
      root.dataset.scale = String(view.scale);
    }

    function paintCount() {
      count.textContent = `${collected}/${SUBLEVELS[level]}`;
    }

    function build() {
      gotIt = false;
      view = { scale: 1, ox: 0, oy: 0 };
      const items = createLevel(level);
      nugget = null;
      grid.replaceChildren(
        ...items.map((it: MineItem) => {
          const cellEl = el("div", { className: "mn-cell" });
          if (it.isTarget) {
            const sparkle = el("img", { className: "mn-sparkle", src: res("sparkle.svg"), alt: "" });
            const n = el("img", { className: "mn-nugget", src: res("gold_nugget.svg"), alt: "" });
            n.addEventListener("click", catchNugget);
            nugget = n;
            cellEl.append(n, sparkle);
          } else if (it.source) {
            const s = el("img", { className: "mn-stone", src: res(`${it.source}.svg`), alt: "" });
            s.style.setProperty("--f", String(it.sizeFactor));
            s.style.rotate = `${it.rotation}deg`;
            cellEl.append(s);
          }
          return cellEl;
        }),
      );
      ctx.sounds.playFile("activities/mining/resource/realrainbow.wav");
      applyView();
      layout();
    }

    function catchNugget() {
      if (view.scale !== MAX_SCALE || gotIt || done) return;
      ctx.sounds.playFile("activities/mining/resource/pickaxe.wav");
      gotIt = true;
      collected++;
      paintCount();
      applyView();
      if (collected < SUBLEVELS[level]) setTuto("Unzoom");
      else {
        done = true;
        setTuto("Stopped");
        ctx.bonus.good(() => ctx.nextLevel(), "lion");
      }
    }

    /** checkOnScreen: the nugget's box inside the screen with this view. */
    function nuggetOnScreen(v: View) {
      if (!nugget) return false;
      const W = root.clientWidth;
      const H = root.clientHeight;
      const n = nugget.parentElement!;
      // the cell centre in wall coordinates (relative to the wall centre)
      const px = n.offsetLeft + grid.offsetLeft + n.offsetWidth / 2 - W / 2;
      const py = n.offsetTop + grid.offsetTop + n.offsetHeight / 2 - H / 2;
      const hw = (nugget.offsetWidth / 2) * v.scale;
      const hh = (nugget.offsetHeight / 2) * v.scale;
      const c = toScreen(v, px, py);
      return !(c.x - hw > W / 2 || c.x + hw < -W / 2 || c.y - hh > H / 2 || c.y + hh < -H / 2);
    }

    function zoom(delta: number, clientX: number, clientY: number) {
      if (done) return;
      const r = root.getBoundingClientRect();
      const x = clientX - r.left - r.width / 2;
      const y = clientY - r.top - r.height / 2;
      const out = zoomStep(view, delta, x, y, gotIt, nuggetOnScreen);
      if (out.renew) {
        build();
        setTuto("Started");
        return;
      }
      view = out.view;
      applyView();
      setTuto(out.tuto);
    }

    let lastWheel = 0;
    root.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const now = performance.now();
        if (now - lastWheel < 30) return;
        lastWheel = now;
        zoom(-e.deltaY, e.clientX, e.clientY);
      },
      { passive: false },
    );

    // two-finger pinch
    const pointers = new Map<number, { x: number; y: number }>();
    let prevDist = 0;
    let lastPinch = 0;
    root.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse") return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) prevDist = 0;
    });
    root.addEventListener("pointermove", (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size < 2) return;
      const [a, b] = [...pointers.values()];
      const dist = Math.floor(Math.hypot(a.x - b.x, a.y - b.y));
      const now = performance.now();
      if (prevDist && dist !== prevDist && now - lastPinch > 50) {
        zoom(dist - prevDist, (a.x + b.x) / 2, (a.y + b.y) / 2);
        lastPinch = now;
        prevDist = dist;
      } else if (!prevDist) prevDist = dist;
    });
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      prevDist = 0;
    };
    root.addEventListener("pointerup", up);
    root.addEventListener("pointercancel", up);

    function layout() {
      const H = root.clientHeight;
      // on the first level the grid starts below the explanation
      const top = level === 0 && !tuto.hidden ? Math.max(H * 0.25, tuto.offsetHeight + 10) : H * 0.05;
      const bottom = H - carriage.offsetTop;
      grid.style.top = `${top}px`;
      grid.style.bottom = `${Math.max(bottom, H * 0.1)}px`;
    }
    const ro = new ResizeObserver(layout);
    ro.observe(root);

    return {
      levelCount: LEVELS,
      setLevel(n: number) {
        level = n;
        collected = 0;
        done = false;
        paintCount();
        tuto.dataset.state = "";
        tutoState = "Stopped";
        if (n === 0) {
          tuto.hidden = false;
          tutoText.textContent = ctx.t("mnStarted");
          tutoState = "Started";
          tuto.dataset.state = "Started";
        } else tuto.hidden = true;
        build();
      },
      onKey(e: KeyboardEvent) {
        // + / − zoom at the screen centre (not upstream: a help without a wheel)
        const r = root.getBoundingClientRect();
        if (e.key === "+" || e.key === "=") zoom(1, r.left + r.width / 2, r.top + r.height / 2);
        else if (e.key === "-") zoom(-1, r.left + r.width / 2, r.top + r.height / 2);
        else return false;
        return true;
      },
      destroy() {
        clearTimeout(tutoTimer);
        ro.disconnect();
      },
    };
  },
};
