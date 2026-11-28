// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/readingh/readingh.js (readingh, readingv):
// up to 15 words of the level are shown one at a time; then the child says
// whether the asked word was among them. Half of the time it is.

import { shuffle } from "../../core/core";

type Rand = () => number;

export class Reading {
  readonly words: string[];
  /** Words to ask (Wordlist.initRandomWord): taken from the end. */
  private pool: string[];
  readonly total: number;
  target = "";
  shown: string[] = [];

  constructor(words: string[], rnd: Rand = Math.random) {
    this.words = [...words];
    this.pool = shuffle([...words], rnd);
    this.total = Math.min(10, words.length);
  }

  /** A new question (initSubLevel). */
  next(rnd: Rand = Math.random): void {
    this.target = this.pool.pop() ?? this.words[Math.floor(rnd() * this.words.length)];
    const shown = shuffle([...this.words], rnd).slice(0, 15);
    if (rnd() > 0.5) {
      if (!shown.includes(this.target)) {
        shown.pop();
        shown.push(this.target);
      }
    } else if (shown.includes(this.target)) {
      shown.splice(shown.indexOf(this.target), 1);
    }
    this.shown = shuffle(shown, rnd);
  }

  get present(): boolean {
    return this.shown.includes(this.target);
  }

  /** A wrong answer: the word will be asked again later (retrySubLevel). */
  retry(): void {
    this.pool.unshift(this.target);
  }
}
