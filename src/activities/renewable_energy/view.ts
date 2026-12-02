// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/renewable_energy/RenewableEnergy.qml with
// Hydro.qml, Wind.qml and Solar.qml: bring Tux's electrical network back
// up. Click the sun and the cloud for rain, start the dam and the
// transformers, the wind farm (level 2) and the solar panels (level 3),
// then switch the lights on without consuming more than is produced.
// Positions are upstream's, as fractions of the square landscape.

import "./renewable_energy.css";
import { el } from "../../core/core";
import { showTutorial } from "../../core/tutorial";
import type { ActivityContext, Engine } from "../../core/types";
import { BOAT_MS, Grid, LEVELS, VAPOR_MS, type Consumer } from "./engine";

export const renewableEnergyEngine: Engine = {
  create(ctx: ActivityContext) {
    const re = (f: string) => ctx.asset(`activities/renewable_energy/resource/${f}`);
    const wc = (f: string) => ctx.asset(`activities/watercycle/resource/${f}`);
    const root = ctx.root;
    root.classList.add("renewable-energy");
    root.style.backgroundImage = `url("${ctx.asset("activities/chess/resource/background-wood.svg")}")`;

    const scene = el("div", { className: "re-scene" });
    const img = (src: string, left: number, top: number | null, width: number, cls = "", z = 0) => {
      const e = el("img", { className: `re-img ${cls}`, src, alt: "" });
      e.style.left = `${left * 100}%`;
      if (top !== null) e.style.top = `${top * 100}%`;
      e.style.width = `${width * 100}%`;
      if (z) e.style.zIndex = String(z);
      scene.append(e);
      return e;
    };
    const meter = (cls: string, left: number, top: number, anchor: string, z = 60) => {
      const e = el("span", { className: `re-meter ${cls}` });
      Object.assign(e.style, { left: `${left * 100}%`, top: `${top * 100}%`, translate: anchor, zIndex: String(z) });
      scene.append(e);
      return e;
    };
    const clickable = (e: HTMLElement, f: () => void, part = "") => {
      e.classList.add("re-click");
      if (part) e.dataset.part = part;
      e.addEventListener("click", () => {
        if (!tutorial) {
          f();
          paint();
        }
      });
    };

    // -------------------------------------------------------- landscape
    img(wc("sky.svg"), 0, 0, 1, "re-sky", 1);
    const sun = img(wc("sun.svg"), 0.056, 0.056, 0.1, "re-sun", 2);
    img(wc("sea.svg"), 0, null, 1, "re-sea", 3);
    img(wc("landscape.svg"), 0, 0, 1, "re-landscape", 4);

    // ------------------------------------------------------------- wind
    const windCloud = img(re("wind/cloud_quiet.svg"), 0.764, 0.02, 0.225, "re-wind", 10);
    const windFarm = img(re("wind/wind_off.svg"), 0.733, 0.199, 0.119, "re-wind", 10);
    const windPowerWire = img(re("wind/wind_power_off.svg"), 0.699, 0.28, 0.065, "re-wind", 10);
    const windTransformer = img(re("transformer_off.svg"), 0.726, 0.241, 0.05, "re-wind", 11);
    const windMeter = meter("produce re-wind", 0.726, 0.266, "-100% -100%");
    const turbines = [
      [0.734, 0.126, 3200, 55],
      [0.778, 0.138, 3500, 54],
      [0.822, 0.15, 3100, 53],
    ].map(([l, t, d, z]) => {
      const blade = el("img", { className: "re-blade", src: re("wind/blade.svg"), alt: "" });
      blade.style.animationDuration = `${d}ms`;
      const mast = el("div", { className: "re-turbine re-wind" }, el("img", { src: re("wind/mast.svg"), alt: "" }), blade);
      Object.assign(mast.style, { left: `${l * 100}%`, top: `${t * 100}%`, width: "5.4%", zIndex: String(z) });
      scene.append(mast);
      return mast;
    });

    // ------------------------------------------------------------ solar
    const panelWire = img(re("solar/solar_wire_off.svg"), 0.783, 0.346, 0.103, "re-solar", 10);
    const solarWire = img(re("solar/solar_power_off.svg"), 0.78, 0.448, 0.098, "re-solar", 10);
    const solarTransformer = img(re("transformer_off.svg"), 0.866, 0.417, 0.05, "re-solar", 11);
    const solarMeter = meter("produce re-solar", 0.891, 0.417, "0 -100%");
    const solarPanel = img(re("solar/solar_panel_off.svg"), 0.771, 0.326, 0.093, "re-solar", 10);

    // ------------------------------------------------------------ hydro
    const vapor = img(wc("vapor.svg"), 0.056, 0.28, 0.1, "re-vapor", 31);
    const cloud = img(wc("cloud.svg"), 0.05, 0.05, 0, "re-cloud", 32);
    const rain = img(wc("rain.svg"), 0, 0.123, 0.146, "re-rain", 35);
    const river = img(wc("river.svg"), 0.292, 0.3309, 0.431, "re-fade", 40);
    const res1 = img(wc("reservoir1.svg"), 0.2948, 0.3309, 0.112, "re-fade", 40);
    const res2 = img(wc("reservoir2.svg"), 0.2691, 0.3309, 0.1604, "re-fade", 40);
    const res3 = img(wc("reservoir3.svg"), 0.2532, 0.3309, 0.1965, "re-fade", 40);
    const damWire = img(re("hydroelectric/damwire_off.svg"), 0.372, 0.45, 0.095, "", 44);
    const stepUpWire = img(re("hydroelectric/stepupwire_off.svg"), 0.478, 0.387, 0.265, "", 44);
    const dam = img(re("hydroelectric/dam_off.svg"), 0.299, 0.383, 0.102, "", 45);
    const stepUp = img(re("transformer_off.svg"), 0.445, 0.399, 0.07, "", 46);
    const stepUpMeter = meter("produce", 0.48, 0.399, "-100% -100%", 100);
    const boat = img(wc("boat.svg"), 0, null, 0.12, "re-boat", 51);
    const parked = img(wc("boat_parked.svg"), 0, null, 0.12, "re-parked", 51);

    // ------------------------------------------- distribution and consumers
    const stepDownWire = img(re("hydroelectric/stepdownwire_off.svg"), 0.623, 0.503, 0.154, "", 49);
    const stepDown = img(re("transformer_off.svg"), 0.727, 0.462, 0.07, "", 50);
    const produceMeter = meter("produce", 0.762, 0.462, "0 -100%");
    img(re("consumer_pole.svg"), 0.681, 0.514, 0.037, "", 50);
    const consumeMeter = meter("consume", 0.6995, 0.514, "-100% -100%");
    img(wc("tuxHouse.svg"), 0.765, 0.638, 0.036, "", 50);
    const tuxHouseOn = img(re("tux_house_on.svg"), 0.765, 0.638, 0.036, "", 50);
    img(wc("city.svg"), 0.44, 0.465, 0.202, "", 50);
    const smallLights = img(re("resident_smallon.svg"), 0.44, 0.465, 0.202, "", 51);
    const bigLights = img(re("resident_bigon.svg"), 0.44, 0.465, 0.202, "", 51);
    const tuxLights = img(re("lightsoff.svg"), 0.79, 0.557, 0.184, "", 50);
    const switches: Record<Consumer, HTMLImageElement> = {
      tux: img(re("off.svg"), 0.868, 0.722, 0.053, "re-switch", 52),
      small: img(re("off.svg"), 0.535, 0.608, 0.053, "re-switch", 52),
      big: img(re("off.svg"), 0.629, 0.608, 0.053, "re-switch", 52),
    };
    const meters: Record<Consumer, HTMLElement> = {
      tux: meter("consume", 0.8945, 0.722 + 0.053, "-50% 0"),
      small: meter("consume", 0.5615, 0.608 + 0.053, "-50% 0"),
      big: meter("consume", 0.6555, 0.608 + 0.053, "-50% 0"),
    };

    const warning = el("div", { className: "re-warning", textContent: ctx.t("reWarning") });
    warning.hidden = true;
    warning.addEventListener("click", () => (warning.hidden = true));
    const reload = el("button", { type: "button", className: "re-reload" }, el("img", { src: ctx.asset("core/resource/bar_reload.svg"), alt: "" }));
    reload.setAttribute("aria-label", "↻");
    root.append(scene, warning, reload);

    const grid = new Grid();
    let raf = 0;
    let last = 0;
    let lastVapor = 0;
    let vaporAnim: Animation | null = null;
    let boatAnim: Animation | null = null;
    let wasRaining = false;
    let wasHome = false;
    let won = false;
    let tutorial: ReturnType<typeof showTutorial> | null = null;
    let started = false;

    // ------------------------------------------------------------ clicks
    clickable(sun, () => grid.clickSun() && ctx.sounds.playFile("core/resource/sounds/bleep.wav"), "sun");
    clickable(cloud, () => grid.clickCloud(), "cloud");
    clickable(dam, () => grid.clickDam(), "dam");
    clickable(stepUp, () => grid.toggle("stepUp"), "stepUp");
    clickable(windCloud, () => grid.clickWind(), "windCloud");
    clickable(windTransformer, () => grid.toggle("windTransformer"), "windTransformer");
    clickable(solarPanel, () => grid.toggle("solarPanel"), "solarPanel");
    clickable(solarTransformer, () => grid.toggle("solarTransformer"), "solarTransformer");
    clickable(stepDown, () => grid.toggle("stepDown"), "stepDown");
    for (const c of ["tux", "small", "big"] as Consumer[])
      clickable(
        switches[c],
        () => {
          if (grid.clickSwitch(c) && !won) {
            won = true;
            ctx.bonus.good(() => ctx.nextLevel(), "flower");
          }
        },
        c,
      );
    reload.addEventListener("click", () => {
      if (tutorial) return;
      grid.reset();
      boatAnim?.cancel();
      won = false;
      paint();
    });

    // ----------------------------------------------------------- painting
    const src = (e: HTMLImageElement, s: string) => {
      if (!e.src.endsWith(s)) e.src = s;
    };
    function paint() {
      const g = grid;
      root.classList.toggle("sun-up", g.sunUp);
      root.classList.toggle("raining", g.rain);
      root.classList.toggle("level-wind", g.level > 0);
      root.classList.toggle("level-solar", g.level > 1);
      root.classList.toggle("tux-home", g.tuxHome);
      root.classList.toggle("sailing", g.boatSailing);
      const size = g.cloudSize;
      Object.assign(cloud.style, { width: `${size * 25.6}%`, left: `${(0.05 + 0.33 * size) * 100}%`, opacity: String(g.cloudUp ? Math.min(1, (g.time - g.cloudSince) / 5000) : 0) });
      rain.style.left = `${(0.05 + 0.33 * size + size * 0.256 * 0.25) * 100}%`;
      cloud.classList.toggle("active", g.cloudClickable);
      river.classList.toggle("on", g.river > 0);
      res1.classList.toggle("on", g.river > 0.2);
      res2.classList.toggle("on", g.river > 0.5);
      res3.classList.toggle("on", g.river > 0.8);
      dam.classList.toggle("active", g.river > 0);
      src(dam, re(`hydroelectric/dam_${g.dam ? "on" : "off"}.svg`));
      src(damWire, re(`hydroelectric/damwire_${g.damPower ? "on" : "off"}.svg`));
      src(stepUp, re(`transformer_${g.stepUp ? "on" : "off"}.svg`));
      src(stepUpWire, re(`hydroelectric/stepupwire_${g.hydroPower ? "on" : "off"}.svg`));
      stepUpMeter.textContent = `${g.hydroPower}W`;
      src(windCloud, re(`wind/cloud_${g.windBlowing ? "blowing" : "quiet"}.svg`));
      src(windFarm, re(`wind/wind_${g.turbinePower ? "on" : "off"}.svg`));
      src(windPowerWire, re(`wind/wind_power_${g.windPower ? "on" : "off"}.svg`));
      src(windTransformer, re(`transformer_${g.windTransformer ? "on" : "off"}.svg`));
      windMeter.textContent = `${g.windPower}W`;
      for (const t of turbines) t.classList.toggle("spinning", g.windBlowing);
      src(solarPanel, re(`solar/solar_panel_${g.panelPower ? "on" : "off"}.svg`));
      src(panelWire, re(`solar/solar_wire_${g.panelPower ? "on" : "off"}.svg`));
      src(solarWire, re(`solar/solar_power_${g.solarPower ? "on" : "off"}.svg`));
      src(solarTransformer, re(`transformer_${g.solarTransformer ? "on" : "off"}.svg`));
      solarMeter.textContent = `${g.solarPower}W`;
      src(stepDown, re(`transformer_${g.stepDown ? "on" : "off"}.svg`));
      src(stepDownWire, re(`hydroelectric/stepdownwire_${g.powerIn ? "on" : "off"}.svg`));
      produceMeter.textContent = `${g.powerIn}W`;
      consumeMeter.textContent = `${g.powerOut}W`;
      tuxHouseOn.hidden = !g.on.tux;
      parked.hidden = !g.tuxHome;
      boat.hidden = g.tuxHome;
      tuxLights.hidden = switches.tux.hidden = meters.tux.hidden = !g.tuxHome;
      switches.small.hidden = meters.small.hidden = g.level < 1;
      switches.big.hidden = meters.big.hidden = g.level < 2;
      smallLights.hidden = !(g.level > 0 && g.on.small);
      bigLights.hidden = !(g.level > 0 && g.on.big);
      src(tuxLights, re(g.on.tux ? "lightson.svg" : "lightsoff.svg"));
      for (const c of ["tux", "small", "big"] as Consumer[]) {
        src(switches[c], re(g.on[c] ? "on.svg" : "off.svg"));
        meters[c].textContent = `${g.consumed(c)}W`;
      }
      if (g.overload) {
        g.overload = false;
        warning.hidden = false;
      }
      if (g.vaporRuns !== lastVapor) {
        lastVapor = g.vaporRuns;
        vaporAnim?.cancel();
        if (g.vaporRuns)
          vaporAnim = vapor.animate(
            [
              { top: "28%", opacity: 0 },
              { top: "28%", opacity: 1, offset: 200 / VAPOR_MS },
              { top: "10%", opacity: 1 },
            ],
            { duration: VAPOR_MS },
          );
      }
      if (g.rain && !wasRaining) ctx.sounds.playFile("core/resource/sounds/water.wav");
      wasRaining = g.rain;
      if (g.tuxHome && !wasHome && started) ctx.sounds.playFile("activities/watercycle/resource/harbor2.wav");
      wasHome = g.tuxHome;
      root.dataset.state = JSON.stringify({ in: g.powerIn, out: g.powerOut, river: Math.round(g.river * 100) / 100, home: g.tuxHome, on: g.on, cloud: g.cloudClickable, level: g.level });
    }

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(200, now - (last || now));
      last = now;
      if (tutorial) return;
      grid.advance(dt);
      paint();
    }

    function layout() {
      const W = root.clientWidth;
      const H = root.clientHeight;
      if (!W || !H) return;
      const bar = probe.offsetHeight || 64;
      const side = Math.min(H - bar * 1.2, W);
      Object.assign(scene.style, { width: `${side}px`, height: `${side}px`, left: `${(W - side) / 2}px`, top: `${Math.max(0, (H - side) / 2 - bar * 0.6)}px` });
      root.style.setProperty("--side", `${side}px`);
    }
    const probe = el("div", { className: "re-probe" });
    root.append(probe);
    const ro = new ResizeObserver(layout);
    ro.observe(root);
    raf = requestAnimationFrame(frame);

    return {
      levelCount: LEVELS,
      setLevel(n: number) {
        grid.level = n;
        won = false;
        paint();
        if (started) return;
        tutorial = showTutorial(
          ctx,
          [0, 1, 2, 3].map((i) => ({ text: ctx.t(`reIntro${i}`) })),
          () => {
            tutorial = null;
            started = true;
            grid.start();
            ctx.sounds.playFile("activities/watercycle/resource/harbor1.wav");
            boatAnim = boat.animate([{ left: "0%" }, { left: "88%" }], { duration: BOAT_MS, easing: "ease-in-out", fill: "forwards" });
          },
          true,
        );
      },
      onKey(e) {
        if (tutorial) return tutorial.key(e);
        return false;
      },
      destroy() {
        cancelAnimationFrame(raf);
        vaporAnim?.cancel();
        tutorial?.close();
        ro.disconnect();
      },
    };
  },
};
