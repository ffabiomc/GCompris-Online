// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/watercycle/Watercycle.qml: click the sun,
// the cloud, the pump, the sewage plant and the shower, in the order of the
// water cycle, before Tux's boat reaches home. Positions are upstream's,
// as fractions of the square landscape.

import "./watercycle.css";
import { el } from "../../core/core";
import { showTutorial } from "../../core/tutorial";
import type { ActivityContext, Engine } from "../../core/types";
import { BOAT_MS, Cycle, VAPOR_MS } from "./engine";

export const watercycleEngine: Engine = {
  create(ctx: ActivityContext) {
    const res = (f: string) => ctx.asset(`activities/watercycle/resource/${f}`);
    const root = ctx.root;
    root.classList.add("watercycle");
    root.style.backgroundImage = `url("${ctx.asset("activities/chess/resource/background-wood.svg")}")`;

    const img = (name: string, left: number, top: number | null, width: number, extra = "") => {
      const e = el("img", { className: `wc-img ${extra}`, src: res(`${name}.svg`), alt: "" });
      e.style.left = `${left * 100}%`;
      if (top !== null) e.style.top = `${top * 100}%`;
      e.style.width = `${width * 100}%`;
      return e;
    };
    const sky = img("sky", 0, 0, 1, "wc-sky");
    const sea = img("sea", 0, null, 1, "wc-sea");
    const landscape = img("landscape", 0, 0, 1, "wc-landscape");
    const sun = img("sun", 0.056, 0.256, 0.1, "wc-sun wc-click");
    const vapor = img("vapor", 0.056, 0.28, 0.1, "wc-vapor");
    const cloud = img("cloud", 0.05, 0.05, 0, "wc-cloud");
    const rain = img("rain", 0, 0.123, 0.146, "wc-rain");
    const river = img("river", 0.292, 0.3309, 0.431, "wc-fade");
    const res1 = img("reservoir1", 0.2948, 0.3309, 0.112, "wc-fade");
    const res2 = img("reservoir2", 0.2691, 0.3309, 0.1604, "wc-fade");
    const res3 = img("reservoir3", 0.2532, 0.3309, 0.1965, "wc-fade");
    const pump = img("motor", 0.371, 0.367, 0.083, "wc-click wc-pump");
    const fillpipe = img("fillwater", 0.422, 0.405, 0.354, "wc-pipe wc-fill");
    const sewage = img("waste", 0.682, 0.778, 93.334724 / 67.611916 * 0.144, "wc-click wc-sewage");
    const wastepipe = img("wastewater", 0.536, 0.597, 0.275, "wc-pipe wc-wastep");
    const towerFill = el("img", { className: "wc-towerfill", src: res("watertowerfill.svg"), alt: "" });
    const tower = el("div", { className: "wc-tower" }, el("img", { src: res("watertower.svg"), alt: "" }), towerFill);
    Object.assign(tower.style, { left: "68.6%", top: "22.6%", width: "13.5%" });
    const shower = img("shower", 0.791, 0.557, 0.184, "wc-click wc-shower");
    const tuxbath = img("tuxbath", 0.791, 0.557, 0.184, "wc-tuxbath");
    const city = img("city", 0.44, 0.465, 0.202);
    const tuxHouse = img("tuxHouse", 0.765, 0.638, 0.036);
    const boat = img("boat", 0, null, 0.12, "wc-boat");
    const parked = img("boat_parked", 0, null, 0.12, "wc-parked");
    const scene = el("div", { className: "wc-scene" }, sky, sun, sea, landscape, vapor, river, res1, res2, res3, fillpipe, wastepipe, cloud, rain, sewage, tower, shower, tuxbath, city, tuxHouse, pump, parked, boat);
    const info = el("div", { className: "wc-info" });
    const reloadButton = el("button", { type: "button", className: "wc-reload" }, el("img", { src: ctx.asset("core/resource/bar_reload.svg"), alt: "" }));
    reloadButton.setAttribute("aria-label", "↻");
    reloadButton.addEventListener("click", () => !tutorial && reload());
    root.append(scene, info, reloadButton);

    let sim = new Cycle();
    let raf = 0;
    let last = 0;
    let lastInfo = "";
    let lastVapor = 0;
    let vaporAnim: Animation | null = null;
    let boatAnim: Animation | null = null;
    let wasRaining = false;
    let tutorial: ReturnType<typeof showTutorial> | null = null;

    function startCycle() {
      sim.startBoat();
      ctx.sounds.playFile("activities/watercycle/resource/harbor1.wav");
      boatAnim?.cancel();
      boatAnim = boat.animate([{ left: "0%" }, { left: "88%" }], { duration: BOAT_MS, easing: "ease-in-out", fill: "forwards" });
    }

    function paint() {
      root.classList.toggle("sun-up", sim.sunUp);
      root.classList.toggle("cloud-up", sim.cloudUp);
      root.classList.toggle("raining", sim.rain);
      root.classList.toggle("pump-on", sim.pump);
      root.classList.toggle("sewage-on", sim.sewage);
      root.classList.toggle("shower-on", sim.shower);
      root.classList.toggle("parked", sim.boatParked);
      river.classList.toggle("on", sim.river > 0);
      res1.classList.toggle("on", sim.river > 0.2);
      res2.classList.toggle("on", sim.river > 0.5);
      res3.classList.toggle("on", sim.river > 0.8);
      towerFill.style.scale = String(sim.tower);
      pump.classList.toggle("active", sim.river > 0.2);
      sewage.classList.toggle("active", sim.river > 0 && sim.pump);
      cloud.classList.toggle("active", sim.cloudClickable);
      // the vapor rises twice
      if (sim.vaporRuns !== lastVapor) {
        lastVapor = sim.vaporRuns;
        vaporAnim?.cancel();
        if (sim.vaporRuns)
          vaporAnim = vapor.animate(
            [
              { top: "28%", opacity: 0 },
              { top: "28%", opacity: 1, offset: 200 / VAPOR_MS },
              { top: "10%", opacity: 1 },
            ],
            { duration: VAPOR_MS },
          );
      }
      if (sim.rain && !wasRaining) ctx.sounds.playFile("core/resource/sounds/water.wav");
      wasRaining = sim.rain;
      // after the cycle, only the "done" text stays
      const key = sim.cycleDone && sim.info !== "done" ? "" : sim.info;
      if (key !== lastInfo) {
        lastInfo = key;
        info.classList.add("fade");
        window.setTimeout(() => {
          info.textContent = key ? ctx.t(`wc_${key}`) : "";
          info.hidden = !key;
          info.classList.remove("fade");
        }, 200);
      }
      root.dataset.state = JSON.stringify({ info: sim.info, river: Math.round(sim.river * 100) / 100, tower: Math.round(sim.tower * 100) / 100, parked: sim.boatParked, shower: sim.shower, done: sim.cycleDone });
    }

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(200, now - (last || now));
      last = now;
      if (tutorial) return;
      const wasParked = sim.boatParked;
      sim.advance(dt);
      if (sim.boatParked && !wasParked) ctx.sounds.playFile("activities/watercycle/resource/harbor2.wav");
      paint();
    }

    const click = (e: HTMLElement, f: () => void) => e.addEventListener("click", () => !tutorial && f());
    click(sun, () => {
      if (sim.clickSun()) ctx.sounds.playFile("core/resource/sounds/bleep.wav");
    });
    click(cloud, () => sim.clickCloud());
    click(pump, () => sim.clickPump() && ctx.sounds.playFile("activities/watercycle/resource/bubble.wav"));
    click(sewage, () => sim.clickSewage() && ctx.sounds.playFile("activities/watercycle/resource/bubble.wav"));
    const showerClick = () => {
      if (!root.classList.contains("parked") && !sim.shower) return;
      const r = sim.clickShower();
      if (r !== "off") ctx.sounds.playFile("activities/watercycle/resource/apert.wav");
      if (r === "done") ctx.bonus.good(() => {}, "smiley");
    };
    click(shower, showerClick);
    click(tuxbath, showerClick);

    function layout() {
      const W = root.clientWidth;
      const H = root.clientHeight;
      if (!W || !H) return;
      const probe = parseFloat(getComputedStyle(root).getPropertyValue("--bar-px")) || barProbe.offsetHeight || 64;
      const vertical = W < H - probe * 1.2;
      const side = vertical ? W : H - probe * 1.2;
      Object.assign(scene.style, { width: `${side}px`, height: `${side}px`, left: vertical ? "0" : "10px", top: vertical ? `${H - probe * 1.2 - side}px` : "0" });
      root.classList.toggle("vertical", vertical);
      const textOnSide = !vertical && W > side * 1.5;
      if (vertical) Object.assign(info.style, { left: "0", width: `${side}px`, maxHeight: `${H - probe * 1.2 - side + side * 0.3}px` });
      else if (textOnSide) Object.assign(info.style, { left: `${side + 20}px`, width: `${W - side - 30}px`, maxHeight: "" });
      else Object.assign(info.style, { left: `${W / 2}px`, width: `${W / 2 - 10}px`, maxHeight: "" });
    }
    const barProbe = el("div", { className: "wc-probe" });
    root.append(barProbe);
    const ro = new ResizeObserver(layout);
    ro.observe(root);
    raf = requestAnimationFrame(frame);

    function reload() {
      sim = new Cycle();
      lastVapor = 0;
      vaporAnim?.cancel();
      startCycle();
      lastInfo = "";
      paint();
    }

    return {
      levelCount: 1,
      setLevel() {
        if (tutorial) return;
        tutorial = showTutorial(
          ctx,
          [0, 1, 2, 3].map((i) => ({ text: ctx.t(`wcIntro${i}`) })),
          () => {
            tutorial = null;
            reload();
          },
          true,
        );
        paint();
      },
      onKey(e) {
        if (tutorial) return tutorial.key(e);
        if (e.key === "F5" || (e.key === "r" && !e.ctrlKey)) {
          reload();
          return true;
        }
        return false;
      },
      destroy() {
        cancelAnimationFrame(raf);
        tutorial?.close();
        ro.disconnect();
      },
    };
  },
};
