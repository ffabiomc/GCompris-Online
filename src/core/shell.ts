// SPDX-License-Identifier: GPL-3.0-or-later
// Hosts one activity: loads its levels, wires the bar, bonus, help and config
// dialogs, keyboard and level persistence (upstream ActivityBase.qml).

import { createBar } from "./bar";
import { createBonus } from "./bonus";
import { getNextLevel, getPreviousLevel, el } from "./core";
import { openConfig, openHelp, type Dialog } from "./dialog";
import { t, tn, tr } from "./i18n";
import { createSounds } from "./sounds";
import { createVoices } from "./voices";
import { load, save } from "./storage";
import type { ActivityInfo, ActivityInstance, Engine, LevelFile } from "./types";

export interface Shell {
  destroy(): void;
}

export async function openActivity(
  root: HTMLElement,
  info: ActivityInfo,
  engine: Engine,
  asset: (p: string) => string,
  goHome: () => void,
): Promise<Shell> {
  root.replaceChildren(el("p", { className: "loading", textContent: t("loading") }));
  root.className = "page activity";
  root.style.backgroundImage = "";

  const levels = await Promise.all(
    info.levels.map((l) => fetch(asset(l.file)).then((r) => r.json() as Promise<LevelFile>)),
  );

  const stage = el("div", { className: "stage" });
  const overlay = el("div", { className: "overlay" });
  root.replaceChildren(stage, overlay);

  const sounds = createSounds(asset);
  const voices = createVoices(asset);
  const bonus = createBonus(overlay, sounds, asset);
  const settingsKey = `settings:${info.id}`;
  const settingList = engine.settings?.(info) ?? [];
  const defaults = Object.fromEntries(settingList.map((s) => [s.key, s.default]));
  const settings: Record<string, number> = { ...defaults, ...load(settingsKey, {}) };

  let level = 0;
  let dialog: Dialog | null = null;
  let instance: ActivityInstance;

  const setLevel = (n: number) => {
    bonus.cancel();
    level = n;
    save(`level:${info.id}`, level);
    bar.setLevel(level + 1);
    instance.setLevel(level);
  };

  const bar = createBar(
    {
      home: goHome,
      help: () => (dialog = openHelp(overlay, info, () => (dialog = null))),
      previous: () => setLevel(getPreviousLevel(level, instance.levelCount)),
      next: () => setLevel(getNextLevel(level, instance.levelCount)),
      config: settingList.length
        ? () =>
            (dialog = openConfig(
              overlay,
              tr(info.title),
              settingList,
              settings,
              (values) => {
                Object.assign(settings, values);
                save(settingsKey, settings);
                instance.onSettingsChanged?.();
              },
              () => (dialog = null),
            ))
        : undefined,
    },
    asset,
  );
  root.append(bar.element);

  instance = engine.create(
    {
      info,
      voices,
      root: stage,
      bonus,
      sounds,
      t,
      tn,
      tr,
      settings,
      asset,
      nextLevel: () => setLevel(getNextLevel(level, instance.levelCount)),
    },
    levels,
  );

  const onKey = (e: KeyboardEvent) => {
    if (dialog || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape") {
      goHome();
      return;
    }
    if (instance.onKey?.(e)) e.preventDefault();
  };
  document.addEventListener("keydown", onKey);

  await instance.ready;
  if (instance.levelCount <= 1) bar.hideLevels();
  const saved = load<number>(`level:${info.id}`, 0);
  setLevel(saved >= 0 && saved < instance.levelCount ? saved : 0);

  return {
    destroy() {
      document.removeEventListener("keydown", onKey);
      dialog?.close();
      voices.stop();
      instance.destroy();
    },
  };
}
