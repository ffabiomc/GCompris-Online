// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/colors/findit.js (no DOM).
// Shared by colors, advanced_colors and instruments.

import { shuffle } from "../../core/core";
import type { Translated } from "../../core/types";

export interface FindItem {
  image: string;
  /** The question, e.g. "Find the yellow duck"; it also identifies the item. */
  text: Translated;
  /** Spoken question: a voice ({voice}) or a sound file (instruments). */
  audio?: string | { voice: string };
}

/**
 * initLevel upstream: the items are laid out in one random order and asked
 * in another one; a level is won when every item was found.
 */
export class FindRound {
  readonly layout: FindItem[];
  readonly questions: FindItem[];
  index = 0;

  constructor(items: FindItem[], rand: () => number = Math.random) {
    this.layout = shuffle(items, rand);
    this.questions = shuffle(items, rand);
  }

  get current(): FindItem {
    return this.questions[this.index];
  }

  /** Is this the item asked for? The question text identifies items, like upstream. */
  isRight(item: FindItem): boolean {
    return item.text.en === this.current.text.en && item.image === this.current.image;
  }

  /** Moves to the next question; returns false when the level is done. */
  next(): boolean {
    this.index++;
    return this.index < this.questions.length;
  }
}
