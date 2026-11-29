// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/canal_lock/CanalLock.qml: operate the
// water locks (yellow bars) and the doors (green bars) to raise Tux's boat
// through the canal lock to the logs on the high side, and bring it back.

import "./canal_lock.css";
import { el } from "../../core/core";
import { showTutorial } from "../../core/tutorial";
import type { ActivityContext, Engine } from "../../core/types";
import { Canal, type Boat, type Sound } from "./engine";

const WATER_MS = 3500;
const LOCK_MS = 400;

/** Placement in the painted canal picture: bottom, centre offset, width, closed/open heights (fractions). */
const PARTS = {
  water: { bottom: 0.23, offset: 0.035, width: 0.205, low: 0.15, high: 0.328 },
  lock1: { bottom: 0.03, offset: -0.16, width: 0.05, open: 0.05, closed: 0.18 },
  lock2: { bottom: 0.03, offset: 0.22, width: 0.05, open: 0.05, closed: 0.18 },
  door1: { bottom: 0.2, offset: -0.07, width: 0.05, open: 0.05, closed: 0.4 },
  door2: { bottom: 0.2, offset: 0.14, width: 0.05, open: 0.15, closed: 0.4 },
};
const BOAT: Record<Boat, [number, number]> = {
  left: [-0.4, 0.37],
  middleDown: [0.035, 0.37],
  middleUp: [0.035, 0.55],
  right: [0.35, 0.55],
};

