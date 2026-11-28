// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/scalesboard/Scalesboard.qml and
// MasseArea.qml: drag the weights onto the plates (or tap one to put it on the
// left plate, tap it again to take it back) until the scales balance.

import "./scales.css";
import { el } from "../../core/core";
import { flashError } from "../../core/error";
import { createNumPad } from "../../core/numpad";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine, LevelFile } from "../../core/types";
import { Scales, type Place, type ScalesLevel, type Weighted } from "./engine";

export const scalesEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as ScalesLevel[]);
    const res = (f: string) => ctx.asset(`activities/scalesboard/resource/${f}`);
    const label = (w: Weighted) => (typeof w[1] === "string" ? w[1] : ctx.tr(w[1]));

    const root = ctx.root;
    root.classList.add("scales");
    root.style.backgroundImage = `url("${res("background.svg")}")`;

    const message = el("p", { className: "sb-message" });
    const needle = el("img", { className: "sb-needle", src: res("needle.svg"), alt: "" });
    const plateLeft = el("img", { className: "sb-plate left", src: res("plate.svg"), alt: "" });
    const plateRight = el("img", { className: "sb-plate right", src: res("plate.svg"), alt: "" });
    const stackLeft = el("div", { className: "sb-stack left" });
    const stackRight = el("div", { className: "sb-stack right" });
    const tray = el("div", { className: "sb-tray" });
    const scene = el(
      "div",
      { className: "sb-scene" },
      needle,
      plateLeft,
      plateRight,
      el("img", { className: "sb-scale", src: res("scale.svg"), alt: "" }),
      stackLeft,
      stackRight,
      tray,
    );
    const area = el("div", { className: "sb-area" }, scene);
    const question = el("p", { className: "sb-question" });
    question.setAttribute("aria-live", "polite");
    const ok = el("button", { type: "button", className: "sb-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const score = createScore();
    score.element.classList.add("sb-score");
    const numpad = createNumPad(() => update());
    root.append(message, area, question, ok, score.element, numpad.element);

    let level: ScalesLevel;
    let scales: Scales;
    let blocked = false;
    let cancelError = () => {};

    function setLevel(index: number) {
      cancelError();
      level = levels[index];
      scales = new Scales(level);
      message.textContent = ctx.tr(level.message);
      message.hidden = !message.textContent;
      root.classList.toggle("right-drop", Boolean(level.rightDrop));
      score.set(0, scales.targets.length);
      start();
    }

    function start() {
      blocked = false;
      numpad.reset();
      numpad.maxDigits = String(scales.gift[0]).length + 1;
      render();
    }

    function massElement(w: Weighted, img: string, index: number): HTMLElement {
      const m = el("button", { type: "button", className: "sb-mass" }, el("img", { src: res(img), alt: "", draggable: false }), el("span", { textContent: index < 0 && level.question ? "?" : label(w) }));
      m.setAttribute("aria-label", index < 0 && level.question ? "?" : label(w));
      if (index >= 0) drag(m, index);
      else m.classList.add("gift");
      return m;
    }

    function render() {
      const mass = (i: number) => massElement(level.masses[i], `masse${(i % 5) + 1}.svg`, i);
      stackLeft.replaceChildren(...level.masses.flatMap((_, i) => (scales.places[i] === "left" ? [mass(i)] : [])));
      stackRight.replaceChildren(massElement(scales.gift, "gift.svg", -1), ...level.masses.flatMap((_, i) => (scales.places[i] === "right" ? [mass(i)] : [])));
      // The tray keeps empty slots, like upstream.
      tray.replaceChildren(
        ...level.masses.map((_, i) => {
          if (scales.places[i] === "center") return mass(i);
          return el("span", { className: "sb-slot" });
        }),
      );
      scene.style.setProperty("--tilt", String(scales.tilt));
      update();
    }

    function update() {
      const asking = Boolean(level.question) && scales.balanced;
      question.hidden = !asking;
      numpad.element.hidden = !asking;
      root.classList.toggle("asking", asking);
      if (asking) question.textContent = ctx.tr(level.question).replace("%1", numpad.answer || "…");
      numpad.enabled = asking && !blocked;
      ok.disabled = blocked || !scales.canCheck(numpad.answer);
    }

    function place(i: number, to: Place) {
      if (blocked || !scales.move(i, to)) return;
      ctx.sounds.playFile("activities/scalesboard/resource/metal_hit.wav");
      render();
    }

    /** Pointer drag, or a tap: tray → left plate, plate → tray. */
    function drag(m: HTMLElement, i: number) {
      m.addEventListener("pointerdown", (e) => {
        if (blocked) return;
        const x0 = e.clientX;
        const y0 = e.clientY;
        let moving = false;
        const move = (ev: PointerEvent) => {
          const dx = ev.clientX - x0;
          const dy = ev.clientY - y0;
          if (!moving && Math.hypot(dx, dy) > 6) {
            moving = true;
            m.classList.add("dragging");
          }
          if (moving) m.style.translate = `${dx}px ${dy}px`;
        };
        const up = (ev: PointerEvent) => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
          window.removeEventListener("pointercancel", up);
          if (!moving) return;
          m.style.translate = "";
          m.classList.remove("dragging");
          m.dataset.dragged = "1";
          place(i, dropZone(ev.clientX, ev.clientY));
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
        window.addEventListener("pointercancel", up);
      });
      m.addEventListener("click", () => {
        if (m.dataset.dragged) return void delete m.dataset.dragged;
        place(i, scales.places[i] === "center" ? "left" : "center");
      });
    }

    function dropZone(x: number, y: number): Place {
      const t = tray.getBoundingClientRect();
      if (y > t.top - 10) return "center";
      const s = scene.getBoundingClientRect();
      return x < s.left + s.width / 2 ? "left" : level.rightDrop ? "right" : "center";
    }

    function check() {
      if (blocked || !scales.canCheck(numpad.answer)) return;
      blocked = true;
      update();
      if (scales.check(numpad.answer)) {
        score.set(scales.index + 1, scales.targets.length);
        ctx.sounds.playFile("core/resource/sounds/win.wav");
        score.win(() => {
          if (scales.next()) start();
          else ctx.bonus.good(() => ctx.nextLevel(), "flower");
        });
      } else {
        ctx.sounds.play("bad");
        cancelError = flashError(scene, () => {
          blocked = false;
          update();
        });
      }
    }
    ok.addEventListener("click", check);

    return {
      get levelCount() {
        return levels.length;
      },
      setLevel,
      onKey(e) {
        if (e.key === "Enter") {
          check();
          return true;
        }
        return !question.hidden && numpad.key(e);
      },
      destroy() {
        cancelError();
      },
    };
  },
};
