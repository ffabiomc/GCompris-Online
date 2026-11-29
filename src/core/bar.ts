// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream core/Bar.qml: the control bar at the bottom of every activity.

import { el } from "./core";
import { t } from "./i18n";

export interface BarHandlers {
  home(): void;
  help(): void;
  previous(): void;
  next(): void;
  config?(): void;
}

export interface Bar {
  element: HTMLElement;
  setLevel(level: number): void;
  /** Activities with one level have no level buttons (BarEnumContent without level). */
  hideLevels(): void;
}

export function createBar(handlers: BarHandlers, asset: (p: string) => string): Bar {
  const button = (icon: string, label: string, onClick: () => void) => {
    const b = el("button", { className: "bar-button", type: "button", title: t(label) });
    b.setAttribute("aria-label", t(label));
    b.append(el("img", { src: asset(`core/resource/bar_${icon}.svg`), alt: "" }));
    b.addEventListener("click", onClick);
    return b;
  };
  const level = el("span", { className: "bar-level" });
  const levelItems = [button("previous", "previous", handlers.previous), level, button("next", "next", handlers.next)];
  const bar = el("nav", { className: "bar" }, button("exit", "home", handlers.home), button("help", "help", handlers.help), ...levelItems);
  if (handlers.config) bar.append(button("activity_config", "config", handlers.config));

  return {
    element: bar,
    setLevel(n) {
      level.textContent = String(n);
    },
    hideLevels() {
      for (const item of levelItems) item.hidden = true;
    },
  };
}
