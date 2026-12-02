// SPDX-License-Identifier: GPL-3.0-or-later
// The "make available offline" button of the menu and its dialog.
// The download keeps going when the dialog is closed; the button shows
// the progress.

import { el } from "./core";
import { openDialog } from "./dialog";
import { t } from "./i18n";
import {
  downloadAll,
  fetchList,
  missing,
  offlineSupported,
  offlineVersion,
  removeOffline,
  type OfflineList,
  type Progress,
} from "./offline";

type State =
  | { kind: "idle" }
  | { kind: "running"; progress: Progress; abort: AbortController }
  | { kind: "error" };

let state: State = { kind: "idle" };
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());

const mb = (bytes: number) => `${(bytes / 1e6).toLocaleString(undefined, { maximumFractionDigits: bytes < 1e7 ? 1 : 0 })} MB`;
const fill = (key: string, ...args: string[]) => args.reduce((s, a, i) => s.replace(`%${i + 1}`, a), t(key));

async function start(list: OfflineList) {
  if (state.kind === "running") return;
  const abort = new AbortController();
  state = { kind: "running", progress: { done: 0, total: list.files.length, bytes: 0, totalBytes: 0 }, abort };
  notify();
  try {
    await downloadAll(
      list,
      (p) => {
        if (state.kind === "running") {
          state.progress = p;
          notify();
        }
      },
      abort.signal,
    );
    state = { kind: "idle" };
  } catch {
    state = abort.signal.aborted ? { kind: "idle" } : { kind: "error" };
  }
  notify();
}

const ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v11m0 0-4.5-4.5M12 14l4.5-4.5M5 17v3h14v-3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** The header button; null when offline use is not available (dev mode, old browsers). */
export function offlineButton(): HTMLElement | null {
  if (!offlineSupported()) return null;
  const button = el("button", { type: "button", className: "offline-button", title: t("offline") });
  button.setAttribute("aria-label", t("offline"));
  button.innerHTML = ICON;
  const badge = el("span", { className: "offline-badge" });
  button.append(badge);

  const update = () => {
    if (!button.isConnected) {
      listeners.delete(update);
      return;
    }
    button.classList.toggle("done", state.kind === "idle" && !!offlineVersion());
    button.classList.toggle("running", state.kind === "running");
    button.classList.toggle("error", state.kind === "error");
    badge.textContent =
      state.kind === "running" ? `${Math.floor((100 * state.progress.bytes) / Math.max(1, state.progress.totalBytes))}%` : state.kind === "idle" && offlineVersion() ? "✓" : "";
  };
  listeners.add(update);
  queueMicrotask(update);
  button.addEventListener("click", () => openOfflineDialog());
  return button;
}

function openOfflineDialog() {
  const body = el("div", { className: "offline-dialog" });
  const dialog = openDialog(document.body, t("offline"), body, () => listeners.delete(render));
  let list: OfflineList | null = null;
  let todo: { files: number; bytes: number } | null = null;
  let space: number | null = null;
  let loadFailed = false;

  const button = (key: string, onClick: () => void, secondary = false) => {
    const b = el("button", { type: "button", className: secondary ? "offline-action secondary" : "offline-action", textContent: t(key) });
    b.addEventListener("click", onClick);
    return b;
  };

  async function refresh() {
    loadFailed = false;
    try {
      list = await fetchList();
      todo = await missing(list);
      const est = await navigator.storage?.estimate?.();
      space = est?.quota != null && est.usage != null ? est.quota - est.usage : null;
    } catch {
      loadFailed = true;
    }
    render();
  }

  function render() {
    if (!body.isConnected) return;
    const parts: HTMLElement[] = [];
    if (state.kind === "running") {
      const { bytes, totalBytes } = state.progress;
      const bar = el("progress", { max: Math.max(1, totalBytes), value: bytes });
      parts.push(
        bar,
        el("p", { className: "offline-status", textContent: fill("offline.progress", mb(bytes), mb(totalBytes)) }),
        button("offline.cancel", () => state.kind === "running" && state.abort.abort(), true),
      );
    } else if (loadFailed || !list || !todo) {
      parts.push(el("p", { textContent: loadFailed ? (navigator.onLine ? t("offline.error") : t("offline.noNetwork")) : t("loading") }));
      if (loadFailed) parts.push(button("offline.retry", () => void refresh()));
    } else {
      const total = list.files.reduce((s, f) => s + f.size, 0);
      const done = !!offlineVersion() && todo.files === 0;
      if (state.kind === "error") parts.push(el("p", { className: "offline-error", textContent: t("offline.error") }));
      if (done) {
        parts.push(el("p", { className: "offline-ok", textContent: `✓ ${t("offline.done")} (${mb(total)})` }));
      } else if (offlineVersion() && todo.files > 0) {
        parts.push(el("p", { textContent: fill("offline.update", mb(todo.bytes)) }));
      } else {
        parts.push(el("p", { textContent: fill("offline.intro", mb(total)) }));
      }
      if (!done && space != null && space < todo.bytes * 1.2) parts.push(el("p", { className: "offline-error", textContent: t("offline.space") }));
      if (!done && !navigator.onLine) parts.push(el("p", { className: "offline-error", textContent: t("offline.noNetwork") }));
      const actions = el("div", { className: "offline-actions" });
      if (!done) {
        const key = state.kind === "error" ? "offline.retry" : offlineVersion() ? "offline.updateButton" : "offline.download";
        actions.append(button(key, () => void start(list!).then(refresh)));
      }
      if (offlineVersion() || todo.files < list.files.length) {
        actions.append(
          button(
            "offline.remove",
            () =>
              void removeOffline().then(() => {
                notify();
                return refresh();
              }),
            true,
          ),
        );
      }
      parts.push(actions);
    }
    body.replaceChildren(...parts);
  }

  listeners.add(render);
  render();
  void refresh();
  return dialog;
}
