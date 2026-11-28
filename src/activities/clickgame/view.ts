// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/clickgame/Clickgame.qml and Fish.qml.

import "./clickgame.css";
import { el } from "../../core/core";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine } from "../../core/types";
import { createFish, LEVELS, stepFish, type Bounds, type Fish } from "./engine";

const RES = "activities/clickgame/resource/";
const FRAME_MS = 500; // AnimatedSprite frameRate: 2

export const clickgameEngine: Engine = {
  create(ctx: ActivityContext) {
    const root = ctx.root;
    root.classList.add("clickgame");
    const score = createScore();
    score.element.classList.add("clickgame-score");
    const water = el("div", { className: "clickgame-water" });
    root.append(water, score.element);

    let level = 0;
    let fishes: { fish: Fish; node: HTMLButtonElement }[] = [];
    let killed = 0;
    let frame = 0;
    let raf = 0;
    let last = 0;
    let lastFrame = 0;

    const bounds = (): Bounds => {
      const bar = root.parentElement?.querySelector(".bar") as HTMLElement | null;
      const scoreBottom = score.element.offsetTop + score.element.offsetHeight;
      return {
        width: root.clientWidth,
        minY: scoreBottom,
        bottom: root.clientHeight - (bar?.offsetHeight ?? 0),
      };
    };
    // Upstream sizes are in "ratio" units; scale with the screen height.
    const ratio = () => Math.min(2, Math.max(0.6, root.clientHeight / 700));

    function place({ fish, node }: { fish: Fish; node: HTMLElement }) {
      node.style.transform = `translate(${fish.x}px, ${fish.y}px)${fish.flipped ? " scaleX(-1)" : ""}`;
    }

    function setFrame(node: HTMLElement, fish: Fish) {
      const n = fish.sprite.nbFrame;
      node.style.backgroundPosition = `${((frame % n) / (n - 1)) * 100}% 0`;
    }

    function setLevel(index: number) {
      level = index;
      for (const f of fishes) f.node.remove();
      killed = 0;
      root.style.backgroundImage = `url("${ctx.asset(`${RES}sea${level + 1}.webp`)}")`;
      const b = bounds();
      fishes = Array.from({ length: LEVELS[level].nbFish }, () => {
        const fish = createFish(level, b, ratio());
        const node = el("button", { type: "button", className: "fish" });
        node.setAttribute("aria-label", "🐟");
        Object.assign(node.style, {
          width: `${fish.width}px`,
          height: `${fish.height}px`,
          backgroundImage: `url("${ctx.asset(RES + fish.sprite.imgName)}")`,
          backgroundSize: `${fish.sprite.nbFrame * 100}% 100%`,
        });
        const entry = { fish, node };
        node.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          catchFish(entry);
        });
        // Keyboard users can tab to a fish and press Enter/Space.
        node.addEventListener("click", (e) => e.detail === 0 && catchFish(entry));
        setFrame(node, fish);
        place(entry);
        water.append(node);
        return entry;
      });
      score.set(0, fishes.length);
    }

    function catchFish({ fish, node }: { fish: Fish; node: HTMLButtonElement }) {
      if (!fish.alive) return;
      fish.alive = false;
      node.disabled = true;
      node.classList.add("caught");
      burst(fish.x + fish.width / 2, fish.y + fish.height / 2);
      ctx.sounds.playFile(`${RES}drip.wav`);
      killed++;
      score.set(killed, fishes.length);
      score.win(() => {});
      if (killed === fishes.length) ctx.bonus.good(() => ctx.nextLevel(), "flower");
    }

    // Simplified ParticleSystemStarLoader: a few stars flying out.
    function burst(x: number, y: number) {
      for (let i = 0; i < 10; i++) {
        const star = el("span", { className: "star", textContent: "★" });
        const angle = (i / 10) * Math.PI * 2;
        star.style.left = `${x}px`;
        star.style.top = `${y}px`;
        star.style.setProperty("--dx", `${Math.cos(angle) * 80}px`);
        star.style.setProperty("--dy", `${Math.sin(angle) * 80}px`);
        star.addEventListener("animationend", () => star.remove());
        water.append(star);
      }
    }

    function tick(now: number) {
      const dt = last ? Math.min(100, now - last) : 0; // clamp after a hidden tab
      last = now;
      const b = bounds();
      if (now - lastFrame >= FRAME_MS) {
        frame++;
        lastFrame = now;
        for (const f of fishes) if (f.fish.alive) setFrame(f.node, f.fish);
      }
      for (const f of fishes) {
        if (!f.fish.alive) continue;
        stepFish(f.fish, dt, b, level > 0);
        place(f);
      }
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);

    // Bubble sound every 5 s, like the Timer upstream.
    const bubbles = window.setInterval(() => !document.hidden && ctx.sounds.playFile(`${RES}bubble.wav`), 5000);

    return {
      levelCount: LEVELS.length,
      setLevel,
      destroy() {
        cancelAnimationFrame(raf);
        clearInterval(bubbles);
      },
    };
  },
};
