// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/analog_electricity: build electrical
// circuits with batteries, bulbs, switches, connectors, a resistor, a
// rheostat and a red LED. The circuit is solved with cktsim.js as upstream:
// voltages and currents are shown under the parts, a short circuit gives a
// warning, too much power breaks a bulb or an LED (a click repairs it once
// disconnected). The tutorial mode has 13 levels checked with the OK
// button; the free mode is an open play area. The editor is core/circuit.ts.

import { createCircuit, type Part, type PartDef } from "../../core/circuit";
import type { ActivityContext, Engine, Translated } from "../../core/types";
import { setTranslate } from "./cktsim.js";
import { check, simulate, SPECS, terminals, type AnalogLevel, type APart, type AWire, type Simulation } from "./engine";

interface Dataset {
  components: Record<string, { imageName: string; width: number; height: number; toolTipText: Translated }>;
  componentList: string[];
  tutorialLevels: AnalogLevel[];
}

const WIRE_COLORS = ["#72559b", "#094386", "#97509e", "#2890d4", "#407a52", "#fee348", "#a3ca4b", "#ea6712", "#f4819a", "#b82c58", "#6b4a36", "#d42e2e", "#e9dfc9"];
const LABELLED = new Set(["Battery.qml", "Bulb.qml", "Resistor.qml", "Rheostat.qml"]);

