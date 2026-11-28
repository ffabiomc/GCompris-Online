// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream core/Bonus.qml: a big smiley shown when a level is won or lost.

import type { Bonus, Sounds } from "./types";
import { el } from "./core";

export function createBonus(host: HTMLElement, sounds: Sounds, asset: (p: string) => string): Bonus {
  const img = el("img", { className: "bonus", alt: "" });
  host.append(img);
  let timer = 0;

  function show(kind: "good" | "bad", onDone: () => void) {
    clearTimeout(timer);
    img.src = asset(`core/resource/bonus/smiley_${kind}.svg`);
    img.classList.remove("show");
    void img.offsetWidth; // restart the CSS animation
    img.classList.add("show");
    sounds.play(kind === "good" ? "bonus" : "bad");
    timer = window.setTimeout(() => {
      img.classList.remove("show");
      onDone();
    }, 1800);
  }

  return {
    good: (onDone) => show("good", onDone),
    bad: (onDone) => show("bad", onDone),
  };
}
