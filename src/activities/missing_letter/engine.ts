// SPDX-License-Identifier: GPL-3.0-or-later
// Rules of upstream src/activities/missing-letter/missing-letter.js: a word
// of the lang word set with one letter hidden, to pick among a few letters.

import { shuffle } from "../../core/core";
import type { LangWord } from "../lang/data";

/** Not proposed as choices. */
const IGNORE = /[ ,;:\-']/g;

export interface MissingQuestion {
  word: LangWord;
  clear: string;
  masked: string;
  answer: string;
  choices: string[];
}

type Rand = () => number;

/** getRandomLetters: the lesson's letters, shuffled. */
function lessonLetters(words: LangWord[], locale: string, rnd: Rand): string[] {
  const letters: string[] = [];
  for (const w of words) for (const c of w.translatedTxt.replace(IGNORE, "")) if (!letters.includes(c)) letters.push(c);
  letters.sort(new Intl.Collator(locale.replace("_", "-").split("@")[0]).compare);
  return shuffle(letters, rnd);
}

/** initDataset for one lesson (level index `level`: level + 2 confusing letters, at most 6). */
export function lessonQuestions(words: LangWord[], level: number, locale: string, rnd: Rand = Math.random): MissingQuestion[] {
  const guess = lessonLetters(words, locale, rnd);
  return words.map((word) => {
    const clear = word.translatedTxt;
    const pool = [...clear.replace(IGNORE, "")];
    const answer = pool[Math.floor(rnd() * pool.length)];
    const positions = [...clear].flatMap((c, i) => (c === answer ? [i] : []));
    const index = positions[Math.floor(rnd() * positions.length)];
    const chars = [...clear];
    chars[index] = "_";
    const confusing: string[] = [];
    for (let i = 0; i < Math.min(level + 2, 6); i++) {
      const l = guess.shift()!;
      if (!confusing.includes(l) && l !== answer) confusing.push(l);
      guess.push(l);
    }
    confusing.push(answer);
    return { word, clear, masked: chars.join(""), answer, choices: shuffle(confusing, rnd) };
  });
}
