// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/digital_electricity: build digital
// circuits (inputs 0 and 1, switches, logic gates, comparator, BCD counter,
// BCD to 7 segment decoder, 7 segment display, signal generator, lights).
// The tutorial mode has 28 levels checked with the OK button; the free mode
// is an open play area. The editor itself is core/circuit.ts.

import { createCircuit, type Part, type PartDef } from "../../core/circuit";
import type { ActivityContext, Engine, Translated } from "../../core/types";
import { BCD_TABLE, check, evaluate, PERIOD_LABELS, PERIODS, SPECS, terminals, type DPart, type DWire, type TutorialLevel } from "./engine";

interface Dataset {
  components: Record<string, { imageName: string; width: number; height: number; toolTipText: Translated }>;
  componentList: string[];
  tutorialLevels: TutorialLevel[];
}

const INFO_IMAGE: Record<string, string> = { "SevenSegment.qml": "7SegmentDisplay.svg" };

export const digitalElectricityEngine: Engine = {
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
    const base = "activities/digital_electricity/resource/";
    let data: Dataset | null = null;
    let defs: Record<string, PartDef> = {};
    let level = 0;
    let solved = false;
    let tutorial: { close(): void; key(e: KeyboardEvent): boolean } | null = null;
    const timers = new Map<number, number>();
    const free = () => Number(ctx.settings.mode ?? 0) === 1;
    const name = (p: Part) => p.def.source.replace(".qml", "");

    const circuit = createCircuit({
      ctx,
      root: ctx.root,
      base,
      toolBase: base,
      background: `${base}texture02.webp`,
      toolbarTexture: `${base}texture01.webp`,
      canConnect(a, b, wires) {
        const ta = a.part.def.terminals[a.t].type;
        const tb = b.part.def.terminals[b.t].type;
        if (ta === tb) return false;
        const input = ta === "In" ? a : b;
        // an input takes a single wire
        return !wires.some((w) => (w.a.part === input.part && w.a.t === input.t) || (w.b.part === input.part && w.b.t === input.t));
      },
      onChange: refresh,
      onPartClick(p, e) {
        if (p.def.source === "Switch.qml") {
          p.state.on = !p.state.on;
          refresh();
        } else if (p.def.source === "SignalGenerator.qml") {
          // upstream's arrows: up (longer period) on the upper half, down below
          const r = p.img.getBoundingClientRect();
          const upper = e.clientY < r.top + r.height / 2;
          const i = (p.state.periodIndex as number) ?? 2;
          const ni = Math.max(0, Math.min(PERIODS.length - 1, i + (upper ? 1 : -1)));
          if (ni !== i && e.clientX > r.left + r.width * 0.45) {
            p.state.periodIndex = ni;
            p.state.value = 1;
            startGenerator(p);
            refresh();
          }
        }
      },
      info(p) {
        const n = name(p);
        const table = truthTable(n);
        return { text: ctx.t(`de${n}Info`), image: INFO_IMAGE[p.def.source], table, inputs: SPECS[p.def.source].inputs.length || 1 };
      },
      onOk: checkAnswer,
    });

    function truthTable(n: string): string[][] | undefined {
      const head: Record<string, string> = {
        AndGate: ctx.t("deAndGate_A_AND_B"),
        OrGate: ctx.t("deOrGate_A_OR_B"),
        XorGate: ctx.t("deXorGate_A_XOR_B"),
        NandGate: ctx.t("deNandHead"),
        NorGate: ctx.t("deNorHead"),
      };
      const f: Record<string, (a: number, b: number) => number> = {
        AndGate: (a, b) => a & b,
        OrGate: (a, b) => a | b,
        XorGate: (a, b) => a ^ b,
        NandGate: (a, b) => Number(!(a & b)),
        NorGate: (a, b) => Number(!(a | b)),
      };
      if (f[n])
        return [
          ["A", "B", head[n]],
          ...[
            [0, 0],
            [0, 1],
            [1, 0],
            [1, 1],
          ].map(([a, b]) => [String(a), String(b), String(f[n](a, b))]),
        ];
      if (n === "NotGate") return [["A", ctx.t("deNotGate_NOT_A")], ["0", "1"], ["1", "0"]];
      if (n === "BCDToSevenSegment") return [["D", "C", "B", "A", "a", "b", "c", "d", "e", "f", "g"], ...BCD_TABLE.map((r) => r.map(String))];
      return undefined;
    }

    /** The editor's parts and wires, for the engine. */
    function model() {
      const parts: DPart[] = circuit.parts.map((p) => ({ id: p.id, source: p.def.source, state: p.state as DPart["state"] }));
      const wires: DWire[] = circuit.wires.map((w) => {
        const aIsOut = w.a.part.def.terminals[w.a.t].type === "Out";
        const out = aIsOut ? w.a : w.b;
        const inp = aIsOut ? w.b : w.a;
        return { from: { id: out.part.id, t: out.t }, to: { id: inp.part.id, t: inp.t } };
      });
      return { parts, wires };
    }

    function overlay(p: Part, images: string[]) {
      if (p.overlays.childElementCount !== images.length)
        p.overlays.replaceChildren(...images.map((f) => Object.assign(document.createElement("img"), { src: circuit.url(f), alt: "" })));
    }

    function refresh() {
      const { parts, wires } = model();
      const values = evaluate(parts, wires);
      for (const p of circuit.parts) {
        const v = values.get(p.id)!;
        const nIn = SPECS[p.def.source].inputs.length;
        switch (p.def.source) {
          case "DigitalLight.qml":
            p.img.src = circuit.url(v[0] ? "DigitalLightOn.svg" : "DigitalLightOff.svg");
            break;
          case "Switch.qml":
            p.img.src = circuit.url(p.state.on ? "switchOn.svg" : "switchOff.svg");
            break;
          case "SevenSegment.qml": {
            const bars = "ABCDEFG".split("").map((c) => `sevenSegmentDisplay${c}.svg`);
            overlay(p, bars);
            [...p.overlays.children].forEach((e, i) => ((e as HTMLElement).hidden = v[i] !== 1));
            break;
          }
          case "BCDToSevenSegment.qml": {
            overlay(
              p,
              "ABCDEFG".split("").map((c) => `BCDTo7Segment${c}_on.svg`),
            );
            [...p.overlays.children].forEach((e, i) => ((e as HTMLElement).hidden = v[nIn + i] !== 1));
            break;
          }
          case "SignalGenerator.qml": {
            // parts dropped from the toolbar start ticking here
            if (!timers.has(p.id)) {
              p.state.periodIndex ??= 2;
              p.state.value ??= 0;
              startGenerator(p);
            }
            if (!p.overlays.firstChild) {
              const label = document.createElement("span");
              label.className = "de-period";
              p.overlays.append(label);
            }
            const i = (p.state.periodIndex as number) ?? 2;
            const label = p.overlays.firstChild as HTMLElement;
            label.textContent = ctx.t("deSeconds").replace("%1", PERIOD_LABELS[i]);
            break;
          }
        }
      }
      for (const w of circuit.wires) {
        const out = w.a.part.def.terminals[w.a.t].type === "Out" ? w.a : w.b;
        w.el.classList.toggle("on", values.get(out.part.id)![out.t] === 1);
      }
      ctx.root.dataset.state = JSON.stringify({
        parts: circuit.parts.map((p) => [p.id, p.def.source, values.get(p.id)]),
        wires: wires.length,
      });
    }

    function startGenerator(p: Part) {
      clearInterval(timers.get(p.id));
      const period = PERIODS[(p.state.periodIndex as number) ?? 2];
      timers.set(
        p.id,
        window.setInterval(() => {
          if (!circuit.parts.includes(p)) {
            clearInterval(timers.get(p.id));
            timers.delete(p.id);
            return;
          }
          p.state.value = p.state.value ? 0 : 1;
          refresh();
        }, period * 1000),
      );
    }

    function add(source: string, x: number, y: number, destructible: boolean) {
      return circuit.addPart(defs[source], x, y, destructible);
    }

    function clearTimers() {
      for (const t of timers.values()) clearInterval(t);
      timers.clear();
    }

    function load() {
      if (!data) return;
      clearTimers();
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
      const placed = l.playAreaComponentList.map((s, i) => add(s, l.playAreaComponentPositionX[i], l.playAreaComponentPositionY[i], false));
      for (const [a, ta, b, tb] of l.wires) {
        const nIn = SPECS[placed[a].def.source].inputs.length;
        circuit.connect({ part: placed[a], t: nIn + ta }, { part: placed[b], t: tb }, false);
      }
      refresh();
      if (l.introMessage.length)
        import("../../core/tutorial").then(({ showTutorial }) => {
          tutorial = showTutorial(
            ctx,
            l.introMessage.map((m) => ({ text: typeof m === "string" ? m : ctx.tr(m) })),
            () => (tutorial = null),
            true,
          );
        });
    }

    function checkAnswer() {
      if (!data || free() || tutorial || solved) return;
      const l = data.tutorialLevels[level];
      const { parts, wires } = model();
      // the level's own parts come first, in order
      if (check(l, level, parts, wires)) {
        solved = true;
        ctx.bonus.good(() => ctx.nextLevel(), "tux");
      } else ctx.bonus.bad(() => undefined, "tux");
      refresh();
    }

    const ready = fetch(ctx.asset("activities/digital_electricity/tutorial.json"))
      .then((r) => r.json())
      .then((d: Dataset) => {
        data = d;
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
        level = 0;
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
        clearTimers();
        tutorial?.close();
        circuit.destroy();
      },
    };
  },
};
