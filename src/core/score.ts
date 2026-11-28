// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream core/Score.qml: "current / total" sub-level counter.

import { el } from "./core";

export interface Score {
  element: HTMLElement;
  set(current: number, total: number): void;
  /** Plays the win animation, then calls onStop (like Score.onStop upstream). */
  win(onStop: () => void): void;
}

export function createScore(): Score {
  const element = el("div", { className: "score" });
  return {
    element,
    set(current, total) {
      element.textContent = `${current}/${total}`;
    },
    win(onStop) {
      element.classList.remove("win");
      void element.offsetWidth;
      element.classList.add("win");
      window.setTimeout(onStop, 700);
    },
  };
}
