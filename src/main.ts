// SPDX-License-Identifier: GPL-3.0-or-later

import "./styles.css";
import { engines } from "./activities";
import { initI18n, loadActivityTexts, tr } from "./core/i18n";
import { initVoices } from "./core/voices";
import { renderMenu } from "./core/menu";
import { keepOfflineUpToDate } from "./core/offline";
import { openActivity, type Shell } from "./core/shell";
import type { ActivityInfo } from "./core/types";

const BASE = `${import.meta.env.BASE_URL}gcompris/`;
const asset = (p: string) => BASE + p;
const root = document.getElementById("app")!;

let activities: ActivityInfo[] = [];
let shell: Shell | null = null;
let routeId = 0;

function goHome() {
  location.hash = "#/";
}

async function route() {
  const id = ++routeId;
  shell?.destroy();
  shell = null;
  const name = decodeURIComponent(location.hash.replace(/^#\/?/, ""));
  await loadActivityTexts(BASE, activities);
  if (id !== routeId) return;
  const info = activities.find((a) => a.id === name);
  const load = info && engines[info.engine];
  if (!info || !load) {
    renderMenu(root, activities, asset, route);
    document.title = "GCompris Online";
    return;
  }
  const engine = await load();
  if (id !== routeId) return;
  const opened = await openActivity(root, info, engine, asset, goHome);
  if (id !== routeId) {
    opened.destroy();
    return;
  }
  shell = opened;
  document.title = `${tr(info.title)} · GCompris Online`;
}

async function boot() {
  await Promise.all([initI18n(BASE), initVoices(BASE)]);
  activities = await fetch(asset("activities.json")).then((r) => r.json());
  window.addEventListener("hashchange", route);
  await route();
}

boot();

// Instalável e offline (só no build: no dev o cache atrapalharia).
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
    // Everything was made available offline: fetch what a new version changed.
    void keepOfflineUpToDate();
  });
}
