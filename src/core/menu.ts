// SPDX-License-Identifier: GPL-3.0-or-later
// The activity menu (simplified port of upstream activities/menu).

import { el } from "./core";
import { getLocale, getLocales, localeName, setLocale, t, tr } from "./i18n";
import type { ActivityInfo } from "./types";

export function renderMenu(
  root: HTMLElement,
  activities: ActivityInfo[],
  asset: (p: string) => string,
  onLanguageChange: () => void,
): void {
  root.replaceChildren();
  root.className = "page menu";
  root.style.backgroundImage = `url("${asset("activities/menu/resource/background.svg")}")`;

  const select = el("select", { className: "language" });
  select.setAttribute("aria-label", t("language"));
  const names = getLocales()
    .map((l) => ({ l, name: localeName(l) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  for (const { l, name } of names) select.append(el("option", { value: l, textContent: name, selected: l === getLocale() }));
  select.addEventListener("change", () => {
    setLocale(select.value);
    onLanguageChange();
  });

  const header = el("header", { className: "menu-header" }, el("h1", { textContent: "GCompris" }), select);
  const grid = el("ul", { className: "menu-grid" });
  // Easiest first, like the difficulty filter of the upstream menu.
  const sorted = activities.slice().sort((a, b) => a.difficulty - b.difficulty || tr(a.title).localeCompare(tr(b.title)));
  for (const a of sorted) {
    const link = el(
      "a",
      { href: `#/${a.id}`, className: "menu-card", title: tr(a.description) },
      el("img", { src: asset(a.icon), alt: "", loading: "lazy" }),
      el("span", { className: "menu-title", textContent: tr(a.title) }),
      el("span", { className: "menu-stars", textContent: "★".repeat(a.difficulty) }),
    );
    link.setAttribute("aria-label", `${tr(a.title)}, ${a.difficulty}/6`);
    grid.append(el("li", {}, link));
  }
  root.append(header, grid);
}
