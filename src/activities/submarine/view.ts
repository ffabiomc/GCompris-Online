// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/submarine/Submarine.qml and Controls.qml:
// drive the submarine to the right edge with its engine, ballast tanks and
// diving planes, avoiding the ship, the whale, the rocks and the sea bottom,
// and grabbing the crown that opens the gate. The physics (Box2D upstream)
// is simulated in engine.ts. The keyboard keys are upstream's.

import "./submarine.css";
import { el } from "../../core/core";
import { showTutorial } from "../../core/tutorial";
import type { ActivityContext, Engine } from "../../core/types";
import { LEVELS, Submarine, Tank } from "./engine";

const TUTORIALS = [
  [0, 1, 2, 3],
  [4, 5, 6, 7, 8],
  [9, 10, 11, 12, 13, 14],
];

export const submarineEngine: Engine = {
  create(ctx: ActivityContext) {
    const res = (f: string) => ctx.asset(`activities/submarine/resource/${f}`);
    const root = ctx.root;
    root.classList.add("submarine");
    // upstream stretches these pictures; an SVG in <img> keeps its ratio, so scale it
    const stretch = (e: HTMLElement, iw: number, ih: number, w: number, h: number) =>
      Object.assign(e.style, { width: `${iw}px`, height: `${ih}px`, transform: `scale(${w / iw}, ${h / ih})` });

    const img = (cls: string, src: string) => el("img", { className: cls, src, alt: "" });
    const background = el("img", { className: "sm-stretch", src: res("background.svg"), alt: "" });
    const rocks = img("sm-rocks", res("rocks.svg"));
    const rock1 = img("sm-obj", ctx.asset("activities/mining/resource/stone1.svg"));
    const rock2 = img("sm-obj sm-rock2", ctx.asset("activities/mining/resource/stone2.svg"));
    const crown = img("sm-obj", res("crown.svg"));
    const sparkle = img("sm-obj sm-sparkle", ctx.asset("activities/mining/resource/sparkle.svg"));
    const ship = img("sm-obj sm-turn", res("boat.svg"));
    const whale = img("sm-obj sm-turn", res("whale.svg"));
    const sub = img("sm-obj sm-sub", res("submarine.svg"));
    const upperGate = el("div", { className: "sm-gate" });
    const lowerGate = el("div", { className: "sm-gate" });
    const scene = el("div", { className: "sm-scene" }, background, rocks, rock1, rock2, crown, sparkle, ship, whale, sub, upperGate, lowerGate);
    const board = img("sm-board sm-stretch", res("board.svg"));

    // ------------------------------------------------------------ controls
    const button = (src: string, label: string, onClick: () => void, cls = "") => {
      const b = el("button", { type: "button", className: `sm-button ${cls}` }, el("img", { src, alt: "" }));
      b.setAttribute("aria-label", label);
      b.addEventListener("click", () => {
        if (!tutorial) onClick();
        refresh();
      });
      return b;
    };
    const engineValue = el("span", { className: "sm-display-text" });
    const engineGroup = el(
      "div",
      { className: "sm-group" },
      el("div", { className: "sm-buttons" }, button(res("up.svg"), "+", () => sim.speedUp()), button(res("down.svg"), "−", () => sim.slowDown())),
      el("div", { className: "sm-display" }, engineValue),
    );
    const tankGroup = (label: string, tank: () => Tank) => {
      const water = el("div", { className: "sm-water" });
      const fill = button(res("vanne.svg"), `${label} +`, () => (tank().filling = !tank().filling), "sm-valve");
      const flush = button(res("vanne.svg"), `${label} −`, () => (tank().flushing = !tank().flushing), "sm-valve");
      const g = el(
        "div",
        { className: "sm-group" },
        el("div", { className: "sm-display" }, water, el("span", { className: "sm-display-text small", textContent: label })),
        el("div", { className: "sm-buttons" }, fill, flush),
      );
      return {
        g,
        paint() {
          const t = tank();
          water.style.height = `${(t.level / Tank.MAX) * 100}%`;
          fill.classList.toggle("on", t.filling);
          flush.classList.toggle("on", t.flushing);
        },
      };
    };
    const central = tankGroup(ctx.t("smCentral"), () => sim.central);
    const left = tankGroup(ctx.t("smLeft"), () => sim.left);
    const right = tankGroup(ctx.t("smRight"), () => sim.right);
    const rudder = img("sm-rudder", res("rudder.svg"));
    const planesGroup = el(
      "div",
      { className: "sm-group" },
      el("div", { className: "sm-display plain" }, rudder),
      el("div", { className: "sm-buttons" }, button(res("up.svg"), "+", () => sim.wingsUp()), button(res("down.svg"), "−", () => sim.wingsDown())),
    );
    const reload = el("button", { type: "button", className: "sm-reload" }, el("img", { src: ctx.asset("core/resource/bar_reload.svg"), alt: "" }));
    reload.setAttribute("aria-label", "↻");
    reload.addEventListener("click", () => restart());
    const controls = el("div", { className: "sm-controls" }, engineGroup, central.g, left.g, right.g, planesGroup);
    root.append(scene, board, controls, reload);

    let level = 0;
    let sim = new Submarine(0, 1, 1);
    let raf = 0;
    let last = 0;
    let acc = 0;
    let finished = false;
    let sparkleTimer = 0;
    let tutorial: ReturnType<typeof showTutorial> | null = null;

    function refresh() {
      engineValue.textContent = String(sim.finalVelocity * 1000);
      const two = sim.features.twoTanks;
      central.g.hidden = two;
      left.g.hidden = right.g.hidden = !two;
      for (const t of [central, left, right]) t.paint();
      rudder.style.transform = `rotate(${(sim.wings / 2) * 30}deg)`;
    }

    function place(e: HTMLElement, x: number, y: number, w: number, h?: number) {
      e.style.left = `${x}px`;
      e.style.top = `${y}px`;
      e.style.width = `${w}px`;
      if (h !== undefined) e.style.height = `${h}px`;
    }

    function draw() {
      const f = sim.features;
      place(sub, sim.x, sim.y, sim.subW, sim.subH);
      sub.style.transform = `rotate(${sim.angle}deg)`;
      sub.src = res(sim.hit ? "submarine-broken.svg" : "submarine.svg");
      const c = sim.crown;
      crown.hidden = !f.crown || sim.crownCaptured;
      place(crown, c.x, c.y, c.w, c.h);
      place(sparkle, c.x, c.y, c.w, c.w * 0.7);
      rocks.hidden = !f.rocks;
      const rk = sim.rocks;
      rocks.style.left = `${rk.x}px`;
      rocks.style.top = `${rk.y}px`;
      stretch(rocks, 805, 138, rk.w, rk.h);
      rock1.hidden = !f.rock1;
      const r1 = sim.rock1;
      place(rock1, r1.x, r1.y, r1.w, r1.h);
      rock2.hidden = !f.rock2;
      const r2 = sim.rock2;
      place(rock2, r2.x, r2.y, r2.w, r2.h);
      ship.hidden = !f.ship;
      const s = sim.ship;
      place(ship, s.x, s.y, s.w, s.h);
      ship.classList.toggle("right", !sim.shipLeft);
      ship.src = res(sim.shipHit ? "boat-hit.svg" : "boat.svg");
      whale.hidden = !f.whale;
      const w = sim.whale;
      place(whale, w.x, w.y, w.w, w.h);
      whale.classList.toggle("right", !sim.whaleLeft);
      whale.src = res(sim.whaleHit ? "whale-hit.svg" : "whale.svg");
      upperGate.hidden = lowerGate.hidden = !f.gate;
      place(upperGate, sim.W - sim.gateW, -1, sim.gateW + 1, sim.gateHeight + 1);
      place(lowerGate, sim.W - sim.gateW, sim.gateClosedHeight(), sim.gateW + 1, sim.H - sim.gateClosedHeight());
      root.dataset.state = JSON.stringify({
        x: Math.round(sim.x),
        y: Math.round(sim.y),
        vx: Math.round(sim.vx * 10) / 10,
        crown: sim.crownCaptured,
        gate: sim.gateOpen,
        outcome: sim.outcome,
        W: sim.W,
        H: sim.H,
      });
    }

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(100, now - (last || now));
      last = now;
      if (tutorial || finished) return;
      acc += dt;
      let crownBefore = sim.crownCaptured;
      while (acc >= 16) {
        acc -= 16;
        const r = sim.step(16);
        if (sim.crownCaptured && !crownBefore) {
          crownBefore = true;
          sparkle.classList.add("show");
          clearTimeout(sparkleTimer);
          sparkleTimer = window.setTimeout(() => sparkle.classList.remove("show"), 3000);
        }
        if (r) {
          finished = true;
          if (r === "win") ctx.bonus.good(() => ctx.nextLevel(), "flower");
          else ctx.bonus.bad(() => restart(), "flower");
          break;
        }
      }
      refresh();
      draw();
    }

    function size() {
      return { W: scene.clientWidth, H: scene.clientHeight };
    }

    function restart() {
      const { W, H } = size();
      sim = new Submarine(level, W || 1, H || 1);
      finished = false;
      acc = 0;
      sparkle.classList.remove("show");
      refresh();
      draw();
    }

    function layout() {
      const { W, H } = size();
      if (!W || !H) return;
      const kx = W / sim.W;
      const ky = H / sim.H;
      const x = sim.x * kx;
      const y = sim.y * ky;
      sim.resize(W, H);
      sim.x = x;
      sim.y = y;
      stretch(background, 800, 520, W, H);
      stretch(board, 800, 178, W, H * 0.4);
      // button size: upstream's min(height / 2.5, width / 16), at least a finger's
      const ch = controls.clientHeight;
      const bs = Math.max(34, Math.min(ch / 2.5, (controls.clientWidth - 30) / 16, 70));
      root.style.setProperty("--bs", `${bs}px`);
      draw();
    }

    const ro = new ResizeObserver(layout);
    ro.observe(scene);
    raf = requestAnimationFrame(frame);

    const toggle = (t: Tank, k: "filling" | "flushing") => (t[k] = !t[k]);

    return {
      levelCount: LEVELS,
      setLevel(n: number) {
        level = n;
        tutorial?.close();
        tutorial = null;
        restart();
        if (n < 3)
          tutorial = showTutorial(
            ctx,
            TUTORIALS[n].map((i) => ({ text: ctx.t(`smTuto${i}`) })),
            () => (tutorial = null),
            true,
          );
      },
      onKey(e: KeyboardEvent) {
        if (tutorial) return tutorial.key(e);
        if (finished) return false;
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        const two = sim.features.twoTanks;
        if (k === "d" || k === "ArrowRight") sim.speedUp();
        else if (k === "a" || k === "ArrowLeft") sim.slowDown();
        else if (k === "w" || k === "ArrowUp") toggle(sim.central, "filling");
        else if (k === "s" || k === "ArrowDown") toggle(sim.central, "flushing");
        else if (k === "+" || k === "=") sim.wingsUp();
        else if (k === "-") sim.wingsDown();
        else if (k === "r" && two) toggle(sim.left, "filling");
        else if (k === "f" && two) toggle(sim.left, "flushing");
        else if (k === "t" && two) toggle(sim.right, "filling");
        else if (k === "g" && two) toggle(sim.right, "flushing");
        else return false;
        refresh();
        return true;
      },
      destroy() {
        cancelAnimationFrame(raf);
        clearTimeout(sparkleTimer);
        tutorial?.close();
        ro.disconnect();
      },
    };
  },
};
