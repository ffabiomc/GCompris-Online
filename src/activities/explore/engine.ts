// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/explore_farm_animals/explore-level.js (no DOM).
// Shared by explore_farm_animals, explore_world_animals, explore_monuments
// and explore_world_music.

import { shuffle } from "../../core/core";
import type { Translated } from "../../core/types";

export interface ExploreItem {
  image: string;
  title: Translated;
  text: Translated;
  /** Sound file (animal noise, music) or voice. */
  audio?: string | { voice: string };
  image2?: string;
  text2: Translated;
  /** Centre and size, relative to the square play area (strings upstream). */
  x: number | string;
  y: number | string;
  width: number | string;
  height: number | string;
}

export interface ExploreBoard {
  backgroundImage: string;
  tab: ExploreItem[];
  instructions: { text: Translated }[];
}

export type Stage = "explore" | "sound" | "description";

/**
 * Upstream shows each board 2 or 3 times (score 1/3, 2/3, 3/3): first to
 * explore every item, then to find items by their sound (when the activity
 * has audio questions) and by their description. Here each of those is a
 * level of its own.
 */
export function stagesOf(audioQuestions: boolean): Stage[] {
  return audioQuestions ? ["explore", "sound", "description"] : ["explore", "description"];
}

export function levelOf(index: number, audioQuestions: boolean): { board: number; stage: Stage; stageIndex: number } {
  const stages = stagesOf(audioQuestions);
  return { board: Math.floor(index / stages.length), stage: stages[index % stages.length], stageIndex: index % stages.length };
}

/** Explore stage: every item must be opened once. */
export class Exploration {
  private seen = new Set<number>();

  constructor(readonly count: number) {}

  visit(i: number): void {
    this.seen.add(i);
  }

  visited(i: number): boolean {
    return this.seen.has(i);
  }

  get done(): boolean {
    return this.seen.size === this.count;
  }
}

/** Question stages: items are asked in a random order (questionOrder upstream). */
export class Quiz {
  readonly order: number[];
  index = 0;

  constructor(count: number, rand: () => number = Math.random) {
    this.order = shuffle([...Array(count).keys()], rand);
  }

  get current(): number {
    return this.order[this.index];
  }

  answer(i: number): boolean {
    if (i !== this.current) return false;
    this.index++;
    return true;
  }

  get done(): boolean {
    return this.index >= this.order.length;
  }
}
