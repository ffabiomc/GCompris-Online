// SPDX-License-Identifier: GPL-3.0-or-later
// The activity menu (simplified port of upstream activities/menu).

import { el } from "./core";
import { getLocale, getLocales, localeName, setLocale, t, tr } from "./i18n";
import { offlineButton } from "./offline-ui";
import { load, save } from "./storage";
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

  const tools = el("div", { className: "menu-tools" }, select);
  const offline = offlineButton();
  if (offline) tools.prepend(offline);
  const header = el("header", { className: "menu-header" }, el("h1", { textContent: "GCompris" }), tools);

  // Section icons, like the upstream menu (only sections with activities).
  const tags = SECTIONS.filter((s) => s === "all" || activities.some((a) => hasTag(a, s)));
  let current = load<string>("section", "all");
  if (!tags.includes(current)) current = "all";
  const nav = el("nav", { className: "menu-sections" });
  nav.setAttribute("aria-label", "GCompris");
  const buttons = tags.map((tag) => {
    const b = el("button", { type: "button", className: "menu-section", title: t(`section.${tag}`) }, el("img", { src: asset(`activities/menu/resource/${tag}.svg`), alt: "" }));
    b.setAttribute("aria-label", t(`section.${tag}`));
    b.addEventListener("click", () => {
      current = tag;
      save("section", tag);
      renderGrid();
    });
    nav.append(b);
    return b;
  });

  // Categories inside a section (Menu.qml: Numeration / Arithmetic /
  // Measures in math, and so on); the first one is selected on entry.
  const categoryBar = el("nav", { className: "menu-categories" });
  categoryBar.setAttribute("aria-label", "GCompris");
  const categories = load<Record<string, string>>("category", {});

  const grid = el("ul", { className: "menu-grid" });
  root.append(header, nav, categoryBar, grid);
  renderGrid();

  function renderCategories(): string | null {
    const list = CATEGORIES[current];
    categoryBar.hidden = !list;
    categoryBar.replaceChildren();
    if (!list) return null;
    const selected = list.includes(categories[current]) ? categories[current] : list[0];
    for (const c of list) {
      const b = el("button", { type: "button", className: "menu-category", textContent: t(`category.${c}`) });
      b.setAttribute("aria-pressed", String(c === selected));
      b.addEventListener("click", () => {
        categories[current] = c;
        save("category", categories);
        renderGrid();
      });
      categoryBar.append(b);
    }
    return selected;
  }

  function renderGrid() {
    buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(tags[i] === current)));
    const category = renderCategories();
    grid.replaceChildren();
    // Easiest first, like the difficulty filter of the upstream menu.
    const sorted = activities
      .filter((a) => (category ? hasTag(a, category) : current === "all" || hasTag(a, current)))
      .sort((a, b) => a.difficulty - b.difficulty || tr(a.title).localeCompare(tr(b.title)));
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
  }
}

const CATEGORIES: Record<string, string[]> = {
  discovery: ["logic", "arts", "music"],
  sciences: ["experiment", "history", "geography"],
  math: ["numeration", "arithmetic", "measures"],
  reading: ["letters", "words", "vocabulary"],
};

const SECTIONS = ["all", "computer", "discovery", "sciences", "fun", "math", "puzzle", "reading", "strategy"];

function hasTag(a: ActivityInfo, tag: string): boolean {
  return a.section.split(/\s+/).includes(tag);
}
