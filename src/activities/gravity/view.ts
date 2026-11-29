// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/gravity/Gravity.qml: steer Tux's
// spaceship between falling planets, with an arrow showing the gravity
// force, until the space station comes down. An introduction explains
// Newton's law first.

import "./gravity.css";
import { el } from "../../core/core";
import { showTutorial } from "../../core/tutorial";
import type { ActivityContext, Engine } from "../../core/types";
import { Gravity, LEVELS, TICK } from "./engine";

export const gravityEngine: Engine = {
  create(ctx: ActivityContext) {
    const res = (f: string) => ctx.asset(`activities/gravity/resource/${f}`);
    const root = ctx.root;
    root.classList.add("gravity");

    const space = el("div", { className: "gr-space" });
    space.style.backgroundImage = `url("${res("background.svg")}")`;
    const planetImg = el("img", { className: "gr-planet-img", alt: "" });
    const planet = el("div", { className: "gr-planet" }, el("img", { className: "gr-halo", src: res("gravity.svg"), alt: "" }), planetImg);
    const station = el("img", { className: "gr-station", src: res("space_station.svg"), alt: "" });
    const ship = el("img", { className: "gr-ship", src: res("tux_spaceship.svg"), alt: "" });
    const crash = el("img", { className: "gr-crash", src: res("crash.svg"), alt: "" });
    const arrow = el("img", { className: "gr-arrow", src: res("arrow.svg"), alt: "" });
    const button = (dir: number, icon: string) => {
      const b = el("button", { type: "button", className: "gr-control" }, el("img", { src: ctx.asset(`core/resource/${icon}.svg`), alt: "" }));
      b.setAttribute("aria-label", dir < 0 ? "←" : "→");
      const press = (e: Event) => {
        e.preventDefault();
        held = dir;
        sim?.steer(dir);
      };
      const release = () => {
        if (held === dir) {
          held = 0;
          sim?.steer(0);
        }
      };
      b.addEventListener("pointerdown", press);
      b.addEventListener("pointerup", release);
      b.addEventListener("pointercancel", release);
      b.addEventListener("pointerleave", release);
      return b;
    };
    let held = 0;
    const controls = el("div", { className: "gr-controls" }, button(-1, "arrow_left"), button(1, "arrow_right"));
    root.append(space, planet, station, ship, crash, arrow, controls);

    let level = 0;
    let sim: Gravity | null = null;
    let running = false;
    let raf = 0;
    let last = 0;
    let acc = 0;
    let ratio = 1;
    let intro: ReturnType<typeof showTutorial> | null = null;
    let introDone = false;
    let size = "";

    function measure() {
      const W = root.clientWidth;
      const H = root.clientHeight;
      ratio = Math.min(1.3, Math.max(0.6, Math.min(W / 1100, H / 700)));
      return { W, H };
    }

    function start() {
      cancelAnimationFrame(raf);
      const { W, H } = measure();
      if (!W || !H) return;
      size = `${W}x${H}`;
      const stationH = W * (90 / 130);
      sim = new Gravity(level, W, H, ratio, stationH);
      sim.steer(held);
      root.classList.remove("crashed");
      space.style.setProperty("--speed", `${LEVELS[level].planetFrequency * 4}ms`);
      Object.assign(ship.style, { width: `${sim.shipW}px`, height: `${sim.shipH}px` });
      Object.assign(crash.style, { width: `${sim.shipW}px`, height: `${sim.shipW}px` });
      arrow.style.height = `${40 * ratio}px`;
      Object.assign(station.style, { width: `${W}px`, height: `${stationH}px` });
      planetImg.src = "";
      draw();
      running = introDone;
      if (running) {
        last = performance.now();
        acc = 0;
        raf = requestAnimationFrame(frame);
      }
      root.classList.toggle("paused", !running);
    }

    function draw() {
      if (!sim) return;
      const p = sim.planet;
      planet.hidden = !p;
      if (p) {
        const src = res(`planet${p.image}.webp`);
        if (!planetImg.src.endsWith(src)) planetImg.src = src;
        Object.assign(planet.style, { width: `${p.size}px`, height: `${p.size}px`, transform: `translate(${sim.planetX(p)}px, ${p.y}px)` });
      }
      const sx = sim.shipX - sim.shipW / 2;
      const sy = sim.shipY - sim.shipH / 2;
      ship.style.transform = `translate(${sx}px, ${sy}px)`;
      crash.style.transform = `translate(${sim.shipX - sim.shipW / 2}px, ${sim.shipY - sim.shipW / 2}px)`;
      station.hidden = sim.stationY === null;
      if (sim.stationY !== null) station.style.transform = `translateY(${sim.stationY}px)`;
      const w = Math.abs(sim.force * 1000 * ratio);
      arrow.hidden = w < 20 || !running;
      arrow.style.width = `${w}px`;
      const ax = sim.force > 0 ? sim.shipX : sim.shipX - w;
      arrow.style.transform = `translate(${ax}px, ${sy - 40 * ratio * 1.1}px)${sim.force > 0 ? " rotate(180deg)" : ""}`;
      root.dataset.ship = String(Math.round(sim.shipX));
      root.dataset.planet = p ? `${p.left ? "left" : "right"}` : "";
    }

    function frame(now: number) {
      if (!sim || !running) return;
      acc += Math.min(now - last, 250);
      last = now;
      while (acc >= TICK) {
        acc -= TICK;
        const ev = sim.step();
        if (ev === "crash") {
          running = false;
          root.classList.add("crashed", "paused");
          ctx.sounds.playFile("core/resource/sounds/crash.wav");
          draw();
          ctx.bonus.bad(() => start(), "lion");
          return;
        }
        if (ev === "win") {
          running = false;
          root.classList.add("paused");
          draw();
          ctx.bonus.good(() => ctx.nextLevel(), "lion");
          return;
        }
      }
      draw();
      raf = requestAnimationFrame(frame);
    }

    function setLevel(n: number) {
      level = n;
      if (!introDone && !intro) {
        intro = showTutorial(
          ctx,
          [1, 2, 3, 4, 5].map((i) => ({ text: ctx.t(`grIntro${i}`) })),
          () => {
            intro = null;
            introDone = true;
            start();
          },
          true,
        );
      }
      start();
    }

    const ro = new ResizeObserver(() => {
      const { W, H } = measure();
      if (W && H && `${W}x${H}` !== size && sim) start();
    });
    ro.observe(root);
    const keyup = (e: KeyboardEvent) => {
      if ((e.key === "ArrowLeft" && held < 0) || (e.key === "ArrowRight" && held > 0)) {
        held = 0;
        sim?.steer(0);
      }
    };
    window.addEventListener("keyup", keyup);

    return {
      levelCount: LEVELS.length,
      setLevel,
      onKey(e) {
        if (intro) return intro.key(e);
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return false;
        held = e.key === "ArrowLeft" ? -1 : 1;
        sim?.steer(held);
        return true;
      },
      destroy() {
        running = false;
        cancelAnimationFrame(raf);
        ro.disconnect();
        window.removeEventListener("keyup", keyup);
        intro?.close();
      },
    };
  },
};
