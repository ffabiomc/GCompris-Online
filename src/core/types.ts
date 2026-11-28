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
}

/** Content of one upstream resource/<level>/Data.qml. */
export interface LevelFile<T = unknown> {
  objective?: Translated;
  difficulty?: number;
  data: T[];
}

export interface RangeSetting {
  key: string;
  label: string; // ui-strings key
  min: number;
  max: number;
  default: number;
}

export interface Bonus {
  good(onDone: () => void): void;
  bad(onDone: () => void): void;
}

export interface Sounds {
  play(name: "good" | "bad" | "bonus"): void;
}

/** What the shell gives an activity. */
export interface ActivityContext {
  info: ActivityInfo;
  root: HTMLElement;
  bonus: Bonus;
  sounds: Sounds;
  t(key: string): string;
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
  /** Keyboard input routed by the shell. Return true if handled. */
  onKey?(e: KeyboardEvent): boolean;
  /** Settings changed in the config dialog. */
  onSettingsChanged?(): void;
  destroy(): void;
}

export interface Engine {
  settings?: RangeSetting[];
  create(ctx: ActivityContext, levels: LevelFile[]): ActivityInstance;
}
