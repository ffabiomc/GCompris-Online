// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/traffic/Traffic.qml and Car.qml: slide the
// cars and trucks (along their own direction only) to free the way for the
// red car, then drive it out on the right. Cars are drawn as pictures or as
// coloured blocks, chosen in the settings.

import "./traffic.css";
import { el } from "../../core/core";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine } from "../../core/types";
import { isOut, LEVELS, puzzle, SIZE, slideRange, snap, SUBLEVELS, type Car } from "./engine";

export const trafficEngine: Engine = {
  settings: () => [
    {
      type: "choice",
      key: "mode",
      label: "mode",
      default: 0,
      choices: [
        { value: 1, label: "sbColors" },
        { value: 0, label: "images" },
      ],
    },
  ],
  create(ctx: ActivityContext) {
    const res = (f: string) => ctx.asset(`activities/traffic/resource/${f}`);
    const root = ctx.root;
    root.classList.add("traffic");
    const grid = el("div", { className: "tr-grid" }, ...Array.from({ length: SIZE * SIZE }, () => el("span")));
    const box = el("div", { className: "tr-box" }, el("img", { className: "tr-jam", src: res("jamBox.svg"), alt: "" }), grid);
    const back = el("div", { className: "tr-back" });
    const verge = el("div", { className: "tr-verge" });
    const road = el("div", { className: "tr-road" });
    const score = createScore();
    const probe = el("div", { className: "tr-probe" });
    root.append(verge, road, back, box, score.element, probe);

    let level = 0;
    let sub = 0;
    let cars: Car[] = [];
    let carEls: HTMLElement[] = [];
    let won = false;
    let block = 0;
    let drag: { id: number; car: Car; el: HTMLElement; start: number; from: number; range: [number, number] } | null = null;

    const colors = () => Number(ctx.settings.mode ?? 0) === 1;

    function layout() {
      const W = root.clientWidth;
      const H = root.clientHeight;
      if (!W || !H) return;
      const barH = probe.offsetHeight || 64;
      const vertical = W < H;
      const side = vertical ? Math.min(W, H - barH * 2.4) : Math.min(H - barH * 1.2, W);
      const left = (W - side) / 2;
      const top = vertical ? (H - barH * 1.2 - side) / 2 : 0;
      Object.assign(box.style, { width: `${side}px`, height: `${side}px`, left: `${left}px`, top: `${top}px` });
      const b = side * 1.075;
      Object.assign(back.style, { width: `${b}px`, height: `${b}px`, left: `${left - (b - side) / 2}px`, top: `${top - (b - side) / 2}px` });
      // the exit: a grey road from the middle of the box to the right edge
      Object.assign(road.style, { left: `${left + side / 2}px`, width: `${W - left - side / 2}px`, height: `${side * 0.125}px`, top: `${top + side / 2 - side * 0.125}px` });
      Object.assign(verge.style, {
        left: `${left + side / 2}px`,
        width: `${W - left - side / 2}px`,
        height: `${side * 0.2}px`,
        top: `${top + side / 2 - side * 0.0625 - side * 0.1}px`,
      });
      block = (side * 0.75) / SIZE;
      for (let i = 0; i < cars.length; i++) place(i);
    }

    function place(i: number) {
      const c = cars[i];
      const e = carEls[i];
      const w = c.horizontal ? c.size : 1;
      const h = c.horizontal ? 1 : c.size;
      Object.assign(e.style, { width: `${w * block}px`, height: `${h * block}px`, transform: `translate(${c.x * block}px, ${c.y * block}px)` });
      const img = e.firstElementChild as HTMLElement;
      // a vertical car's picture is the horizontal one turned a quarter
      Object.assign(img.style, {
        width: `${c.size * block}px`,
        height: `${block}px`,
        transform: c.horizontal ? "" : `translateX(${block}px) rotate(90deg)`,
      });
    }

    function paintMode() {
      root.classList.toggle("tr-colors", colors());
    }

    function build() {
      won = false;
      drag = null;
      cars = puzzle(level, sub);
      for (const e of carEls) e.remove();
      carEls = cars.map((c, i) => {
        const e = el("div", { className: `tr-car${c.goal ? " goal" : ""}` }, el("img", { src: res(c.image), alt: "" }));
        e.style.setProperty("--color", c.color);
        e.dataset.index = String(i);
        e.addEventListener("pointerdown", (ev) => down(ev, i));
        e.addEventListener("pointermove", move);
        e.addEventListener("pointerup", up);
        e.addEventListener("pointercancel", up);
        grid.append(e);
        return e;
      });
      score.set(sub, SUBLEVELS);
      grid.dataset.cars = JSON.stringify(cars.map((c) => [c.x, c.y, c.size, c.horizontal ? 1 : 0]));
      layout();
    }

    function down(e: PointerEvent, i: number) {
      if (won || drag) return;
      e.preventDefault();
      const car = cars[i];
      const target = carEls[i];
      target.setPointerCapture(e.pointerId);
      drag = {
        id: e.pointerId,
        car,
        el: target,
        start: car.horizontal ? e.clientX : e.clientY,
        from: car.horizontal ? car.x : car.y,
        range: slideRange(cars, car),
      };
      target.classList.add("moving");
      ctx.sounds.playFile("activities/traffic/resource/car.wav");
    }

    function move(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.id || won) return;
      const { car, range } = drag;
      const delta = ((car.horizontal ? e.clientX : e.clientY) - drag.start) / block;
      const p = Math.min(range[1], Math.max(range[0], drag.from + delta));
      if (car.horizontal) car.x = p;
      else car.y = p;
      place(cars.indexOf(car));
      if (isOut(car)) win();
    }

    function up(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.id) return;
      drag.el.classList.remove("moving");
      if (!won) {
        snap(drag.car);
        place(cars.indexOf(drag.car));
        grid.dataset.cars = JSON.stringify(cars.map((c) => [c.x, c.y, c.size, c.horizontal ? 1 : 0]));
      }
      drag = null;
    }

    function win() {
      won = true;
      const red = cars.find((c) => c.goal)!;
      red.x = SIZE + 1;
      const i = cars.indexOf(red);
      carEls[i].classList.add("leaving");
      place(i);
      sub++;
      score.set(sub, SUBLEVELS);
      ctx.sounds.playFile("core/resource/sounds/completetask.wav");
      score.win(() => {
        if (sub >= SUBLEVELS) ctx.bonus.good(() => ctx.nextLevel(), "smiley");
        else build();
      });
    }

    const ro = new ResizeObserver(layout);
    ro.observe(root);
    paintMode();

    return {
      levelCount: LEVELS,
      setLevel(n: number) {
        level = n;
        sub = 0;
        build();
      },
      onSettingsChanged() {
        paintMode();
      },
      destroy() {
        ro.disconnect();
      },
    };
  },
};