export const analogElectricityEngine: Engine = {
  settings: () => [
    {
      type: "choice",
      key: "mode",
      label: "mode",
      default: 0,
      choices: [
        { value: 0, label: "deTutorialMode" },
        { value: 1, label: "deFreeMode" },
      ],
    },
  ],
  create(ctx: ActivityContext) {
    const base = "activities/analog_electricity/resource/";
    const digital = "activities/digital_electricity/resource/";
    const warnings: Record<string, string> = {};
    setTranslate((s) => warnings[s] ?? s);
    let data: Dataset | null = null;
    let defs: Record<string, PartDef> = {};
    let level = 0;
    let solved = false;
    let invalid = false;
    let tutorial: { close(): void; key(e: KeyboardEvent): boolean } | null = null;
    let pending = 0;
    const free = () => Number(ctx.settings.mode ?? 0) === 1;

    const circuit = createCircuit({
      ctx,
      root: ctx.root,
      base,
      toolBase: digital,
      background: `${digital}texture02.webp`,
      toolbarTexture: `${digital}texture01.webp`,
      canConnect: () => true,
      onChange: schedule,
      onPartClick(p) {
        const s = p.def.source;
        if (s === "Switch1.qml" || s === "Switch2.qml") {
          p.state.on = !p.state.on;
          schedule();
        } else if ((s === "Bulb.qml" || s === "RedLed.qml") && p.state.broken && connected(p) < p.def.terminals.length) {
          // repairComponent
          p.state.broken = false;
          schedule();
        }
      },
      info: (p) => ({ text: ctx.t(`an${p.def.source.replace(".qml", "")}Info`) }),
      onOk: checkAnswer,
    });

    const connected = (p: Part) => p.def.terminals.filter((_, t) => circuit.wires.some((w) => (w.a.part === p && w.a.t === t) || (w.b.part === p && w.b.t === t))).length;

    function model() {
      const parts: APart[] = circuit.parts.map((p) => ({ id: p.id, source: p.def.source, state: p.state as APart["state"] }));
      const wires: AWire[] = circuit.wires.map((w) => ({ a: { id: w.a.part.id, t: w.a.t }, b: { id: w.b.part.id, t: w.b.t } }));
      return { parts, wires };
    }

    /** restartTimer: the netlist is solved a moment after a change. */
    function schedule() {
      clearTimeout(pending);
      pending = window.setTimeout(refresh, 60);
    }

    function img(p: Part, key: string, src: string) {
      let e = p.overlays.querySelector<HTMLImageElement>(`[data-k="${key}"]`);
      if (!e) {
        e = Object.assign(document.createElement("img"), { alt: "" });
        e.dataset.k = key;
        p.overlays.append(e);
      }
      if (!e.src.endsWith(src)) e.src = circuit.url(src);
      return e;
    }

    function label(p: Part, text: string | null) {
      let e = p.el.querySelector<HTMLElement>(".an-label");
      if (!e) {
        e = document.createElement("div");
        e.className = "an-label";
        p.el.append(e);
      }
      e.hidden = text === null;
      if (text !== null) e.innerText = text;
      e.style.rotate = `${-p.angle}deg`;
    }

    function wireColors() {
      // one colour per net, as upstream's colorIndex
      const parent = new Map<string, string>();
      const find = (k: string): string => {
        const x = parent.get(k) ?? k;
        if (x === k) return k;
        const r = find(x);
        parent.set(k, r);
        return r;
      };
      for (const w of circuit.wires) parent.set(find(`${w.a.part.id}:${w.a.t}`), find(`${w.b.part.id}:${w.b.t}`));
      const colors = new Map<string, string>();
      for (const w of circuit.wires) {
        const net = find(`${w.a.part.id}:${w.a.t}`);
        if (!colors.has(net)) colors.set(net, WIRE_COLORS[colors.size % WIRE_COLORS.length]);
        w.el.style.stroke = colors.get(net)!;
      }
    }

    function refresh() {
      const { parts, wires } = model();
      let sim: Simulation;
      try {
        sim = simulate(parts, wires, (s) => warnings[s] ?? s);
      } catch {
        sim = { warning: "", results: new Map() };
      }
      invalid = !!sim.warning;
      if (invalid) circuit.showInfo({ text: sim.warning });
      const showValues = free() || level >= 5;
      for (const p of circuit.parts) {
        const r = sim.results.get(p.id);
        const s = p.def.source;
        const n = connected(p);
        if (s === "Bulb.qml") {
          p.img.src = circuit.url(p.state.broken ? "bulb_blown.svg" : "bulb.svg");
          const light = p.state.broken || !r ? 0 : r.light;
          img(p, "filament", "bulb_light.svg").style.opacity = light > 0 ? "1" : "0";
          img(p, "max", "bulb_max.svg").style.opacity = String(light);
        } else if (s === "RedLed.qml") {
          p.img.src = circuit.url(p.state.broken ? "red_led_broken.svg" : "red_led_off.svg");
          img(p, "on", "red_led_on.svg").style.opacity = !p.state.broken && r?.light ? "1" : "0";
          img(p, "arrow", p.state.broken ? "red_led_arrowBroken.svg" : "red_led_arrow.svg");
        } else if (s === "Battery.qml") p.img.src = circuit.url(r?.dead ? "battery_dead.svg" : "battery.svg");
        else if (s === "Switch1.qml") p.img.src = circuit.url(p.state.on ? "switch_on.svg" : "switch_off.svg");
        else if (s === "Switch2.qml") p.img.src = circuit.url(p.state.on ? "switch2_on.svg" : "switch2_off.svg");
        else if (s === "Rheostat.qml") wiper(p);
        const show = LABELLED.has(s) && n >= 2 && !p.state.broken && showValues && r && !invalid;
        label(p, show ? `${ctx.t("anVolt").replace("%1", r!.voltage.toFixed(2))}\n${ctx.t("anAmp").replace("%1", r!.current.toFixed(3))}` : null);
      }
      wireColors();
      ctx.root.dataset.state = JSON.stringify({
        warning: invalid,
        parts: circuit.parts.map((p) => [p.def.source, sim.results.get(p.id), p.state]),
      });
    }

    /** The rheostat's slider (wiperArea of Rheostat.qml), dragged up and down. */
    function wiper(p: Part) {
      let w = p.overlays.querySelector<HTMLElement>(".an-wiper");
      if (!w) {
        w = document.createElement("div");
        w.className = "an-wiper ck-hotspot";
        const area = document.createElement("div");
        area.className = "an-wiper-area";
        const line = document.createElement("div");
        line.className = "an-wiper-line";
        area.append(line, w);
        p.overlays.append(area);
        w.addEventListener("pointerdown", (e) => {
          e.stopPropagation();
          e.preventDefault();
          const startY = e.clientY;
          const start = (p.state.wiper as number) ?? 0;
          const move = (ev: PointerEvent) => {
            const h = area.getBoundingClientRect().height * 0.8;
            p.state.wiper = Math.max(0, Math.min(1, start + (ev.clientY - startY) / (h || 1)));
            wiper(p);
            schedule();
          };
          const up = () => {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", up);
          };
          window.addEventListener("pointermove", move);
          window.addEventListener("pointerup", up);
        });
      }
      const g = circuit.painted(p);
      const area = w.parentElement!;
      Object.assign(area.style, {
        left: `${g.ox + g.pw * 0.085}px`,
        top: `${g.oy + g.ph * 0.3}px`,
        width: `${g.pw * 0.5}px`,
        height: `${g.ph * 0.4}px`,
      });
      const pos = (p.state.wiper as number) ?? 0;
      w.style.top = `${pos * 80}%`;
      // the wire from the slider to the middle terminal
      const line = area.firstElementChild as HTMLElement;
      const ah = g.ph * 0.4;
      const aw = g.pw * 0.5;
      const y1 = pos * 0.8 * ah + ah * 0.1;
      const dx = aw;
      const dy = ah / 2 - y1;
      Object.assign(line.style, { left: "50%", top: `${y1}px`, width: `${Math.hypot(dx, dy)}px`, rotate: `${Math.atan2(dy, dx)}rad` });
    }

    function load() {
      if (!data) return;
      tutorial?.close();
      tutorial = null;
      solved = false;
      if (free()) {
        circuit.reset(data.componentList.map((s) => defs[s]));
        circuit.setOk(false);
        refresh();
        return;
      }
      const l = data.tutorialLevels[level];
      circuit.reset(l.inputComponentList.map((s) => defs[s]));
      circuit.setOk(true);
      const placed = l.playAreaComponentList.map((s, i) => circuit.addPart(defs[s], l.playAreaComponentPositionX[i], l.playAreaComponentPositionY[i], false));
      for (const [a, ta, b, tb] of l.wires) circuit.connect({ part: placed[a], t: ta }, { part: placed[b], t: tb }, false);
      refresh();
      if (l.introMessage.length)
        import("../../core/tutorial").then(({ showTutorial }) => {
          tutorial = showTutorial(
            ctx,
            l.introMessage.map((m) => ({ text: typeof m === "string" ? m : ctx.tr(m), rich: true })),
            () => (tutorial = null),
            true,
          );
        });
    }

    function checkAnswer() {
      if (!data || free() || tutorial || solved) return;
      clearTimeout(pending);
      const { parts, wires } = model();
      circuit.hideInfo();
      if (check(data.tutorialLevels[level], level, parts, wires)) {
        solved = true;
        ctx.bonus.good(() => ctx.nextLevel(), "gnu");
      } else ctx.bonus.bad(() => undefined, "gnu");
      refresh();
    }

    const ready = fetch(ctx.asset("activities/analog_electricity/tutorial.json"))
      .then((r) => r.json())
      .then((d: Dataset) => {
        data = d;
        warnings["Warning! Circuit has a voltage source loop or a source shorted by a wire, please remove the wire causing the short."] = ctx.t("anWarn1");
        warnings["Warning! Simulator might produce meaningless results or no result with this circuit."] = ctx.t("anWarn2");
        defs = Object.fromEntries(
          Object.entries(d.components).map(([source, c]) => [
            source,
            { source, image: c.imageName, width: c.width, height: c.height, tooltip: c.toolTipText, terminalSize: SPECS[source].terminalSize, terminals: terminals(source) },
          ]),
        );
      });

    return {
      ready,
      get levelCount() {
        return free() ? 1 : (data?.tutorialLevels.length ?? 1);
      },
      setLevel(n: number) {
        level = n;
        load();
      },
      onSettingsChanged() {
        location.reload();
      },
      onKey(e: KeyboardEvent) {
        if (tutorial) return tutorial.key(e);
        if (e.key === "Enter") checkAnswer();
        else if (e.key === "+" || e.key === "=") circuit.zoom(1);
        else if (e.key === "-") circuit.zoom(-1);
        else if (e.key === "ArrowLeft") circuit.panBy(200, 0);
        else if (e.key === "ArrowRight") circuit.panBy(-200, 0);
        else if (e.key === "ArrowUp") circuit.panBy(0, 200);
        else if (e.key === "ArrowDown") circuit.panBy(0, -200);
        else return false;
        return true;
      },
      destroy() {
        clearTimeout(pending);
        tutorial?.close();
        circuit.destroy();
      },
    };
  },
};
