// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/planegame/Planegame.qml, Plane.qml and Cloud.qml.

import "./planegame.css";
import { el } from "../../core/core";
import { soundFilenameForChar } from "../../core/voices";
import type { ActivityContext, Engine } from "../../core/types";
import { CloudPicker, cloudSpeed, planeLevels, touches, type PlaneLevel, type SequenceKind } from "./engine";

const RES = "activities/planegame/resource/";

interface Cloud {
  text: string;
  node: HTMLElement;
  x: number;
  y: number;
  w: number;
  h: number;
  /** px per ms (leftwards) */
  speed: number;
  touched: boolean;
  gone: boolean;
}

export const planegameEngine: Engine = {
  create(ctx: ActivityContext) {
    const kind = ctx.info.options.sequence as SequenceKind;
    const levels: PlaneLevel[] = planeLevels(kind, ctx.t("alphabet"));
    const root = ctx.root;
    root.classList.add("planegame");
    root.style.backgroundImage = `url("${ctx.asset("activities/planegame/desert_scene.svg")}")`;

    const sky = el("div", { className: "pg-sky" });
    const plane = el("img", { className: "pg-plane", src: ctx.asset(RES + "tuxhelico.svg"), alt: "" });
    const hint = el("p", { className: "pg-hint" });
    const next = el("div", { className: "pg-next" });
    next.setAttribute("aria-live", "polite");
    sky.append(plane);
    root.append(sky, hint, next);

    let level = 0;
    let index = 0;
    let clouds: Cloud[] = [];
    let picker = new CloudPicker();
    let raf = 0;
    let spawnTimer = 0;
    let last = 0;
    let lastCheck = 0;
    let complete = false;
    const pos = { x: 0, y: 0, vx: 0, vy: 0 };
    let target: { x: number; y: number } | null = null;
    const keys = new Set<string>();

    const size = () => ({ w: sky.clientWidth, h: sky.clientHeight });
    const planeSize = () => ({ w: plane.offsetWidth, h: plane.offsetHeight });

    function setLevel(i: number) {
      stop();
      level = i;
      index = 0;
      complete = false;
      picker = new CloudPicker();
      const lv = levels[level];
      hint.textContent = lv.tooltip ? ctx.t(lv.tooltip) : "";
      hint.hidden = !lv.tooltip;
      showNext();
      const s = size();
      pos.x = s.w * 0.1;
      pos.y = s.h * 0.4;
      pos.vx = pos.vy = 0;
      target = null;
      spawn();
      spawnTimer = window.setInterval(spawn, cloudSpeed(level, levels.length) * 0.5);
      last = 0;
      raf = requestAnimationFrame(tick);
    }

    function showNext() {
      const lv = levels[level];
      next.textContent = lv.data[index] ?? "";
      next.hidden = !lv.showNext || complete;
    }

    function stop() {
      cancelAnimationFrame(raf);
      clearInterval(spawnTimer);
      for (const c of clouds) c.node.remove();
      clouds = [];
    }

    function spawn() {
      if (complete) return;
      const lv = levels[level];
      const text = picker.pick(lv, index);
      const s = size();
      const h = Math.max(52, Math.min(s.h * 0.16, 120)) * (1 - (0.5 * level) / 10);
      const node = el("div", { className: "pg-cloud" }, el("span", { textContent: text }));
      node.style.backgroundImage = `url("${ctx.asset(RES + "cloud.svg")}")`;
      node.style.height = `${h}px`;
      node.style.width = `${h * 1.6}px`;
      node.style.fontSize = `${h * 0.38}px`;
      sky.append(node);
      const c: Cloud = { text, node, x: s.w, y: Math.random() * Math.max(0, s.h - h), w: h * 1.6, h, speed: (s.w + h * 1.6) / cloudSpeed(level, levels.length), touched: false, gone: false };
      clouds.push(c);
      place(c);
    }

    function place(c: Cloud) {
      c.node.style.translate = `${c.x}px ${c.y}px`;
    }

    function tick(now: number) {
      const dt = last ? Math.min(60, now - last) : 16;
      last = now;
      const s = size();
      const p = planeSize();
      // Keyboard: accelerate while held (computeVelocity upstream), stop on release.
      const max = s.w / 1.2 / 1000; // px per ms
      const acc = max / 300;
      const ax = (keys.has("ArrowRight") ? 1 : 0) - (keys.has("ArrowLeft") ? 1 : 0);
      const ay = (keys.has("ArrowDown") ? 1 : 0) - (keys.has("ArrowUp") ? 1 : 0);
      pos.vx = ax ? Math.max(-max, Math.min(max, pos.vx + ax * acc * dt)) : 0;
      pos.vy = ay ? Math.max(-max, Math.min(max, pos.vy + ay * acc * dt)) : 0;
      if (ax || ay) target = null;
      if (target) {
        // Touch/mouse: glide towards the finger (the Behavior on x/y upstream).
        const k = Math.min(1, dt / 120);
        pos.x += (target.x - p.w / 2 - pos.x) * k;
        pos.y += (target.y - p.h / 2 - pos.y) * k;
      } else {
        pos.x += pos.vx * dt;
        pos.y += pos.vy * dt;
      }
      pos.x = Math.max(0, Math.min(s.w - p.w, pos.x));
      pos.y = Math.max(0, Math.min(s.h - p.h, pos.y));
      plane.style.translate = `${pos.x}px ${pos.y}px`;
      plane.style.rotate = `${(pos.vx / max) * 10}deg`;

      for (const c of clouds) {
        if (c.gone) continue;
        c.x -= c.speed * dt;
        place(c);
      }
      clouds = clouds.filter((c) => {
        if (c.x + c.w < 0 && !c.gone) {
          c.node.remove();
          return false;
        }
        return true;
      });
      if (now - lastCheck > 150) {
        lastCheck = now;
        collisions({ x: pos.x, y: pos.y, w: p.w, h: p.h });
      }
      raf = requestAnimationFrame(tick);
    }

    /** handleCollisionsWithCloud upstream. */
    function collisions(planeBox: { x: number; y: number; w: number; h: number }) {
      if (complete) return;
      const lv = levels[level];
      let gotOne = false;
      for (const c of [...clouds].reverse()) {
        if (c.gone || !touches(c, planeBox)) continue;
        gotOne = true;
        if (c.text === lv.data[index]) {
          c.gone = true;
          c.node.classList.add("done");
          setTimeout(() => c.node.remove(), 500);
          clouds = clouds.filter((x) => x !== c);
          ctx.voices.play(`alphabet/${Number(c.text) > 9 ? c.text : soundFilenameForChar(c.text)}`, c.text);
          index++;
          if (index === lv.data.length) {
            complete = true;
            clearInterval(spawnTimer);
            ctx.bonus.good(() => ctx.nextLevel(), "flower");
          }
          showNext();
        } else if (!c.touched) {
          c.touched = true;
          ctx.sounds.play("bad");
          c.node.style.backgroundImage = `url("${ctx.asset(RES + "cloud_storm.svg")}")`;
          setTimeout(() => {
            c.node.style.backgroundImage = `url("${ctx.asset(RES + "cloud.svg")}")`;
          }, 2000);
        }
        break;
      }
      if (!gotOne) for (const c of clouds) c.touched = false;
    }

    // Touch / mouse: the plane follows the pointer while pressed.
    const follow = (e: PointerEvent) => {
      const r = sky.getBoundingClientRect();
      target = { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    let pressed = false;
    sky.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      pressed = true;
      sky.setPointerCapture?.(e.pointerId);
      follow(e);
    });
    sky.addEventListener("pointermove", (e) => pressed && follow(e));
    sky.addEventListener("pointerup", () => (pressed = false));
    sky.addEventListener("pointercancel", () => (pressed = false));
    const keyup = (e: KeyboardEvent) => keys.delete(e.key);
    document.addEventListener("keyup", keyup);

    return {
      levelCount: levels.length,
      setLevel,
      onKey(e) {
        if (e.key.startsWith("Arrow")) {
          keys.add(e.key);
          return true;
        }
        return false;
      },
      destroy() {
        stop();
        document.removeEventListener("keyup", keyup);
      },
    };
  },
};