export const canalLockEngine: Engine = {
  create(ctx: ActivityContext) {
    const res = (f: string) => ctx.asset(`activities/canal_lock/resource/${f}`);
    const root = ctx.root;
    root.classList.add("canal-lock");
    root.style.backgroundImage = `url("${res("sky.svg")}")`;

    const part = (cls: string) => el("div", { className: `cl-part ${cls}` });
    const water = part("cl-water");
    const lock1 = part("cl-lock cl-click");
    const lock2 = part("cl-lock cl-click");
    const door1 = part("cl-door cl-click");
    const door2 = part("cl-door cl-click");
    const leftLight = el("img", { className: "cl-light", src: res("light_red.svg"), alt: "" });
    const rightLight = el("img", { className: "cl-light mirror", src: res("light_red.svg"), alt: "" });
    const boat = el("img", { className: "cl-boat", src: res("boat1.svg"), alt: "" });
    const stage = el("div", { className: "cl-stage" }, el("img", { className: "cl-canal", src: res("canal_lock.svg"), alt: "" }), water, lock1, lock2, door1, door2, leftLight, rightLight, boat);
    const leftTile = el("div", { className: "cl-tile" });
    leftTile.style.backgroundImage = `url("${res("canal_left.svg")}")`;
    const rightTile = el("div", { className: "cl-tile" });
    rightTile.style.backgroundImage = `url("${res("canal_right.svg")}")`;
    const ground = el("div", { className: "cl-ground" });
    const area = el("div", { className: "cl-area" }, ground, leftTile, rightTile, stage);
    root.append(
      el("img", { className: "cl-sun", src: res("sun.svg"), alt: "" }),
      el("img", { className: "cl-cloud1", src: res("cloud1.svg"), alt: "" }),
      el("img", { className: "cl-cloud2", src: res("cloud2.svg"), alt: "" }),
      area,
    );

    const canal = new Canal();
    let boatMoving = false;
    let tutorial: ReturnType<typeof showTutorial> | null = showTutorial(
      ctx,
      [{ text: ctx.t("clIntro1") }, { text: ctx.t("clIntro2") }, { text: ctx.t("clIntro3") }],
      () => (tutorial = null),
      true,
    );

    const place = (e: HTMLElement, bottom: number, offset: number, width: number) => {
      e.style.bottom = `${bottom * 100}%`;
      e.style.left = `${(0.5 + offset) * 100}%`;
      e.style.width = `${width * 100}%`;
    };
    place(water, PARTS.water.bottom, PARTS.water.offset, PARTS.water.width);
    for (const [e, p] of [
      [lock1, PARTS.lock1],
      [lock2, PARTS.lock2],
      [door1, PARTS.door1],
      [door2, PARTS.door2],
    ] as const)
      place(e, p.bottom, p.offset, p.width);
    leftLight.style.bottom = "46%";
    leftLight.style.left = "32%";
    rightLight.style.bottom = "60%";
    rightLight.style.left = "70%";

    const sounds: Record<Exclude<Sound, null>, string> = {
      lock: "activities/canal_lock/resource/lock.wav",
      doorOpen: "activities/canal_lock/resource/door_open.wav",
      doorClose: "activities/canal_lock/resource/door_close.wav",
      crash: "core/resource/sounds/crash.wav",
      water: "activities/canal_lock/resource/water_fill.wav",
    };
    const play = (s: Sound) => s && ctx.sounds.playFile(sounds[s]);

    let lastWater = canal.water;
    let lastBoat = canal.boat;
    function render(ms = { lock: LOCK_MS, door: WATER_MS }) {
      const h = (e: HTMLElement, open: boolean, p: { open: number; closed: number }, d: number) => {
        e.style.transitionDuration = `${d}ms`;
        e.style.height = `${(open ? p.open : p.closed) * 100}%`;
        e.classList.toggle("open", open);
      };
      h(lock1, canal.lock1, PARTS.lock1, ms.lock);
      h(lock2, canal.lock2, PARTS.lock2, ms.lock);
      h(door1, canal.door1, PARTS.door1, ms.door);
      h(door2, canal.door2, PARTS.door2, ms.door);
      water.style.height = `${(canal.water === "up" ? PARTS.water.high : PARTS.water.low) * 100}%`;
      if (canal.water !== lastWater) {
        lastWater = canal.water;
        play("water");
      }
      leftLight.src = res(canal.door1 ? "light_green.svg" : "light_red.svg");
      rightLight.src = res(canal.door2 ? "light_green.svg" : "light_red.svg");
      const [x, y] = BOAT[canal.boat];
      boat.style.left = `${(0.5 + x) * 100}%`;
      boat.style.bottom = `${y * 100}%`;
      if (canal.boat !== lastBoat) {
        lastBoat = canal.boat;
        boatMoving = true;
      }
      root.dataset.state = JSON.stringify({ ...canal, boatMoving });
    }

    // a door counts as opened when its animation ends
    door1.addEventListener("transitionend", () => {
      canal.door1Opened = canal.door1;
      root.dataset.state = JSON.stringify({ ...canal, boatMoving });
    });
    door2.addEventListener("transitionend", () => {
      canal.door2Opened = canal.door2;
      root.dataset.state = JSON.stringify({ ...canal, boatMoving });
    });
    boat.addEventListener("transitionend", (e) => {
      if (e.propertyName !== "left" && e.propertyName !== "bottom") return;
      boatMoving = false;
      if (canal.arrived()) {
        boat.src = res("boat2.svg");
        ctx.bonus.good(() => {}, "flower");
      } else if (canal.boat === "left") boat.src = res("boat1.svg");
      root.dataset.state = JSON.stringify({ ...canal, boatMoving });
    });

    const click = (e: HTMLElement, action: () => Sound) =>
      e.addEventListener("click", () => {
        if (boatMoving || tutorial) return;
        play(action());
        render();
      });
    click(lock1, () => canal.clickLock1());
    click(lock2, () => canal.clickLock2());
    click(door1, () => canal.clickDoor1());
    click(door2, () => canal.clickDoor2());
    boat.addEventListener("click", () => {
      if (boatMoving || tutorial) return;
      if (canal.clickBoat()) {
        play("water");
        render();
      }
    });

    function layout() {
      const W = area.clientWidth;
      const H = area.clientHeight;
      if (!W || !H) return;
      const ratio = 946.06616 / 590.30927;
      const pw = Math.min(W, H * ratio);
      const ph = pw / ratio;
      const left = (W - pw) / 2;
      const top = (H - ph) / 2;
      Object.assign(stage.style, { width: `${pw}px`, height: `${ph}px`, left: `${left}px`, top: `${top}px` });
      for (const [t, x] of [
        [leftTile, 0],
        [rightTile, left + pw - 1],
      ] as const)
        Object.assign(t.style, { left: `${x}px`, top: `${top}px`, width: `${left + 1}px`, height: `${ph}px`, backgroundSize: `auto ${ph}px` });
      // the earth below the canal, from the boat's low water line down
      ground.style.top = `${top + ph - ph * 0.37}px`;
      boat.style.width = `${PARTS.water.width * 0.74 * 100}%`;
      leftLight.style.height = rightLight.style.height = `${ph * 0.1}px`;
    }

    render({ lock: 0, door: 0 });
    const ro = new ResizeObserver(layout);
    ro.observe(area);

    return {
      levelCount: 1,
      setLevel() {},
      onKey(e) {
        return tutorial ? tutorial.key(e) : false;
      },
      destroy() {
        ro.disconnect();
        tutorial?.close();
      },
    };
  },
};
