// SPDX-License-Identifier: GPL-3.0-or-later

/** A string translated into several locales, keyed by GCompris locale code ("en", "pt_BR", ...). */
export type Translated = Record<string, string>;

export interface LevelRef {
  id: string;
  file: string;
  objective?: Translated;
  difficulty?: number;
}

/** Activity metadata, generated from upstream ActivityInfo.qml by tools/import-gcompris.mjs. */
export interface ActivityInfo {
  id: string;
  engine: string;
  options: Record<string, unknown>;
  difficulty: number;
  icon: string;
  author?: string;
  title: Translated;
  description?: Translated;
  goal?: Translated;
  prerequisite?: Translated;
  manual?: Translated;
  credit?: Translated;
  section: string;
  levels: LevelRef[];
  /** babymatch-style activities: board files per level (sub-levels inside). */
  boards?: string[][];
}

/** Content of one upstream resource/<level>/Data.qml. */
export interface LevelFile<T = unknown> {
  objective?: Translated;
  difficulty?: number;
  data: T[];
}

export interface RangeSetting {
  type: "range";
  key: string;
  label: string; // ui-strings key
  min: number;
  max: number;
  default: number;
}

export interface ChoiceSetting {
  type: "choice";
  key: string;
  label: string; // ui-strings key
  choices: { value: number; label: string }[];
  default: number;
}

export interface ToggleSetting {
  type: "toggle";
  key: string;
  label: string; // ui-strings key
  default: 0 | 1;
}

export type Setting = RangeSetting | ChoiceSetting | ToggleSetting;

/** Images from upstream core/resource/bonus/. */
export type BonusKind = "smiley" | "flower" | "lion" | "gnu" | "tux" | "sun" | "note" | "panda" | "star";

export interface Bonus {
  good(onDone: () => void, kind?: BonusKind): void;
  bad(onDone: () => void, kind?: BonusKind): void;
  /** Hides a bonus in progress without calling its onDone. */
  cancel(): void;
}

export interface Sounds {
  play(name: "good" | "bad" | "bonus"): void;
  /** Plays a sound file shipped with an activity (path relative to public/gcompris/). */
  playFile(path: string): void;
}

/** What the shell gives an activity. */
export interface ActivityContext {
  info: ActivityInfo;
  voices: import("./voices").Voices;
  root: HTMLElement;
  bonus: Bonus;
  sounds: Sounds;
  t(key: string): string;
  /** Plural form of a "forms" string for n (qsTr with %n). */
  tn(key: string, n: number): string;
  tr(value: Translated | undefined): string;
  settings: Record<string, number>;
  /** Asks the shell to move to the next level (after a won bonus). */
  nextLevel(): void;
  asset(path: string): string;
}

export interface ActivityInstance {
  /** Shows the given level (index into the flattened dataset list). */
  setLevel(index: number): void;
  /** Number of levels (flattened datasets). */
  readonly levelCount: number;
  /** Resolves once levels are known, for activities that load them (wordlists). */
  ready?: Promise<void>;
  /** Keyboard input routed by the shell. Return true if handled. */
  onKey?(e: KeyboardEvent): boolean;
  /** Settings changed in the config dialog. */
  onSettingsChanged?(): void;
  destroy(): void;
}

export interface Engine {
  /** Settings shown in the config dialog for this activity (may depend on its options). */
  settings?(info: ActivityInfo): Setting[];
  create(ctx: ActivityContext, levels: LevelFile[]): ActivityInstance;
}
