// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/photo_hunter/PhotoHunter.qml and
// Observe.qml: find the differences between two pictures. The hint puts the
// pictures on top of each other with a slider to fade from one to the other.

import "./photo_hunter.css";
import { el } from "../../core/core";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine } from "../../core/types";
import { circleOf, DATASET, differenceAt } from "./engine";

interface Card {
  box: HTMLElement;
  picture: HTMLImageElement;
  diffs: HTMLImageElement[];
  circles: HTMLElement[];
  cross: HTMLImageElement;
}

export const photoHunterEngine: Engine = {
  create(ctx: ActivityContext) {
    const res = (f: string) => ctx.asset(`activities/photo_hunter/resource/${f}`);
    const root = ctx.root;
    root.classList.add("photo-hunter");
    root.style.backgroundImage = `url("${ctx.asset("activities/fifteen/resource/background.svg")}")`;

    const instruction = el("p", { className: "ph-instruction" });
    const score = createScore();
    const hint = el("button", { type: "button", className: "ph-hint" }, el("img", { src: ctx.asset("core/resource/bar_hint.svg"), alt: "" }));
    hint.setAttribute("aria-label", ctx.t("hint"));
    const slider = el("input", { type: "range", className: "ph-slider", min: "0", max: "1", step: "0.001", value: "0" });
    slider.setAttribute("aria-label", ctx.t("phSlider"));
    const frame = el("div", { className: "ph-frame" });
    root.append(el("div", { className: "ph-top" }, instruction, hint, score.element), frame);

    function makeCard(show: boolean): Card {
      const picture = el("img", { className: "ph-picture", alt: "" });
      const cross = el("img", { className: "ph-cross", src: ctx.asset("activities/tic_tac_toe/resource/cross.svg"), alt: "" });
      const box = el("div", { className: `ph-card ${show ? "shown" : "hidden"}` }, picture, cross);
      return { box, picture, diffs: [], circles: [], cross };
    }
    const cards = [makeCard(true), makeCard(false)];
    frame.append(cards[0].box, cards[1].box, slider);

    let level = 0;
    let found: boolean[] = [];
    let helping = false;
    let done = false;
    let size = 0;
    const minSize = () => Math.max(24, Math.min(40, size * 0.06));

    function setInstruction() {
      instruction.textContent = ctx.t(helping ? "phSlider" : "phClick");
    }

    function layout() {
      const W = frame.clientWidth;
      const H = frame.clientHeight;
      if (!W || !H) return;
      const gap = 10;
      const horizontal = W >= H;
      const sliderH = 44;
      size = horizontal ? Math.min(H - sliderH, W * 0.5) - gap : Math.min(W, (H - sliderH) * 0.5 - gap);
      size = Math.max(40, Math.floor(size));
      const cx = (W - size) / 2;
      const cy = (H - sliderH - size) / 2;
      const offsets = helping
        ? [
            [0, cy],
            [0, cy],
          ]
        : horizontal
          ? [
              [-(size / 2 + gap / 2), (H - size) / 2],
              [size / 2 + gap / 2, (H - size) / 2],
            ]
          : [
              [0, (H - sliderH) / 2 - size - gap / 2],
              [0, (H - sliderH) / 2 + gap / 2],
            ];
      cards.forEach((c, i) => {
        Object.assign(c.box.style, { width: `${size}px`, height: `${size}px`, left: `${cx + offsets[i][0]}px`, top: `${offsets[i][1]}px` });
        c.cross.style.width = `${Math.max(36, size * 0.09)}px`;
      });
      Object.assign(slider.style, { width: `${size * 0.9}px`, left: `${(W - size * 0.9) / 2}px`, top: `${cy + size + gap}px` });
      placeCircles();
    }

    function placeCircles() {
      const boxes = DATASET[level];
      for (const c of cards)
        c.circles.forEach((circle, i) => {
          const { cx, cy, d } = circleOf(boxes[i], size, minSize());
          Object.assign(circle.style, { left: `${cx * 100}%`, top: `${cy * 100}%`, width: `${d * 100}%`, height: `${d * 100}%` });
        });
    }

    function setLevel(n: number) {
      level = n;
      done = false;
      found = DATASET[n].map(() => false);
      helping = false;
      slider.value = "0";
      root.classList.remove("helping");
      cards[1].box.style.opacity = "";
      for (const c of cards) {
        c.picture.src = res(`photo${n + 1}.svg`);
        for (const d of c.diffs) d.remove();
        for (const d of c.circles) d.remove();
        c.diffs = DATASET[n].map((b, i) => {
          const img = el("img", { className: "ph-diff", src: res(`photo${n + 1}_${i + 1}.svg`), alt: "" });
          Object.assign(img.style, { left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` });
          return img;
        });
        c.circles = DATASET[n].map(() => el("div", { className: "ph-circle" }));
        c.box.append(...c.diffs, ...c.circles);
        c.box.append(c.cross);
      }
      root.dataset.differences = JSON.stringify(DATASET[n]);
      score.set(0, found.length);
      setInstruction();
      layout();
    }

    function stars(card: Card, i: number) {
      const b = DATASET[level][i];
      for (let k = 0; k < 8; k++) {
        const star = el("span", { className: "ph-star", textContent: "★" });
        const angle = (k / 8) * Math.PI * 2;
        Object.assign(star.style, { left: `${(b.x + b.w / 2) * 100}%`, top: `${(b.y + b.h / 2) * 100}%` });
        star.style.setProperty("--dx", `${Math.cos(angle) * 40}px`);
        star.style.setProperty("--dy", `${Math.sin(angle) * 40}px`);
        star.addEventListener("animationend", () => star.remove());
        card.box.append(star);
      }
    }

    function click(card: Card, e: PointerEvent) {
      if (helping || done) return;
      const r = card.box.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width;
      const ny = (e.clientY - r.top) / r.height;
      const i = differenceAt(level, nx, ny, r.width, minSize());
      if (i === null) {
        ctx.sounds.playFile("core/resource/sounds/brick.wav");
        card.cross.style.left = `${nx * 100}%`;
        card.cross.style.top = `${ny * 100}%`;
        card.cross.classList.remove("show");
        void card.cross.offsetWidth;
        card.cross.classList.add("show");
        return;
      }
      ctx.sounds.playFile("core/resource/sounds/bleep.wav");
      if (found[i]) return;
      found[i] = true;
      for (const c of cards) {
        stars(c, i);
        c.diffs[i].classList.add("found");
        c.circles[i].classList.add("found");
      }
      const n = found.filter(Boolean).length;
      score.set(n, found.length);
      if (n === found.length) {
        done = true;
        ctx.bonus.good(() => ctx.nextLevel(), "flower");
      }
    }

    for (const c of cards) c.box.addEventListener("pointerdown", (e) => click(c, e));
    hint.addEventListener("click", () => {
      helping = !helping;
      slider.value = "0";
      cards[1].box.style.opacity = "";
      root.classList.toggle("helping", helping);
      setInstruction();
      layout();
    });
    slider.addEventListener("input", () => (cards[1].box.style.opacity = String(1 - Number(slider.value))));

    const ro = new ResizeObserver(() => layout());
    ro.observe(frame);

    return {
      levelCount: DATASET.length,
      setLevel,
      destroy() {
        ro.disconnect();
      },
    };
  },
};
