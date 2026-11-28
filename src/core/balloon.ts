// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream core/Balloon.qml: Tux's balloon falls during `duration`
// milliseconds and calls onTimeout when it reaches the water.

import { el } from "./core";

const IN_OUT_QUAD = "cubic-bezier(0.455, 0.03, 0.515, 0.955)";

export interface Balloon {
  element: HTMLElement;
  /** Flies back to the top in 1 s, then falls for `duration` ms. */
  startMoving(duration: number): void;
  /** Stops and puts the balloon back at the top. */
  stopMoving(): void;
  destroy(): void;
}

export function createBalloon(src: string, onTimeout: () => void): Balloon {
  const img = el("img", { src, alt: "", className: "balloon-img" });
  const element = el("div", { className: "balloon" }, img);
  element.setAttribute("aria-hidden", "true");
  let fall: Animation | null = null;
  let swing: Animation | null = null;
  let duration = 0;

  const cancel = () => {
    if (fall) fall.onfinish = null;
    fall?.cancel();
    swing?.cancel();
    fall = swing = null;
  };

  const startMoving = (d: number) => {
    duration = d;
    const parent = element.parentElement;
    if (!parent) return;
    const from = parseFloat(getComputedStyle(element).top) || -element.offsetHeight;
    cancel();
    const top = -element.offsetHeight;
    const bottom = parent.clientHeight - element.offsetHeight - parent.clientHeight * 0.06;
    const total = 1000 + d;
    const rise = 1000 / total;
    fall = element.animate(
      [
        { top: `${from}px`, easing: IN_OUT_QUAD },
        { top: `${top}px`, offset: rise, easing: IN_OUT_QUAD },
        { top: `${bottom}px` },
      ],
      { duration: total, fill: "forwards" },
    );
    const s = d / 10;
    const at = (ms: number) => (1000 + ms) / total;
    swing = img.animate(
      [
        { rotate: "0deg", offset: 0 },
        { rotate: "0deg", offset: rise, easing: IN_OUT_QUAD },
        { rotate: "-5deg", offset: at(s), easing: IN_OUT_QUAD },
        { rotate: "5deg", offset: at(3 * s), easing: IN_OUT_QUAD },
        { rotate: "-5deg", offset: at(5 * s), easing: IN_OUT_QUAD },
        { rotate: "0deg", offset: at(6 * s) },
        { rotate: "0deg", offset: 1 },
      ],
      { duration: total, fill: "forwards" },
    );
    fall.onfinish = () => onTimeout();
  };

  // Like onParentHeightChanged upstream: restart so the target stays correct.
  const resize = new ResizeObserver(() => {
    if (fall && fall.playState === "running") startMoving(duration);
  });
  queueMicrotask(() => element.parentElement && resize.observe(element.parentElement));

  return {
    element,
    startMoving,
    stopMoving() {
      cancel();
      element.style.top = "";
    },
    destroy() {
      cancel();
      resize.disconnect();
    },
  };
}
