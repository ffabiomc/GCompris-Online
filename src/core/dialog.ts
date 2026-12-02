// SPDX-License-Identifier: GPL-3.0-or-later
// Ports of upstream DialogHelp.qml and the activity config dialog.

import { el } from "./core";
import { t, tr } from "./i18n";
import type { ActivityInfo, Setting } from "./types";

export interface Dialog {
  close(): void;
}

export function openDialog(host: HTMLElement, title: string, body: HTMLElement, onClose?: () => void): Dialog {
  const close = el("button", { className: "dialog-close", type: "button", title: t("close") });
  close.setAttribute("aria-label", t("close"));
  const box = el("div", { className: "dialog" }, el("header", {}, el("h2", { textContent: title }), close), body);
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  const backdrop = el("div", { className: "dialog-backdrop" }, box);
  const dialog = {
    close() {
      backdrop.remove();
      document.removeEventListener("keydown", onKey, true);
      onClose?.();
    },
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      dialog.close();
    }
  };
  close.addEventListener("click", () => dialog.close());
  backdrop.addEventListener("click", (e) => e.target === backdrop && dialog.close());
  document.addEventListener("keydown", onKey, true);
  host.append(backdrop);
  close.focus();
  return dialog;
}

export function openHelp(host: HTMLElement, info: ActivityInfo, onClose?: () => void): Dialog {
  const body = el("div", { className: "help" });
  const section = (label: string, html: string) => {
    if (!html) return;
    const p = el("div", { className: "help-section" }, el("h3", { textContent: t(label) }));
    // The HTML comes from upstream ActivityInfo.qml (shipped with this app), not from users.
    const content = el("div");
    content.innerHTML = html;
    p.append(content);
    body.append(p);
  };
  if (info.description) body.append(el("p", { className: "help-description", textContent: tr(info.description) }));
  body.append(el("p", { className: "help-stars", textContent: "★".repeat(info.difficulty) }));
  section("prerequisite", tr(info.prerequisite));
  section("goal", tr(info.goal));
  section("manual", tr(info.manual));
  section("credit", tr(info.credit));
  if (info.author) body.append(el("p", { className: "help-author", textContent: `${t("author")} ${info.author}` }));
  return openDialog(host, tr(info.title), body, onClose);
}

export function openConfig(
  host: HTMLElement,
  title: string,
  settings: Setting[],
  values: Record<string, number>,
  onChange: (values: Record<string, number>) => void,
  onClose?: () => void,
): Dialog {
  const body = el("form", { className: "config" });
  body.addEventListener("submit", (e) => e.preventDefault());
  const set = (key: string, value: number) => {
    values = { ...values, [key]: value };
    onChange(values);
  };
  for (const s of settings) {
    const label = el("span", { textContent: t(s.label) });
    if (s.type === "range") {
      const output = el("output", { textContent: String(values[s.key]) });
      const input = el("input", { type: "range", min: String(s.min), max: String(s.max), value: String(values[s.key]) });
      input.addEventListener("input", () => {
        output.textContent = input.value;
        set(s.key, Number(input.value));
      });
      body.append(el("label", { className: "config-row" }, label, input, output));
    } else if (s.type === "toggle") {
      const input = el("input", { type: "checkbox", checked: Boolean(values[s.key]) });
      input.addEventListener("change", () => set(s.key, input.checked ? 1 : 0));
      body.append(el("label", { className: "config-row toggle" }, input, label));
    } else {
      const select = el("select", { className: "config-select" });
      for (const c of s.choices) {
        select.append(el("option", { value: String(c.value), textContent: t(c.label), selected: c.value === values[s.key] }));
      }
      select.addEventListener("change", () => set(s.key, Number(select.value)));
      body.append(el("label", { className: "config-row choice" }, label, select));
    }
  }
  return openDialog(host, title, body, onClose);
}
