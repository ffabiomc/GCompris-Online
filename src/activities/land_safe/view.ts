// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/land_safe/LandSafe.qml: pilot Tux's rocket
// onto the landing pad slowly enough. Up/down set the thrust in steps,
// left/right fire the side engines (first dataset) or rotate the rocket
// (second dataset). The view zooms out when the rocket leaves the top of the
// screen, as upstream.

import "./land_safe.css";
import { el } from "../../core/core";
import { showTutorial } from "../../core/tutorial";
import type { ActivityContext, Engine, LevelFile, Translated } from "../../core/types";
import { DT, Lander, type LandLevel } from "./engine";

/** One decimal place, or two, with an explicit sign kept aligned. */
const fixed = (v: number, digits: number) => (Math.abs(v) < 10 ** -digits / 2 ? 0 : v).toFixed(digits);

export const landSafeEngine: Engine = {
  create(ctx: ActivityContext, levelFiles: LevelFile[]) {
    const levels = levelFiles.flatMap((f) => f.data as LandLevel[]);
    const res = (f: string) => ctx.asset(`activities/land_safe/resource/${f}`);
    const root = ctx.root;
    root.classList.add("land-safe");
    root.style.backgroundImage = `url("${res("background.svg")}")`;

    const ground = el("img", { className: "ls-ground", src: res("ground.svg"), alt: "" });
    const pad = el("img", { className: "ls-pad", alt: "" });
    const bottomFlame = el("img", { className: "ls-flame bottom", src: res("engine.svg"), alt: "" });
    const leftFlame = el("img", { className: "ls-flame left", src: res("engine.svg"), alt: "" });
    const rightFlame = el("img", { className: "ls-flame right", src: res("engine.svg"), alt: "" });
    const rocketImg = el("img", { className: "ls-rocket-img", src: res("rocket.svg"), alt: "" });
    const rocket = el("div", { className: "ls-rocket" }, bottomFlame, leftFlame, rightFlame, rocketImg);
    const explosion = el("div", { className: "ls-explosion" });

    const line = () => el("div", { className: "ls-text" });
    const fuelText = line();
    const altText = line();
    const velText = line();
    const accText = line();
    const meterCursor = el("div", { className: "ls-meter-cursor" });
    const meterBase = el("div", { className: "ls-meter-base" });
    const meter = el("div", { className: "ls-meter" }, meterBase, meterCursor);
    const planetText = line();
    const gravityText = line();
    const osd = el("div", { className: "ls-osd" }, fuelText, altText, velText, accText, meter, planetText, gravityText);

    const button = (icon: string, label: string) => {
      const b = el("button", { type: "button", className: "ls-control" }, el("img", { src: ctx.asset(`core/resource/${icon}.svg`), alt: "" }));
      b.setAttribute("aria-label", label);
      return b;
    };
    const up = button("arrow_up", "↑");
    const down = button("arrow_down", "↓");
    const left = button("arrow_left", "←");
    const right = button("arrow_right", "→");
    const upDown = el("div", { className: "ls-updown" }, up, down);
    const leftRight = el("div", { className: "ls-leftright" }, left, right);
    const ok = el("button", { type: "button", className: "ls-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", "OK");
    root.append(ground, pad, rocket, explosion, osd, upDown, leftRight, ok);

    let level: LandLevel = levels[0];
    let sim: Lander | null = null;
    let running = false;
    let raf = 0;
    let last = 0;
    let acc = 0;
    let intro: ReturnType<typeof showTutorial> | null = null;
    // geometry, pixels
    let W = 0;
    let H = 0;
    let surfaceY = 0;
    let ppm0 = 1;
    let zoom = 1;
    let zoomStack: number[] = [];
    let padPx = { x: 0, w: 0, h: 0 };

    function init() {
      cancelAnimationFrame(raf);
      running = false;
      intro?.close();
      intro = null;
      W = root.clientWidth;
      H = root.clientHeight;
      if (!W || !H) return;
      const scale = H / 400;
      const rocketW = 28 * scale;
      const rocketH = (rocketW / 232.15) * 385.29;
      const padW = 66 * scale;
      const padH = (padW / 7) * 2;
      const groundH = H / 7;
      surfaceY = H - groundH / 2;
      // the SVG keeps its aspect ratio in an <img>: stretch it like upstream
      ground.style.width = `${W}px`;
      ground.style.transform = `scaleY(${groundH / ((W * 400) / 2000)})`;
      const altPx = surfaceY - 10 - rocketH - 1;
      ppm0 = altPx / level.alt;
      zoom = 1;
      zoomStack = [];
      const osdW = osd.offsetWidth || 120;
      const maxX = Math.max(21, W - osdW - padW - rocketW);
      const rx = Math.random() * (maxX - 20) + 20;
      // keep the pad off the bar (upstream hides the bar in this activity)
      const bar = document.querySelector(".bar")?.getBoundingClientRect();
      const box = root.getBoundingClientRect();
      const barRight = bar && bar.top - box.top < surfaceY ? bar.right - box.left + 10 : 0;
      const minPad = Math.max(leftRight.offsetWidth + 10, barRight);
      const maxPad = Math.max(minPad + 1, W - upDown.offsetWidth - osdW - padW);
      padPx = { x: Math.min(W - padW - 10, Math.random() * (maxPad - minPad) + minPad), w: padW, h: padH };
      sim = new Lander(level, { rocketW: rocketW / ppm0, rocketH: rocketH / ppm0, padX: padPx.x / ppm0, padW: padW / ppm0, padH: padH / ppm0 }, (rx + rocketW / 2) / ppm0);
      root.classList.remove("crashed", "landed");
      planetText.textContent = ctx.tr(level.planet as Translated);
      gravityText.textContent = ctx.t("lsGravity").replace("%1", String(Math.round(level.gravity * 100) / 100));
      draw();
      if (level.intro) {
        ok.hidden = true;
        intro = showTutorial(ctx, [{ text: ctx.tr(level.intro as Translated), rich: true }], () => {
          intro = null;
          go();
        }, true);
      } else ok.hidden = false;
    }

    function go() {
      if (running || !sim || sim.over) return;
      ok.hidden = true;
      running = true;
      last = performance.now();
      acc = 0;
      raf = requestAnimationFrame(frame);
    }

    const ppm = () => ppm0 * zoom;
    const sx = (xm: number) => W / 2 + (xm * ppm0 - W / 2) * zoom;
    const sy = (hm: number) => surfaceY - hm * ppm();

    function draw() {
      if (!sim) return;
      const g = sim.geo;
      const rw = g.rocketW * ppm();
      const rh = g.rocketH * ppm();
      const cx = sx(sim.x);
      const cy = sy(sim.cy);
      Object.assign(rocket.style, { width: `${rw}px`, height: `${rh}px`, transform: `translate(${cx - rw / 2}px, ${cy - rh / 2}px) rotate(${sim.rotation}deg)` });
      const bw = rw * 0.5 + rw * sim.accel;
      Object.assign(bottomFlame.style, { width: `${bw}px`, height: sim.accel > 0 ? `${bw * 2}px` : "0" });
      for (const [f, a] of [
        [leftFlame, sim.leftAccel],
        [rightFlame, sim.rightAccel],
      ] as const) {
        const w = a > 0 ? rw * 0.2 + rw * a : 0;
        Object.assign(f.style, { width: `${w}px`, height: `${w * 2 + w * a}px` });
      }
      Object.assign(explosion.style, { width: `${rw * 3}px`, height: `${rw * 3}px`, transform: `translate(${cx - rw * 1.5}px, ${cy - rw * 1.5}px)` });
      const pw = padPx.w * zoom;
      const ph = padPx.h * zoom;
      pad.src = res(`landing${sim.padColor}.svg`);
      Object.assign(pad.style, { width: `${pw}px`, height: `${ph}px`, transform: `translate(${sx(sim.geo.padX)}px, ${surfaceY - ph}px)` });

      const altitude = Math.max(0, Math.round(sim.alt));
      fuelText.textContent = ctx.t("lsFuel").replace("%1", String(sim.fuelPercent));
      altText.textContent = ctx.t("lsAltitude").replace("%1", String(altitude));
      velText.textContent = ctx.t("lsVelocity").replace("%1", fixed(sim.vy, 1));
      const va = sim.verticalAccel;
      accText.textContent = ctx.t("lsAcceleration").replace("%1", fixed(va, 2));
      const min = -level.gravity;
      const max = level.maxAccel * 10 - level.gravity;
      meter.style.setProperty("--zero", `${(-min / (max - min)) * 100}%`);
      meterCursor.style.bottom = `${Math.max(0, Math.min(1, (va - min) / (max - min))) * 100}%`;
      root.dataset.state = JSON.stringify({ x: sim.x, alt: sim.alt, vy: sim.vy, vx: sim.vx, padX: g.padX, padW: g.padW, accel: sim.accel, rot: sim.rotation, over: sim.over, zoom });
    }

    /** Zoom out above the top of the screen, back in when lower (changeZoom). */
    function checkZoom() {
      if (!sim) return;
      const top = sy(sim.cy) - (sim.geo.rocketH * ppm()) / 2;
      if (top < 0) {
        zoomStack.unshift(sim.alt);
        zoom /= 2;
      } else if (zoomStack.length && Math.round(sim.alt) < zoomStack[0] - 1) {
        zoomStack.shift();
        zoom *= 2;
      }
      // wrap around horizontally
      const rw = sim.geo.rocketW * ppm();
      const left = sx(sim.x) - rw / 2;
      if (left > W) sim.x -= (W + rw) / ppm();
      else if (left < -rw) sim.x += (W + rw) / ppm();
    }

    function frame(now: number) {
      if (!sim || !running) return;
      acc += Math.min(now - last, 250);
      last = now;
      while (acc >= DT * 1000) {
        acc -= DT * 1000;
        const outcome = sim.step();
        checkZoom();
        if (outcome) {
          running = false;
          draw();
          if (outcome === "landed") {
            root.classList.add("landed");
            ctx.bonus.good(() => ctx.nextLevel(), "lion");
          } else {
            root.classList.add("crashed");
            ctx.sounds.playFile("core/resource/sounds/crash.wav");
            ctx.bonus.bad(() => init(), "lion");
          }
          return;
        }
      }
      draw();
      raf = requestAnimationFrame(frame);
    }

    const act = (f: () => void) => (e: Event) => {
      e.preventDefault();
      if (!running) return;
      f();
      draw();
    };
    up.addEventListener("pointerdown", act(() => sim?.thrust(1)));
    down.addEventListener("pointerdown", act(() => sim?.thrust(-1)));
    for (const [b, dir] of [
      [left, -1],
      [right, 1],
    ] as const) {
      b.addEventListener("pointerdown", act(() => sim?.side(dir)));
      const release = () => sim?.side(dir, false);
      b.addEventListener("pointerup", release);
      b.addEventListener("pointercancel", release);
      b.addEventListener("pointerleave", release);
    }
    ok.addEventListener("click", go);

    const keyup = (e: KeyboardEvent) => {
      if (!running) return;
      if (e.key === "ArrowRight") sim?.side(1, false);
      else if (e.key === "ArrowLeft") sim?.side(-1, false);
    };
    window.addEventListener("keyup", keyup);

    let size = "";
    const ro = new ResizeObserver(() => {
      const key = `${root.clientWidth}x${root.clientHeight}`;
      if (key !== size && root.clientWidth) {
        size = key;
        init();
      }
    });
    ro.observe(root);

    return {
      levelCount: levels.length,
      setLevel(n: number) {
        level = levels[n];
        init();
      },
      onKey(e) {
        if (intro) return intro.key(e);
        if (!running) {
          if (e.key === "Enter" || e.key === " ") {
            if (!ok.hidden) go();
            return true;
          }
          return false;
        }
        if (!sim) return false;
        if (e.key === "ArrowUp") sim.thrust(1);
        else if (e.key === "ArrowDown") sim.thrust(-1);
        else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          const dir = e.key === "ArrowLeft" ? -1 : 1;
          if (level.mode === "simple" && e.repeat) return true;
          sim.side(dir);
        } else return false;
        draw();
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
